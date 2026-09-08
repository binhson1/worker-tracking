"use client";

import { findProximityPairs } from "@/lib/proximity";
import { cameraLabel } from "@/lib/labels";
import { useDashboardStore } from "@/store/useDashboardStore";

export function ProximityBanner() {
  const latestFrames = useDashboardStore((s) => s.latestFrames);
  const pairs = findProximityPairs(Object.values(latestFrames));
  if (pairs.length === 0) return null;

  return (
    <div className="rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-sm leading-relaxed text-amber-100">
      Có {pairs.length} cặp người đứng gần hơn 1 mét trên cùng một camera.
      <span className="mt-1 block text-[12px] text-amber-200/80">
        {pairs
          .slice(0, 3)
          .map(
            (p) =>
              `${cameraLabel(p.cameraId)} · người #${p.trackA} và #${p.trackB} (${p.meters.toFixed(1)} m)`,
          )
          .join(" · ")}
      </span>
    </div>
  );
}
