"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SourceBadge } from "@/components/dashboard/SourceBadge";
import { cameraLabel } from "@/lib/labels";
import type { LiveCameraState } from "@/types/dashboard";

export function LineCrossPanel({ cameras }: { cameras: LiveCameraState[] }) {
  const inTotal = cameras.reduce((s, c) => s + c.lineIn, 0);
  const outTotal = cameras.reduce((s, c) => s + c.lineOut, 0);
  const inDelta = cameras.reduce((s, c) => s + c.lineInDelta, 0);
  const outDelta = cameras.reduce((s, c) => s + c.lineOutDelta, 0);

  return (
    <Card className="h-full">
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle>Lượt qua vạch</CardTitle>
          <SourceBadge source="live" />
        </div>
        <CardDescription>
          Tổng số lần người đi qua vạch từ lúc camera chạy, không phải số người khác nhau.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-[12px] text-slate-400">Đi vào</p>
            <p className="font-mono text-2xl tabular-nums text-cyan-200">{inTotal}</p>
            {inDelta > 0 && (
              <p className="text-xs text-emerald-300">+{inDelta} vừa rồi</p>
            )}
          </div>
          <div>
            <p className="text-[12px] text-slate-400">Đi ra</p>
            <p className="font-mono text-2xl tabular-nums text-fuchsia-200">{outTotal}</p>
            {outDelta > 0 && (
              <p className="text-xs text-rose-300">+{outDelta} vừa rồi</p>
            )}
          </div>
        </div>
        <p className="mt-3 text-sm text-slate-500">
          Chênh lệch vào − ra: {inTotal - outTotal}.
        </p>
        <ul className="mt-3 space-y-1">
          {cameras
            .filter((c) => c.lineIn > 0 || c.lineOut > 0)
            .map((c) => (
              <li key={c.cameraId} className="text-[12px] text-slate-400">
                {cameraLabel(c.cameraId)}: vào {c.lineIn} · ra {c.lineOut}
              </li>
            ))}
        </ul>
      </CardContent>
    </Card>
  );
}
