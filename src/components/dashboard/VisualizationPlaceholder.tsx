"use client";

import { motion } from "framer-motion";
import { Boxes, Construction } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDashboardStore } from "@/store/useDashboardStore";
import { useRouter } from "next/navigation";

/** Phase 2 placeholder — full Three.js scene comes next. */
export function VisualizationPlaceholder() {
  const selectedZoneId = useDashboardStore((s) => s.selectedZoneId);
  const data = useDashboardStore((s) => s.data);
  const setViewMode = useDashboardStore((s) => s.setViewMode);
  const router = useRouter();

  const zone = data?.zones.find((z) => z.id === selectedZoneId);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      className="flex h-full min-h-[70vh] flex-col items-center justify-center gap-6 p-6 text-center"
    >
      <div className="relative">
        <div className="absolute inset-0 animate-pulse rounded-full bg-cyan-400/20 blur-3xl" />
        <div className="relative flex h-24 w-24 items-center justify-center rounded-2xl border border-cyan-400/40 bg-slate-950/80 text-cyan-300 shadow-[0_0_40px_rgba(34,211,238,0.35)]">
          <Boxes className="h-10 w-10" />
        </div>
      </div>

      <div className="max-w-lg space-y-2">
        <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-cyan-300/70">
          Phase 2 ready
        </p>
        <h1 className="text-2xl font-semibold text-white md:text-3xl">
          3D Visualization
        </h1>
        <p className="text-sm text-slate-400">
          Multi-floor cubes, curved heatmap planes và particle workers sẽ được
          dựng ở bước tiếp theo. Dashboard 2D đã sẵn sàng kết nối data.
        </p>
        {zone && (
          <p className="rounded-lg border border-fuchsia-400/30 bg-fuchsia-400/10 px-3 py-2 font-mono text-xs text-fuchsia-200">
            Selected zone: {zone.name} ({zone.id})
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button
          variant="neon"
          onClick={() => {
            setViewMode("2d");
            router.push("/");
          }}
        >
          Quay lại 2D Dashboard
        </Button>
        <Button variant="outline" disabled>
          <Construction className="h-4 w-4" />
          Building 3D scene…
        </Button>
      </div>
    </motion.div>
  );
}
