/**
 * Manual check: connects to the backend live WebSocket and prints the first
 * frames it receives. Run with `npx tsx backend/scripts/live-probe.ts`.
 */
import WebSocket from "ws";

const url = process.argv[2] || "ws://localhost:4000/live";
const durationMs = Number(process.argv[3] || 12_000);

const socket = new WebSocket(url);
const cameras = new Set<string>();
let frames = 0;

socket.on("open", () => console.log(`connected ${url}`));

socket.on("message", (data) => {
  const parsed = JSON.parse(data.toString()) as {
    type?: string;
    camera_id?: string;
    occupancy?: number;
  };
  frames += 1;
  if (parsed.camera_id) cameras.add(parsed.camera_id);
  if (frames <= 3) {
    console.log(
      `frame ${frames}: type=${parsed.type} camera=${parsed.camera_id} occupancy=${parsed.occupancy}`,
    );
  }
});

socket.on("error", (error) => console.error("error", error.message));

setTimeout(() => {
  console.log(
    `received ${frames} frames from ${cameras.size} camera(s): ${[...cameras].join(", ") || "none"}`,
  );
  socket.close();
  process.exit(frames > 0 ? 0 : 1);
}, durationMs);
