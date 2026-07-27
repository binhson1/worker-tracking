"use client";

import { AlertCircle, Loader2 } from "lucide-react";
import { Component, type ErrorInfo, type ReactNode } from "react";
import { HolographicGrid, ParticleBackground } from "@/components/dashboard/Atmosphere";
import { Sidebar } from "@/components/layout/Sidebar";
import { TopBar } from "@/components/layout/TopBar";
import { Button } from "@/components/ui/button";
import { useRealtimeData } from "@/hooks/useRealtimeData";
import { useDashboardStore } from "@/store/useDashboardStore";

class ErrorBoundaryInner extends Component<
  { children: ReactNode; onRetry?: () => void },
  { hasError: boolean; message: string }
> {
  state = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[DashboardErrorBoundary]", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center">
          <AlertCircle className="h-10 w-10 text-rose-400" />
          <div>
            <h2 className="text-lg font-semibold text-white">Đã xảy ra lỗi giao diện</h2>
            <p className="mt-1 max-w-md text-sm text-slate-400">{this.state.message}</p>
          </div>
          <Button
            variant="neon"
            onClick={() => {
              this.setState({ hasError: false, message: "" });
              this.props.onRetry?.();
            }}
          >
            Thử lại
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}

function LoadingScreen() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3">
      <Loader2 className="h-8 w-8 animate-spin text-cyan-300" />
      <p className="font-mono text-xs uppercase tracking-[0.25em] text-cyan-300/80">
        Syncing workforce telemetry…
      </p>
    </div>
  );
}

function ErrorScreen({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center">
      <AlertCircle className="h-10 w-10 text-rose-400" />
      <div>
        <h2 className="text-lg font-semibold text-white">Không tải được dữ liệu</h2>
        <p className="mt-1 text-sm text-slate-400">{message}</p>
      </div>
      <Button variant="neon" onClick={onRetry}>
        Tải lại
      </Button>
    </div>
  );
}

export function DashboardShell({ children }: { children: ReactNode }) {
  const { loading, error } = useRealtimeData();
  const loadData = useDashboardStore((s) => s.loadData);

  return (
    <div className="relative flex h-screen overflow-hidden bg-[#030712] text-slate-100">
      <ParticleBackground />
      <HolographicGrid />
      <Sidebar />
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <TopBar />
        <main className="relative min-h-0 flex-1 overflow-y-auto">
          <ErrorBoundaryInner onRetry={() => void loadData()}>
            {loading ? (
              <LoadingScreen />
            ) : error ? (
              <ErrorScreen message={error} onRetry={() => void loadData()} />
            ) : (
              children
            )}
          </ErrorBoundaryInner>
        </main>
      </div>
    </div>
  );
}
