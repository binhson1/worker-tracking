"use client";

import { Radio } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn, relativeTime } from "@/lib/utils";
import { useDashboardStore } from "@/store/useDashboardStore";
import type { LiveCameraState, ZoneInfo } from "@/types/dashboard";

interface LiveCameraPanelProps {
  cameras: LiveCameraState[];
  zones: ZoneInfo[];
}

export function LiveCameraPanel({ cameras, zones }: LiveCameraPanelProps) {
  const dataSource = useDashboardStore((s) => s.dataSource);
  const realtimeEnabled = useDashboardStore((s) => s.realtimeEnabled);
  const wsUrl = useDashboardStore((s) => s.wsUrl);
  const sorted = [...cameras].sort((a, b) => b.occupancy - a.occupancy);
  const isLive = realtimeEnabled && dataSource === "live";

  return (
    <Card className="h-full">
      <CardHeader className="flex-row items-center justify-between gap-2">
        <CardTitle>Live camera feeds</CardTitle>
        <span
          className={cn(
            "flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest",
            isLive ? "text-emerald-300" : "text-amber-200",
          )}
          title={wsUrl}
        >
          <span className="relative flex h-2 w-2">
            {isLive && (
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
            )}
            <span
              className={cn(
                "relative inline-flex h-2 w-2 rounded-full",
                isLive ? "bg-emerald-400" : "bg-amber-400",
              )}
            />
          </span>
          {isLive
            ? "Live WS"
            : realtimeEnabled && dataSource === "connecting"
              ? "Connecting"
              : "Live sim"}
        </span>
      </CardHeader>
      <CardContent className="space-y-2">
        {sorted.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            Chưa có frame từ camera.
          </p>
        ) : (
          sorted.map((cam) => {
            const zone = zones.find((z) => z.cameraIds.includes(cam.cameraId));
            const compliance =
              cam.ppeDetected > 0
                ? Math.round((cam.ppeCompliant / cam.ppeDetected) * 100)
                : null;

            return (
              <div
                key={cam.cameraId}
                className="flex items-center justify-between gap-3 rounded-lg border border-white/8 bg-gradient-to-r from-cyan-500/5 to-transparent px-3 py-2.5"
              >
                <div className="flex items-center gap-3">
                  <div className="rounded-md border border-cyan-400/30 bg-cyan-400/10 p-2 text-cyan-300">
                    <Radio className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="font-mono text-sm text-white">{cam.cameraId}</p>
                    <p className="text-[11px] text-slate-400">
                      {zone?.name ?? "Unmapped zone"}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-mono text-lg tabular-nums text-cyan-200">
                    {cam.occupancy}
                    <span className="text-xs text-slate-500"> pax</span>
                  </p>
                  <p
                    className={cn(
                      "font-mono text-[10px]",
                      compliance !== null && compliance < 80
                        ? "text-rose-300"
                        : "text-emerald-300",
                    )}
                  >
                    {compliance !== null ? `PPE ${compliance}%` : "PPE —"} ·{" "}
                    {relativeTime(cam.lastUpdated)}
                  </p>
                </div>
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
