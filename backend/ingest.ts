import WebSocket from "ws";
import { writeLiveFrame } from "./cache";
import { config } from "./config";
import { frameToCameraState } from "../src/lib/data-processor";
import { parseWsMessage } from "../src/lib/parse-ws-message";
import type { FramePayload } from "../src/types/worker";
import { TelemetryWriter } from "./telemetry";

type FrameListener = (frame: FramePayload) => void;

export class AiIngest {
  private socket: WebSocket | null = null;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private reconnectAttempt = 0;
  private stopped = false;
  private lastFrameAt: number | null = null;
  private readonly telemetry = new TelemetryWriter();

  constructor(
    private readonly url: string,
    private readonly onFrame: FrameListener,
  ) {}

  get connected(): boolean {
    return this.socket?.readyState === WebSocket.OPEN;
  }

  get lastFrameIso(): string | null {
    return this.lastFrameAt ? new Date(this.lastFrameAt).toISOString() : null;
  }

  start(): void {
    this.stopped = false;
    this.connect();
  }

  stop(): void {
    this.stopped = true;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
    this.socket?.close();
    this.socket = null;
  }

  private connect(): void {
    if (this.stopped) return;
    console.log(`Connecting to AI pipeline ${this.url}`);
    this.socket = new WebSocket(this.url);

    this.socket.on("open", () => {
      this.reconnectAttempt = 0;
      console.log("AI pipeline connected");
    });

    this.socket.on("message", (data) => {
      const frame = parseWsMessage(data.toString());
      if (!frame) return;

      this.lastFrameAt = Date.now();
      this.onFrame(frame);
      const camera = frameToCameraState(frame);
      void writeLiveFrame(config.siteCode, frame, camera).catch((error) => {
        console.error("Failed to update Redis live state", error);
      });
      void this.telemetry.persist(frame).catch((error) => {
        console.error("Failed to persist telemetry", error);
      });
    });

    this.socket.on("error", (error) => {
      console.error("AI pipeline WebSocket error", error.message);
    });

    this.socket.on("close", () => {
      this.socket = null;
      if (this.stopped) return;
      const delay = Math.min(15_000, 1_000 * 2 ** this.reconnectAttempt);
      this.reconnectAttempt += 1;
      console.warn(`AI pipeline disconnected; retrying in ${delay}ms`);
      this.reconnectTimer = setTimeout(() => this.connect(), delay);
    });
  }
}
