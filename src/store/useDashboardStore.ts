import { create } from "zustand";
import { computeMetrics, frameToCameraState, simulateTick } from "@/lib/data-processor";
import { getWsUrl } from "@/lib/ws-config";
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
  selectedZoneId: string | null;
  viewMode: ViewMode;
  activeRoute: AppRoute;
  sidebarCollapsed: boolean;
  loading: boolean;
  error: string | null;
  lastTickAt: string | null;
  searchQuery: string;
  dataSource: DataSourceMode;
  /** User opted into live WebSocket — off by default. */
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
  loadData: () => Promise<void>;
  applyFrame: (frame: FramePayload) => void;
  tickSimulation: () => void;
}

function camerasFromSample(data: WorkerDataFile): LiveCameraState[] {
  return data.sampleFrames.map(frameToCameraState);
}

export const useDashboardStore = create<DashboardState>((set, get) => ({
  data: null,
  metrics: null,
  liveCameras: [],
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
    set({
      realtimeEnabled: false,
      dataSource: "simulated",
      wsError: null,
      liveCameras,
      metrics: data ? computeMetrics(data, liveCameras) : null,
      lastTickAt: new Date().toISOString(),
    });
  },

  loadData: async () => {
    set({ loading: true, error: null });
    try {
      const res = await fetch("/data/worker-data.json", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as WorkerDataFile;

      const liveCameras = camerasFromSample(data);
      const metrics = computeMetrics(data, liveCameras);

      set({
        data,
        liveCameras,
        metrics,
        loading: false,
        dataSource: get().realtimeEnabled ? get().dataSource : "simulated",
        lastTickAt: new Date().toISOString(),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Không tải được dữ liệu";
      set({ loading: false, error: message });
    }
  },

  applyFrame: (frame) => {
    const { data, liveCameras, realtimeEnabled } = get();
    if (!data || !realtimeEnabled) return;

    const nextCam = frameToCameraState(frame);
    const others = liveCameras.filter((c) => c.cameraId !== nextCam.cameraId);
    const nextLive = [...others, nextCam];
    set({
      liveCameras: nextLive,
      metrics: computeMetrics(data, nextLive),
      lastTickAt: new Date().toISOString(),
      dataSource: "live",
      wsError: null,
    });
  },

  tickSimulation: () => {
    const { data, liveCameras, realtimeEnabled, dataSource } = get();
    if (!data) return;
    // Pause simulation while user is on a live / connecting session
    if (realtimeEnabled && (dataSource === "live" || dataSource === "connecting")) {
      return;
    }

    const nextData = simulateTick(data);
    const mapped = nextData.sampleFrames.map(frameToCameraState);
    const nextLive = mapped.length > 0 ? mapped : liveCameras;

    set({
      data: nextData,
      liveCameras: nextLive,
      metrics: computeMetrics(nextData, nextLive),
      lastTickAt: new Date().toISOString(),
      dataSource: "simulated",
    });
  },
}));
