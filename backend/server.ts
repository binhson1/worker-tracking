import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cors from "@fastify/cors";
import websocket from "@fastify/websocket";
import Fastify from "fastify";
import WebSocket from "ws";
import type { WorkerDataFile } from "../src/types/dashboard";
import type { FramePayload } from "../src/types/worker";
import {
  closeCache,
  connectCache,
  isCacheReady,
  readLatestFrames,
} from "./cache";
import { config } from "./config";
import {
  getDashboardData,
  resolveIncident,
} from "./dashboard-repository";
import {
  getHeatmap,
  getLineCrossStats,
  getOccupancyStats,
  getPpeAlerts,
  getPpeStats,
} from "./stats-repository";
import { closeDatabase, pool, query } from "./db";
import { AiIngest } from "./ingest";
import { runMigrations } from "./migrate";
import { seedDatabase } from "./seed";

const here = path.dirname(fileURLToPath(import.meta.url));
const sampleFile = path.resolve(here, "../data/worker-data.json");

async function loadFallbackFrames(): Promise<FramePayload[]> {
  if (!config.enableSampleFrames) return [];
  const data = JSON.parse(await readFile(sampleFile, "utf8")) as WorkerDataFile;
  return data.sampleFrames;
}

async function latestOrSampleFrames(): Promise<FramePayload[]> {
  const latest = await readLatestFrames(config.siteCode);
  return latest.length > 0 ? latest : loadFallbackFrames();
}

async function ensureSeeded(): Promise<void> {
  const result = await query("SELECT 1 FROM sites WHERE code = $1", [
    config.siteCode,
  ]);
  if (!result.rowCount) await seedDatabase();
}

async function start(): Promise<void> {
  await runMigrations();
  await ensureSeeded();
  await connectCache();

  const app = Fastify({ logger: true });
  await app.register(cors, {
    origin: (origin, callback) => {
      if (!origin || config.corsOrigins.includes(origin)) callback(null, true);
      else callback(new Error("Origin is not allowed"), false);
    },
  });
  await app.register(websocket);

  const liveClients = new Set<WebSocket>();

  const ingest = config.aiWsUrl
    ? new AiIngest(config.aiWsUrl, (frame) => {
        const payload = JSON.stringify(frame);
        for (const client of liveClients) {
          if (client.readyState === WebSocket.OPEN) client.send(payload);
        }
      })
    : null;

  app.get("/health", async (_request, reply) => {
    // Postgres decides healthy vs unhealthy. Redis and the AI pipeline are
    // optional accelerators, so their absence only downgrades to "degraded".
    let database = false;
    try {
      await pool.query("SELECT 1");
      database = true;
    } catch (error) {
      app.log.error(error);
    }

    const dependencies = {
      database,
      redis: isCacheReady(),
      aiPipeline: ingest ? ingest.connected : null,
    };

    if (!database) {
      reply.code(503);
      return { status: "unhealthy", siteCode: config.siteCode, dependencies };
    }

    const degraded = !dependencies.redis || dependencies.aiPipeline === false;
    return {
      status: degraded ? "degraded" : "ok",
      siteCode: config.siteCode,
      liveClients: liveClients.size,
      lastFrameAt: ingest?.lastFrameIso ?? null,
      dependencies,
    };
  });

  app.get("/api/dashboard", async (_request, reply) => {
    try {
      return await getDashboardData(await latestOrSampleFrames());
    } catch (error) {
      app.log.error(error);
      reply.code(500);
      return { error: "Unable to load dashboard data" };
    }
  });

  app.patch<{
    Params: { incidentId: string };
    Body: { actor?: string };
  }>("/api/incidents/:incidentId/resolve", async (request, reply) => {
    const resolved = await resolveIncident(
      request.params.incidentId,
      request.body?.actor?.trim() || "dashboard",
    );
    if (!resolved) {
      reply.code(404);
      return { error: "Incident not found or already resolved" };
    }
    return { resolved: true };
  });

  app.get<{
    Querystring: { from?: string; to?: string; cameraId?: string };
  }>("/api/stats/occupancy", async (request, reply) => {
    try {
      return await getOccupancyStats(
        request.query.from,
        request.query.to,
        request.query.cameraId,
      );
    } catch (error) {
      app.log.error(error);
      reply.code(500);
      return { error: "Unable to load occupancy stats" };
    }
  });

  app.get<{
    Querystring: { from?: string; to?: string };
  }>("/api/stats/ppe", async (request, reply) => {
    try {
      return await getPpeStats(request.query.from, request.query.to);
    } catch (error) {
      app.log.error(error);
      reply.code(500);
      return { error: "Unable to load PPE stats" };
    }
  });

  app.get<{
    Querystring: { from?: string; to?: string };
  }>("/api/stats/line-cross", async (request, reply) => {
    try {
      return await getLineCrossStats(request.query.from, request.query.to);
    } catch (error) {
      app.log.error(error);
      reply.code(500);
      return { error: "Unable to load line-cross stats" };
    }
  });

  app.get<{
    Querystring: { from?: string; to?: string };
  }>("/api/stats/heatmap", async (request, reply) => {
    try {
      return await getHeatmap(request.query.from, request.query.to);
    } catch (error) {
      app.log.error(error);
      reply.code(500);
      return { error: "Unable to load heatmap" };
    }
  });

  app.get<{
    Querystring: { open?: string };
  }>("/api/ppe-alerts", async (request, reply) => {
    try {
      const openOnly = request.query.open === "true";
      return { alerts: await getPpeAlerts(openOnly) };
    } catch (error) {
      app.log.error(error);
      reply.code(500);
      return { error: "Unable to load PPE alerts" };
    }
  });

  app.get("/live", { websocket: true }, (socket) => {
    liveClients.add(socket);
    void latestOrSampleFrames()
      .then((frames) => {
        for (const frame of frames) {
          if (socket.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify(frame));
          }
        }
      })
      .catch((error) => app.log.error(error));
    socket.on("close", () => liveClients.delete(socket));
    socket.on("error", () => liveClients.delete(socket));
  });

  const shutdown = async (signal: string) => {
    app.log.info(`${signal}: shutting down`);
    ingest?.stop();
    for (const client of liveClients) client.close();
    await app.close();
    await Promise.all([closeCache(), closeDatabase()]);
  };

  process.once("SIGINT", () => void shutdown("SIGINT"));
  process.once("SIGTERM", () => void shutdown("SIGTERM"));

  await app.listen({ host: config.host, port: config.port });
  if (ingest) ingest.start();
  else app.log.warn("AI_WS_URL is empty; serving cached/sample frames only");
}

start().catch(async (error) => {
  console.error(error);
  await Promise.allSettled([closeCache(), closeDatabase()]);
  process.exitCode = 1;
});
