/**
 * Manual check: connects straight to the Python AI pipeline WebSocket and
 * prints raw message shapes. Run with `npx tsx backend/scripts/ai-probe.ts`.
 */
import WebSocket from "ws";
import { config } from "../config";

const url = process.argv[2] || config.aiWsUrl || "ws://localhost:8765";
const durationMs = Number(process.argv[3] || 12_000);

const socket = new WebSocket(url);
const types = new Map<string, number>();
let messages = 0;

socket.on("open", () => console.log(`connected ${url}`));

socket.on("message", (data) => {
  messages += 1;
  const raw = data.toString();
  let type = "unparseable";
  try {
    const parsed = JSON.parse(raw) as { type?: unknown };
    type = typeof parsed.type === "string" ? parsed.type : "no-type-field";
  } catch {
    // keep "unparseable"
  }
  types.set(type, (types.get(type) ?? 0) + 1);
  if (messages <= 2) console.log(`raw #${messages}: ${raw.slice(0, 600)}`);
});

socket.on("error", (error) => console.error("error", error.message));
socket.on("close", (code) => console.log(`closed code=${code}`));

setTimeout(() => {
  console.log(`received ${messages} messages`);
  for (const [type, count] of types) console.log(`  type=${type} count=${count}`);
  socket.close();
  process.exit(0);
}, durationMs);
