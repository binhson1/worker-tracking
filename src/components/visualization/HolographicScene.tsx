"use client";

import dynamic from "next/dynamic";
import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { useDashboardStore } from "@/store/useDashboardStore";

const CanvasScene = dynamic(
  () => import("./CanvasScene").then((m) => m.CanvasScene),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full min-h-[70vh] items-center justify-center gap-3">
        <Loader2 className="h-7 w-7 animate-spin text-cyan-300" />
        <p className="text-sm text-cyan-200/80">Đang mở bản đồ 3D…</p>
      </div>
    ),
  },
);

/** Entry for /visualization — R3F holographic dashboard. */
export function HolographicScene() {
  const loading = useDashboardStore((s) => s.loading);
  const error = useDashboardStore((s) => s.error);
  const data = useDashboardStore((s) => s.data);
  const metrics = useDashboardStore((s) => s.metrics);

  if (loading && !data) {
    return (
      <div className="flex h-full min-h-[70vh] items-center justify-center gap-3">
        <Loader2 className="h-7 w-7 animate-spin text-cyan-300" />
        <p className="text-sm text-cyan-200/80">Đang tải dữ liệu camera…</p>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="flex h-full min-h-[70vh] items-center justify-center p-8 text-center">
        <p className="text-sm text-rose-300">{error}</p>
      </div>
    );
  }

  if (!data || !metrics) {
    return (
      <div className="flex h-full min-h-[70vh] items-center justify-center">
        <p className="text-sm text-slate-400">Chưa có dữ liệu để dựng 3D.</p>
      </div>
    );
  }

  return (
    <div className="relative h-[calc(100vh-7rem)] min-h-[640px] w-full overflow-hidden rounded-xl border border-cyan-400/20 bg-[#070b12] shadow-[0_0_40px_rgba(0,180,255,0.12)]">
      <Suspense
        fallback={
          <div className="flex h-full items-center justify-center gap-3">
            <Loader2 className="h-7 w-7 animate-spin text-cyan-300" />
          </div>
        }
      >
        <CanvasScene />
      </Suspense>
      <div className="pointer-events-none absolute bottom-3 left-4 z-10 text-[12px] text-cyan-300/70">
        Kéo để xoay · lăn chuột để phóng to
      </div>
    </div>
  );
}
