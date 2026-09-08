import { create } from "zustand";
import {
  computeMetrics,
  frameToCameraState,
  zoneIdForCamera,
} from "@/lib/data-processor";
import { getApiUrl, getWsUrl } from "@/lib/ws-config";
import type {
  AppRoute,
  DashboardMetrics,
  DataSourceMode,
  LiveCameraState,
  ViewMode,
  WorkerDataFile,
} from "@/types/dashboard";
import type { FramePayload } from "@/types/worker";

interface DashboardState {
  data: WorkerDataFile | null;
  metrics: DashboardMetrics | null;
  liveCameras: LiveCameraState[];
  latestFrames: Record<string, FramePayload>;
  selectedZoneId: string | null;
  viewMode: ViewMode;
  activeRoute: AppRoute;
  sidebarCollapsed: boolean;
  loading: boolean;
  error: string | null;
  lastTickAt: string | null;
  searchQuery: string;
  dataSource: DataSourceMode;
  realtimeEnabled: boolean;
  wsUrl: string;
  wsError: string | null;

  setViewMode: (mode: ViewMode) => void;
  toggleViewMode: () => void;
  setActiveRoute: (route: AppRoute) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebar: () => void;
  setSelectedZoneId: (zoneId: string | null) => void;
  setSearchQuery: (q: string) => void;
  setDataSource: (mode: DataSourceMode, error?: string | null) => void;
  enableRealtime: () => void;
  disableRealtime: () => void;
  clearLiveFrames: () => void;
  loadData: () => Promise<void>;
  applyFrame: (frame: FramePayload) => void;
}

function camerasFromSample(data: WorkerDataFile): LiveCameraState[] {
  return data.sampleFrames.map((frame) =>
    frameToCameraState(frame, undefined, zoneIdForCamera(data, frame.camera_id)),
  );
}

function framesFromSample(data: WorkerDataFile): Record<string, FramePayload> {
  const map: Record<string, FramePayload> = {};
  for (const frame of data.sampleFrames) {
    map[frame.camera_id] = frame;
  }
  return map;
}

function metricsFor(
  data: WorkerDataFile,
  liveCameras: LiveCameraState[],
  latestFrames: Record<string, FramePayload>,
) {
  return computeMetrics(data, liveCameras, Object.values(latestFrames));
}

export const useDashboardStore = create<DashboardState>((set, get) => ({
  data: null,
  metrics: null,
  liveCameras: [],
  latestFrames: {},
  selectedZoneId: null,
  viewMode: "2d",
  activeRoute: "overview",
  sidebarCollapsed: false,
  loading: true,
  error: null,
  lastTickAt: null,
  searchQuery: "",
  dataSource: "simulated",
  realtimeEnabled: false,
  wsUrl: getWsUrl(),
  wsError: null,

  setViewMode: (mode) => set({ viewMode: mode }),
  toggleViewMode: () =>
    set((s) => ({ viewMode: s.viewMode === "2d" ? "3d" : "2d" })),
  setActiveRoute: (route) => set({ activeRoute: route }),
  setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
  toggleSidebar: () =>
    set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setSelectedZoneId: (zoneId) => set({ selectedZoneId: zoneId }),
  setSearchQuery: (q) => set({ searchQuery: q }),
  setDataSource: (mode, error = null) =>
    set({ dataSource: mode, wsError: error ?? null }),

  enableRealtime: () =>
    set({
      realtimeEnabled: true,
      dataSource: "connecting",
      wsError: null,
    }),

  disableRealtime: () => {
    const { data } = get();
    const liveCameras = data ? camerasFromSample(data) : [];
    const latestFrames = data ? framesFromSample(data) : {};
    set({
      realtimeEnabled: false,
      dataSource: "simulated",
      wsError: null,
      liveCameras,
      latestFrames,
      metrics: data ? metricsFor(data, liveCameras, latestFrames) : null,
      lastTickAt: new Date().toISOString(),
    });
  },

  clearLiveFrames: () => set({ latestFrames: {}, liveCameras: [] }),

  loadData: async () => {
    set({ loading: true, error: null });
    try {
      let res: Response;
      try {
        res = await fetch(`${getApiUrl()}/api/dashboard`, {
          cache: "no-store",
        });
        if (!res.ok) throw new Error(`Backend HTTP ${res.status}`);
      } catch {
        res = await fetch("/data/worker-data.json", { cache: "no-store" });
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as WorkerDataFile;

      const liveCameras = camerasFromSample(data);
      const latestFrames = framesFromSample(data);
      const metrics = metricsFor(data, liveCameras, latestFrames);
      const { realtimeEnabled, dataSource } = get();

      set({
        data,
        liveCameras,
        latestFrames:
          realtimeEnabled && (dataSource === "live" || dataSource === "connecting")
            ? get().latestFrames
            : latestFrames,
        metrics,
        loading: false,
        dataSource: realtimeEnabled ? dataSource : "simulated",
        lastTickAt: new Date().toISOString(),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Không tải được dữ liệu";
      set({ loading: false, error: message });
    }
  },

  applyFrame: (frame) => {
    const { data, liveCameras, realtimeEnabled, latestFrames } = get();
    if (!data || !realtimeEnabled) return;

    const previous = liveCameras.find((c) => c.cameraId === frame.camera_id);
    const nextCam = frameToCameraState(
      frame,
      previous,
      zoneIdForCamera(data, frame.camera_id),
    );
    const others = liveCameras.filter((c) => c.cameraId !== nextCam.cameraId);
    const nextLive = [...others, nextCam];
    const nextFrames = { ...latestFrames, [frame.camera_id]: frame };
    set({
      liveCameras: nextLive,
      latestFrames: nextFrames,
      metrics: metricsFor(data, nextLive, nextFrames),
      lastTickAt: new Date().toISOString(),
      dataSource: "live",
      wsError: null,
    });
  },
}));
