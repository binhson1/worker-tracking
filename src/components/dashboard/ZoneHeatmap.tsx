"use client";

import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SourceBadge } from "@/components/dashboard/SourceBadge";
import { cn } from "@/lib/utils";
import { useDashboardStore } from "@/store/useDashboardStore";
import type { FloorInfo, ZoneInfo } from "@/types/dashboard";

interface ZoneHeatmapProps {
  floors: FloorInfo[];
  zones: ZoneInfo[];
}

function heatColor(ratio: number) {
  // cyan → amber → rose
  if (ratio >= 0.85) return "rgba(251,113,133,0.55)";
  if (ratio >= 0.65) return "rgba(251,191,36,0.45)";
  if (ratio >= 0.4) return "rgba(34,211,238,0.4)";
  if (ratio > 0) return "rgba(52,211,153,0.35)";
  return "rgba(148,163,184,0.08)";
}

export function ZoneHeatmap({ floors, zones }: ZoneHeatmapProps) {
  const setSelectedZoneId = useDashboardStore((s) => s.setSelectedZoneId);
  const selectedZoneId = useDashboardStore((s) => s.selectedZoneId);
  const setViewMode = useDashboardStore((s) => s.setViewMode);
  const liveCameras = useDashboardStore((s) => s.liveCameras);


  const maxRow = Math.max(...zones.map((z) => z.grid[0]), 0);
  const maxCol = Math.max(...zones.map((z) => z.grid[1]), 0);
  const occupancyByCamera = new Map(liveCameras.map((c) => [c.cameraId, c.occupancy]));
  const useCameraOccupancy = liveCameras.length > 0;

  const cells = zones.map((zone) => {
    const occupancy = useCameraOccupancy
      ? zone.cameraIds.reduce((sum, id) => sum + (occupancyByCamera.get(id) ?? 0), 0)
      : 0;
    const ratio = zone.capacity > 0 ? occupancy / zone.capacity : 0;
    const floor = floors.find((f) => f.id === zone.floorId);
    return { zone, occupancy, ratio, floorName: floor?.name ?? "" };
  });

  return (
    <Card className="h-full">
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div>
          <CardTitle>Mật độ khu vực</CardTitle>
          <p className="mt-1 text-sm text-slate-400">
            Số người camera thấy so với sức chứa đã khai báo. Màu đỏ là đông hơn mức cho phép.
          </p>
        </div>
        <SourceBadge source="live" />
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
              <p className="relative text-[11px] text-slate-300">
                {floorName.split("—")[0]?.trim() ?? floorName}
              </p>
              <p className="relative mt-1 text-sm font-medium text-white">{zone.name}</p>
              <p className="relative mt-2 font-mono text-lg tabular-nums text-cyan-100">
                {occupancy}
                <span className="text-xs text-slate-400">/{zone.capacity}</span>
              </p>
              <p className="relative text-[11px] text-slate-300">
                {(ratio * 100).toFixed(0)}% sức chứa
              </p>
            </motion.button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
