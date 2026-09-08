import type { ShiftInfo } from "@/types/dashboard";

function clockToMinutes(clock: string): number {
  const [h, m] = clock.slice(0, 5).split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

function minutesInZone(now: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  return hour * 60 + minute;
}

function isWithinShift(nowMinutes: number, start: string, end: string): boolean {
  const startM = clockToMinutes(start);
  const endM = clockToMinutes(end);
  if (startM === endM) return true;
  if (startM < endM) return nowMinutes >= startM && nowMinutes < endM;
  return nowMinutes >= startM || nowMinutes < endM;
}

/** Pick the shift that contains `now` in the site timezone (night shifts wrap midnight). */
export function pickCurrentShift(
  shifts: ShiftInfo[],
  now = new Date(),
  timeZone = "UTC",
): ShiftInfo | undefined {
  if (shifts.length === 0) return undefined;
  const minutes = minutesInZone(now, timeZone);
  return (
    shifts.find((shift) => isWithinShift(minutes, shift.start, shift.end)) ??
    shifts[0]
  );
}
