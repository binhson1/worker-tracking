"use client";

import { Radio } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn, relativeTime } from "@/lib/utils";
import { cameraLabel, liveStatusLabel } from "@/lib/labels";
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
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle>Số người từng camera</CardTitle>
          <span
            className={cn(
              "text-[11px] font-medium",
              isLive ? "text-emerald-300" : "text-amber-200",
            )}
            title={wsUrl}
          >
            <span className="relative mr-1.5 inline-flex h-2 w-2 align-middle">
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
            {liveStatusLabel({ realtimeEnabled, dataSource })}
          </span>
        </div>
        <CardDescription>Mỗi camera đếm riêng. Cộng lại có thể trùng người.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {sorted.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            Chưa nhận được hình từ camera.
          </p>
        ) : (
          sorted.map((cam) => {
            const zone = zones.find((z) => z.cameraIds.includes(cam.cameraId));
            const compliance = cam.complianceRate;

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
                    <p className="text-sm font-medium text-white">{cameraLabel(cam.cameraId)}</p>
                    <p className="text-[12px] text-slate-400">
                      {zone?.name ?? "Chưa gắn khu vực"}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-mono text-lg tabular-nums text-cyan-200">
                    {cam.occupancy}
                    <span className="ml-1 text-xs font-sans text-slate-500">người</span>
                  </p>
                  <p
                    className={cn(
                      "text-[12px]",
                      compliance !== null && compliance < 80
                        ? "text-rose-300"
                        : "text-emerald-300",
                    )}
                  >
                    {compliance !== null
                      ? `Đủ bảo hộ ${Math.round(compliance)}%`
                      : "Chưa nhận ra mũ/găng"}
                    {" · "}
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
