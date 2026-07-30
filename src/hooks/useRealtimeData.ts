"use client";

import { useEffect, useRef } from "react";
import { computeMetrics, frameToCameraState } from "@/lib/data-processor";
import { parseWsMessage } from "@/lib/parse-ws-message";
import {
  getWsUrl,
  WS_APPLY_THROTTLE_MS,
  WS_RECONNECT_BASE_MS,
  WS_RECONNECT_MAX_ATTEMPTS,
  WS_RECONNECT_MAX_MS,
} from "@/lib/ws-config";
import { useDashboardStore } from "@/store/useDashboardStore";

/**
 * Bootstraps aggregate JSON + offline simulation.
 * WebSocket connects only when the user enables realtime.
 */
export function useRealtimeData() {
  const loadData = useDashboardStore((s) => s.loadData);
  const tickSimulation = useDashboardStore((s) => s.tickSimulation);
  const applyFrame = useDashboardStore((s) => s.applyFrame);
  const hasData = useDashboardStore((s) => s.data != null);
  const simIntervalMs = useDashboardStore(
    (s) => s.data?.meta.simulationIntervalMs ?? 7000,
  );
  const loading = useDashboardStore((s) => s.loading);
  const error = useDashboardStore((s) => s.error);
  const lastTickAt = useDashboardStore((s) => s.lastTickAt);
  const dataSource = useDashboardStore((s) => s.dataSource);
  const realtimeEnabled = useDashboardStore((s) => s.realtimeEnabled);
  const wsUrl = useDashboardStore((s) => s.wsUrl);
  const wsError = useDashboardStore((s) => s.wsError);

  const applyFrameRef = useRef(applyFrame);
  applyFrameRef.current = applyFrame;

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // WebSocket — only while user opted in
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!realtimeEnabled) return;

    const url = wsUrl || getWsUrl();
    let ws: WebSocket | null = null;
    let disposed = false;
    let reconnectAttempt = 0;
    let reconnectTimer: number | undefined;

    const lastAppliedAt = new Map<string, number>();
    const pendingByCamera = new Map<
      string,
      NonNullable<ReturnType<typeof parseWsMessage>>
    >();
    let flushTimer: number | undefined;

    const flushPending = () => {
      flushTimer = undefined;
      const now = Date.now();
      for (const [cameraId, frame] of pendingByCamera) {
        const last = lastAppliedAt.get(cameraId) ?? 0;
        if (now - last < WS_APPLY_THROTTLE_MS) continue;
        pendingByCamera.delete(cameraId);
        lastAppliedAt.set(cameraId, now);
        applyFrameRef.current(frame);
      }
      if (pendingByCamera.size > 0) {
        flushTimer = window.setTimeout(flushPending, WS_APPLY_THROTTLE_MS);
      }
    };

    const scheduleFlush = () => {
      if (flushTimer !== undefined) return;
      flushTimer = window.setTimeout(flushPending, 0);
    };

    const stopAfterMaxAttempts = (reason: string) => {
      const state = useDashboardStore.getState();
      const liveCameras = state.data
        ? state.data.sampleFrames.map(frameToCameraState)
        : [];
      useDashboardStore.setState({
        realtimeEnabled: false,
        dataSource: "disconnected",
        wsError: reason,
        liveCameras,
        metrics: state.data
          ? computeMetrics(state.data, liveCameras)
          : state.metrics,
      });
    };

    const scheduleReconnect = () => {
      if (disposed) return;
      if (!useDashboardStore.getState().realtimeEnabled) return;

      if (reconnectAttempt >= WS_RECONNECT_MAX_ATTEMPTS) {
        stopAfterMaxAttempts(
          `Không kết nối được ${url} sau ${WS_RECONNECT_MAX_ATTEMPTS} lần — bấm Connect để thử lại`,
        );
        return;
      }

      const delay = Math.min(
        WS_RECONNECT_MAX_MS,
        WS_RECONNECT_BASE_MS * 2 ** reconnectAttempt,
      );
      reconnectAttempt += 1;
      useDashboardStore.setState({
        dataSource: "connecting",
        wsError: `Thử lại lần ${reconnectAttempt}/${WS_RECONNECT_MAX_ATTEMPTS}…`,
      });
      reconnectTimer = window.setTimeout(connect, delay);
    };

    const connect = () => {
      if (disposed) return;
      if (!useDashboardStore.getState().realtimeEnabled) return;

      useDashboardStore.setState({
        dataSource: "connecting",
        wsError: null,
      });

      try {
        ws = new WebSocket(url);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Không tạo được WebSocket";
        useDashboardStore.setState({
          dataSource: "disconnected",
          wsError: message,
        });
        scheduleReconnect();
        return;
      }

      ws.onopen = () => {
        reconnectAttempt = 0;
        const state = useDashboardStore.getState();
        const nextLive: typeof state.liveCameras = [];
        useDashboardStore.setState({
          dataSource: "live",
          wsError: null,
          liveCameras: nextLive,
          metrics: state.data ? computeMetrics(state.data, nextLive) : state.metrics,
        });
      };

      ws.onmessage = (event) => {
        if (typeof event.data !== "string") return;
        const frame = parseWsMessage(event.data);
        if (!frame) return;
        pendingByCamera.set(frame.camera_id, frame);
        scheduleFlush();
      };

      ws.onerror = () => {
        // onclose handles reconnect / status
      };

      ws.onclose = () => {
        if (disposed) return;
        if (!useDashboardStore.getState().realtimeEnabled) return;
        useDashboardStore.setState({
          dataSource: "disconnected",
          wsError: `Mất kết nối ${url}`,
        });
        scheduleReconnect();
      };
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer !== undefined) window.clearTimeout(reconnectTimer);
      if (flushTimer !== undefined) window.clearTimeout(flushTimer);
      if (ws) {
        ws.onopen = null;
        ws.onmessage = null;
        ws.onerror = null;
        ws.onclose = null;
        if (
          ws.readyState === WebSocket.OPEN ||
          ws.readyState === WebSocket.CONNECTING
        ) {
          ws.close();
        }
      }
    };
  }, [realtimeEnabled, wsUrl]);

  // Offline simulation — deps must NOT include the mutating `data` object
  useEffect(() => {
    if (!hasData) return;
    if (realtimeEnabled && (dataSource === "live" || dataSource === "connecting")) {
      return;
    }

    const id = window.setInterval(() => tickSimulation(), simIntervalMs);
    return () => window.clearInterval(id);
  }, [hasData, simIntervalMs, dataSource, realtimeEnabled, tickSimulation]);

  return {
    loading,
    error,
    lastTickAt,
    dataSource,
    realtimeEnabled,
    wsUrl,
    wsError,
  };
}
