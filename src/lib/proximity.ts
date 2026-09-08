import type { FramePayload } from "@/types/worker";

export const DEFAULT_PROXIMITY_METERS = 1;

export interface ProximityPair {
  cameraId: string;
  trackA: string;
  trackB: string;
  meters: number;
}

function horizontalDistance(
  a: [number, number, number],
  b: [number, number, number],
): number {
  const dx = a[0] - b[0];
  const dz = a[2] - b[2];
  return Math.hypot(dx, dz);
}

/** Pairs of people on the same camera closer than `thresholdMeters` (floor XZ). */
export function findProximityPairs(
  frames: FramePayload[],
  thresholdMeters = DEFAULT_PROXIMITY_METERS,
): ProximityPair[] {
  const pairs: ProximityPair[] = [];
  for (const frame of frames) {
    const ids = Object.keys(frame.tracks);
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const a = frame.tracks[ids[i]]?.world_point;
        const b = frame.tracks[ids[j]]?.world_point;
        if (!a || !b) continue;
        const meters = horizontalDistance(a, b);
        if (meters < thresholdMeters) {
          pairs.push({
            cameraId: frame.camera_id,
            trackA: ids[i],
            trackB: ids[j],
            meters,
          });
        }
      }
    }
  }
  return pairs;
}
