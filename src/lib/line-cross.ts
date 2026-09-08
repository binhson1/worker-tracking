export interface CrossingCounts {
  in: number;
  out: number;
}

/** Parse cumulative in/out from Python HUD `task_status` strings. */
export function parseCrossingCounts(
  taskStatus: string[] | undefined | null,
): CrossingCounts | null {
  if (!taskStatus) return null;
  for (const status of taskStatus) {
    if (!status.includes("crossing_line")) continue;
    const inMatch = status.match(/\bin=(\d+)/);
    const outMatch = status.match(/\bout=(\d+)/);
    if (inMatch || outMatch) {
      return {
        in: Number(inMatch?.[1] ?? 0),
        out: Number(outMatch?.[1] ?? 0),
      };
    }
  }
  return null;
}

/** New crossings since the previous cumulative snapshot. First sample → 0. */
export function crossingDeltas(
  current: CrossingCounts | null,
  previous: CrossingCounts | null,
): CrossingCounts {
  if (!current) return { in: 0, out: 0 };
  if (!previous) return { in: 0, out: 0 };
  return {
    in: Math.max(0, current.in - previous.in),
    out: Math.max(0, current.out - previous.out),
  };
}
