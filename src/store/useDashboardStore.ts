import { create } from "zustand";
import { computeMetrics, frameToCameraState, simulateTick } from "@/lib/data-processor";
import type {
  AppRoute,
  DashboardMetrics,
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

  setViewMode: (mode: ViewMode) => void;
  toggleViewMode: () => void;
  setActiveRoute: (route: AppRoute) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebar: () => void;
  setSelectedZoneId: (zoneId: string | null) => void;
  setSearchQuery: (q: string) => void;
  loadData: () => Promise<void>;
  applyFrame: (frame: FramePayload) => void;
  tickSimulation: () => void;
}

const emptyMetricsFallback = null;

export const useDashboardStore = create<DashboardState>((set, get) => ({
  data: null,
  metrics: emptyMetricsFallback,
  liveCameras: [],
  selectedZoneId: null,
  viewMode: "2d",
  activeRoute: "overview",
  sidebarCollapsed: false,
  loading: true,
  error: null,
  lastTickAt: null,
  searchQuery: "",

  setViewMode: (mode) => set({ viewMode: mode }),
  toggleViewMode: () =>
    set((s) => ({ viewMode: s.viewMode === "2d" ? "3d" : "2d" })),
  setActiveRoute: (route) => set({ activeRoute: route }),
  setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
  toggleSidebar: () =>
    set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setSelectedZoneId: (zoneId) => set({ selectedZoneId: zoneId }),
  setSearchQuery: (q) => set({ searchQuery: q }),

  loadData: async () => {
    set({ loading: true, error: null });
    try {
      const res = await fetch("/data/worker-data.json", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as WorkerDataFile;

      const liveCameras = data.sampleFrames.map(frameToCameraState);
      const metrics = computeMetrics(data, liveCameras);

      set({
        data,
        liveCameras,
        metrics,
        loading: false,
        lastTickAt: new Date().toISOString(),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Không tải được dữ liệu";
      set({ loading: false, error: message });
    }
  },

  applyFrame: (frame) => {
    const { data, liveCameras } = get();
    if (!data) return;

    const nextCam = frameToCameraState(frame);
    const others = liveCameras.filter((c) => c.cameraId !== nextCam.cameraId);
    const nextLive = [...others, nextCam];
    set({
      liveCameras: nextLive,
      metrics: computeMetrics(data, nextLive),
      lastTickAt: new Date().toISOString(),
    });
  },

  tickSimulation: () => {
    const { data, liveCameras } = get();
    if (!data) return;

    const nextData = simulateTick(data);
    const nextLive =
      nextData.sampleFrames.map(frameToCameraState).length > 0
        ? nextData.sampleFrames.map(frameToCameraState)
        : liveCameras;

    set({
      data: nextData,
      liveCameras: nextLive,
      metrics: computeMetrics(nextData, nextLive),
      lastTickAt: new Date().toISOString(),
    });
  },
}));
