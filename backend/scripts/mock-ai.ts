/**
 * Stand-in for the Python AI pipeline. Replays `data/worker-data.json` sample
 * frames over a WebSocket so the backend -> dashboard path can be exercised
 * while the real pipeline is offline or idle.
 *
 * Run with `npm run mock:ai`, then point the backend at it:
 *   AI_WS_URL=ws://localhost:8765
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";
import type { WorkerDataFile } from "../../src/types/dashboard";
import type { FramePayload } from "../../src/types/worker";

const port = Number(process.env.MOCK_AI_PORT || 8765);
const intervalMs = Number(process.env.MOCK_AI_INTERVAL_MS || 1000);

const here = path.dirname(fileURLToPath(import.meta.url));
const sampleFile = path.resolve(here, "../../data/worker-data.json");

/** Nudge world coordinates so the dashboard shows visible movement. */
function jitter(frame: FramePayload, tick: number): FramePayload {
  const next = JSON.parse(JSON.stringify(frame)) as FramePayload;
  const offset = Math.sin(tick / 4) * 0.4;
  for (const [id, point] of Object.entries(next.pose_position)) {
    const moved: [number, number, number] = [
      point[0] + offset,
      point[1],
      point[2] + offset / 2,
    ];
    next.pose_position[id] = moved;
    const track = next.tracks[id];
    if (track) track.world_point = moved;
  }
  return next;
}

async function main(): Promise<void> {
  const data = JSON.parse(await readFile(sampleFile, "utf8")) as WorkerDataFile;
  const frames = data.sampleFrames;
  if (frames.length === 0) throw new Error("No sampleFrames to replay");

  const server = new WebSocketServer({ port });
  let tick = 0;

  server.on("listening", () =>
    console.log(
      `Mock AI pipeline on ws://localhost:${port} (${frames.length} frames every ${intervalMs}ms)`,
    ),
  );

  server.on("connection", (socket) => {
    console.log("client connected");
    socket.on("close", () => console.log("client disconnected"));
  });

  setInterval(() => {
    const frame = jitter(frames[tick % frames.length], tick);
    tick += 1;
    const payload = JSON.stringify(frame);
    for (const client of server.clients) {
      if (client.readyState === client.OPEN) client.send(payload);
    }
  }, intervalMs);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
