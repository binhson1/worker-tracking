/** Shared holographic palette — aligned with index.html prototype + 2D neon UI. */
export const HOLO = {
  bg: "#070b12",
  wall: "#e8edf5",
  floor: "#2a2f3a",
  person: "#1c1f28",
  cyan: "#00d4ff",
  blue: "#0088ff",
  purple: "#7b2fff",
  magenta: "#c026ff",
  pink: "#ff4d9a",
  hot: "#ff3a1a",
  orange: "#ff6b2c",
  amber: "#fbbf24",
  green: "#34d399",
  orb: "#ffcc33",
  edgeA: "#00b4ff",
  metalFloor: "#1c2430",
  metalWall: "#141a24",
  metalCeil: "#0c1018",
  metalTrim: "#2a3548",
} as const;

export const ROOM = {
  w: 36,
  h: 14,
  d: 30,
  pad: 1.4,
  floorY: -1.25,
} as const;

export const STORE = {
  w: 9,
  d: 5,
  wallH: 0.82,
} as const;

/** Attendance donut colors (match AttendanceDonut 2D). */
export const ATTENDANCE_COLORS = {
  present: HOLO.cyan,
  absent: "#fb7185",
  onLeave: HOLO.purple,
  onBreak: HOLO.amber,
} as const;
