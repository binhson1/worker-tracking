"use client";

import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useDashboardStore } from "@/store/useDashboardStore";
import type { FloorInfo, ZoneInfo } from "@/types/dashboard";
import type { WorkerProfile } from "@/types/worker";

interface ZoneHeatmapProps {
  floors: FloorInfo[];
  zones: ZoneInfo[];
  workers: WorkerProfile[];
}

function heatColor(ratio: number) {
  // cyan → amber → rose
  if (ratio >= 0.85) return "rgba(251,113,133,0.55)";
  if (ratio >= 0.65) return "rgba(251,191,36,0.45)";
  if (ratio >= 0.4) return "rgba(34,211,238,0.4)";
  if (ratio > 0) return "rgba(52,211,153,0.35)";
  return "rgba(148,163,184,0.08)";
}

export function ZoneHeatmap({ floors, zones, workers }: ZoneHeatmapProps) {
  const setSelectedZoneId = useDashboardStore((s) => s.setSelectedZoneId);
  const selectedZoneId = useDashboardStore((s) => s.selectedZoneId);
  const setViewMode = useDashboardStore((s) => s.setViewMode);
  const liveCameras = useDashboardStore((s) => s.liveCameras);
  const dataSource = useDashboardStore((s) => s.dataSource);
  const realtimeEnabled = useDashboardStore((s) => s.realtimeEnabled);
  const useLiveOccupancy = realtimeEnabled && dataSource === "live" && liveCameras.length > 0;


  const maxRow = Math.max(...zones.map((z) => z.grid[0]), 0);
  const maxCol = Math.max(...zones.map((z) => z.grid[1]), 0);
  const occupancyByCamera = new Map(liveCameras.map((c) => [c.cameraId, c.occupancy]));

  const cells = zones.map((zone) => {
    const occupancy = useLiveOccupancy
      ? zone.cameraIds.reduce((sum, id) => sum + (occupancyByCamera.get(id) ?? 0), 0)
      : workers.filter(
          (w) => w.zoneId === zone.id && (w.status === "present" || w.status === "break"),
        ).length;
    const ratio = zone.capacity > 0 ? occupancy / zone.capacity : 0;
    const floor = floors.find((f) => f.id === zone.floorId);
    return { zone, occupancy, ratio, floorName: floor?.name ?? "" };
  });

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Heatmap khu vực / tầng</CardTitle>
      </CardHeader>
      <CardContent>
        <div
          className="grid gap-2"
          style={{
            gridTemplateColumns: `repeat(${maxCol + 1}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${maxRow + 1}, minmax(72px, 1fr))`,
          }}
        >
          {cells.map(({ zone, occupancy, ratio, floorName }) => (
            <motion.button
              key={zone.id}
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => {
                setSelectedZoneId(zone.id);
                setViewMode("3d");
              }}
              className={cn(
                "relative overflow-hidden rounded-lg border p-3 text-left transition-all",
                selectedZoneId === zone.id
                  ? "border-cyan-300/70 shadow-[0_0_20px_rgba(34,211,238,0.35)]"
                  : "border-white/10 hover:border-cyan-400/40",
              )}
              style={{
                gridRow: zone.grid[0] + 1,
                gridColumn: zone.grid[1] + 1,
                background: heatColor(ratio),
              }}
            >
              <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.08),transparent_40%)]" />
              <p className="relative font-mono text-[10px] uppercase tracking-wider text-slate-300">
                {floorName.split("—")[0]?.trim() ?? floorName}
              </p>
              <p className="relative mt-1 text-sm font-medium text-white">{zone.name}</p>
              <p className="relative mt-2 font-mono text-lg tabular-nums text-cyan-100">
                {occupancy}
                <span className="text-xs text-slate-400">/{zone.capacity}</span>
              </p>
              <p className="relative font-mono text-[10px] text-slate-300">
                {(ratio * 100).toFixed(0)}% density
              </p>
            </motion.button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
