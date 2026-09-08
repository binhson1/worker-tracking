/**
 * PPE helpers — crop modes (`part` | `person` | `tiles` | …).
 * Spec: CLIENT_PAYLOAD.md + live detect/tiles (web-socket.json).
 *
 * Prefer `tasks.ppe` when it has person entries; otherwise fall back to `tasks.detect`.
 * Skip `_unknown` from person counts. Positive = worn; negative (no-*) = missing;
 * null slots = unknown (do not treat as violation).
 */

import type {
  FramePayload,
  PersonPpe,
  PpeClassName,
  SegmentEntry,
} from "@/types/worker";

const UNKNOWN_TRACK_ID = "_unknown";

const POSITIVE_HELMET: PpeClassName = "helmet";
const POSITIVE_GLOVE: PpeClassName = "glove";
const NEGATIVE_HELMET: PpeClassName = "no-helmet";
const NEGATIVE_GLOVE: PpeClassName = "no-glove";

export type PpeSlotState = "worn" | "missing" | "unknown";
export type PpePersonState = PpeSlotState;
export type PpeViolationType = "helmet" | "glove" | "both";

export function isUnknownTrackId(id: string): boolean {
  return id === UNKNOWN_TRACK_ID;
}

function isPositiveEntry(
  entry: SegmentEntry | null | undefined,
  positive: PpeClassName,
): boolean {
  return Boolean(entry?.detected && entry.name === positive);
}

function isNegativeEntry(
  entry: SegmentEntry | null | undefined,
  negative: PpeClassName,
): boolean {
  return Boolean(entry?.detected && entry.name === negative);
}

function collectEntries(person: PersonPpe): SegmentEntry[] {
  const out: SegmentEntry[] = [];
  if (person.helmet) out.push(person.helmet);
  if (person.gloves.left) out.push(person.gloves.left);
  if (person.gloves.right) out.push(person.gloves.right);
  for (const e of person.gloves.other ?? []) out.push(e);
  return out;
}

function filterPersonMap(
  map: Record<string, PersonPpe> | undefined,
): Record<string, PersonPpe> {
  const result: Record<string, PersonPpe> = {};
  if (!map) return result;
  for (const [id, person] of Object.entries(map)) {
    if (isUnknownTrackId(id)) continue;
    result[id] = person;
  }
  return result;
}

function personEntryCount(map: Record<string, PersonPpe> | undefined): number {
  if (!map) return 0;
  return Object.keys(map).filter((id) => !isUnknownTrackId(id)).length;
}

/** Count detection boxes under `_unknown` (for HUD only). */
export function countUnassignedDetections(
  map: Record<string, PersonPpe> | undefined,
): number {
  const unknown = map?.[UNKNOWN_TRACK_ID];
  if (!unknown) return 0;
  return collectEntries(unknown).length;
}

export function resolvePersonPpeMap(
  frame: FramePayload,
): Record<string, PersonPpe> {
  const ppe = frame.tasks?.ppe;
  const detect = frame.tasks?.detect;

  if (personEntryCount(ppe) > 0) {
    return filterPersonMap(ppe);
  }
  return filterPersonMap(detect);
}

export function resolveRawPpeSource(
  frame: FramePayload,
): Record<string, PersonPpe> | undefined {
  const ppe = frame.tasks?.ppe;
  const detect = frame.tasks?.detect;
  if (personEntryCount(ppe) > 0) return ppe;
  return detect;
}

export function hasHelmet(person: PersonPpe | undefined | null): boolean {
  if (!person) return false;
  if (isPositiveEntry(person.helmet, POSITIVE_HELMET)) return true;
  return collectEntries(person).some((e) =>
    isPositiveEntry(e, POSITIVE_HELMET),
  );
}

export function gloveCount(person: PersonPpe | undefined | null): number {
  if (!person) return 0;
  let n = 0;
  if (isPositiveEntry(person.gloves.left, POSITIVE_GLOVE)) n += 1;
  if (isPositiveEntry(person.gloves.right, POSITIVE_GLOVE)) n += 1;
  for (const e of person.gloves.other ?? []) {
    if (isPositiveEntry(e, POSITIVE_GLOVE)) n += 1;
  }
  return n;
}

export function hasAnyGlove(person: PersonPpe | undefined | null): boolean {
  return gloveCount(person) > 0;
}

export function hasHelmetViolation(
  person: PersonPpe | undefined | null,
): boolean {
  if (!person) return false;
  if (isNegativeEntry(person.helmet, NEGATIVE_HELMET)) return true;
  return collectEntries(person).some((e) =>
    isNegativeEntry(e, NEGATIVE_HELMET),
  );
}

export function hasGloveViolation(
  person: PersonPpe | undefined | null,
): boolean {
  if (!person) return false;
  if (isNegativeEntry(person.gloves.left, NEGATIVE_GLOVE)) return true;
  if (isNegativeEntry(person.gloves.right, NEGATIVE_GLOVE)) return true;
  return collectEntries(person).some((e) =>
    isNegativeEntry(e, NEGATIVE_GLOVE),
  );
}

export function helmetState(person: PersonPpe | undefined | null): PpeSlotState {
  if (hasHelmetViolation(person)) return "missing";
  if (hasHelmet(person)) return "worn";
  return "unknown";
}

export function gloveState(person: PersonPpe | undefined | null): PpeSlotState {
  if (hasGloveViolation(person)) return "missing";
  if (hasAnyGlove(person)) return "worn";
  return "unknown";
}

/** Overall: missing if any slot is missing; worn only if helmet and glove worn; else unknown. */
export function personPpeState(
  person: PersonPpe | undefined | null,
): PpePersonState {
  const helmet = helmetState(person);
  const glove = gloveState(person);
  if (helmet === "missing" || glove === "missing") return "missing";
  if (helmet === "worn" && glove === "worn") return "worn";
  return "unknown";
}

/** Explicit no-helmet / no-glove only — null slots are unknown, not a violation. */
export function explicitViolationType(
  person: PersonPpe | undefined | null,
): PpeViolationType | null {
  const helmet = hasHelmetViolation(person);
  const glove = hasGloveViolation(person);
  if (!helmet && !glove) return null;
  if (helmet && glove) return "both";
  if (helmet) return "helmet";
  return "glove";
}

export function isPpeCompliant(person: PersonPpe | undefined | null): boolean {
  return personPpeState(person) === "worn";
}

export function dominantHex(
  entry: SegmentEntry | null | undefined,
): string | null {
  if (!entry || entry.ignored || !entry.colors?.length) return null;
  return entry.colors[0].hex;
}

export interface FramePpeSummary {
  total: number;
  worn: number;
  missing: number;
  unknown: number;
  known: number;
  helmetWorn: number;
  helmetMissing: number;
  gloveWorn: number;
  gloveMissing: number;
  helmetRate: number | null;
  gloveRate: number | null;
  complianceRate: number | null;
}

export function summarizeFramePpe(
  ppeMap: Record<string, PersonPpe> | undefined,
): FramePpeSummary {
  const entries = Object.entries(ppeMap ?? {}).filter(
    ([id]) => !isUnknownTrackId(id),
  );
  const total = entries.length;
  const empty: FramePpeSummary = {
    total: 0,
    worn: 0,
    missing: 0,
    unknown: 0,
    known: 0,
    helmetWorn: 0,
    helmetMissing: 0,
    gloveWorn: 0,
    gloveMissing: 0,
    helmetRate: null,
    gloveRate: null,
    complianceRate: null,
  };
  if (total === 0) return empty;

  let worn = 0;
  let missing = 0;
  let unknown = 0;
  let helmetWorn = 0;
  let helmetMissing = 0;
  let gloveWorn = 0;
  let gloveMissing = 0;

  for (const [, person] of entries) {
    const overall = personPpeState(person);
    if (overall === "worn") worn += 1;
    else if (overall === "missing") missing += 1;
    else unknown += 1;

    const h = helmetState(person);
    if (h === "worn") helmetWorn += 1;
    else if (h === "missing") helmetMissing += 1;
    const g = gloveState(person);
    if (g === "worn") gloveWorn += 1;
    else if (g === "missing") gloveMissing += 1;
  }

  const known = worn + missing;
  const helmetKnown = helmetWorn + helmetMissing;
  const gloveKnown = gloveWorn + gloveMissing;

  return {
    total,
    worn,
    missing,
    unknown,
    known,
    helmetWorn,
    helmetMissing,
    gloveWorn,
    gloveMissing,
    helmetRate: helmetKnown > 0 ? (helmetWorn / helmetKnown) * 100 : null,
    gloveRate: gloveKnown > 0 ? (gloveWorn / gloveKnown) * 100 : null,
    complianceRate: known > 0 ? (worn / known) * 100 : null,
  };
}

export function summarizeFrameTasks(frame: FramePayload) {
  const map = resolvePersonPpeMap(frame);
  const summary = summarizeFramePpe(map);
  const raw = resolveRawPpeSource(frame);
  return {
    ...summary,
    unassignedCount: countUnassignedDetections(raw),
    detectMode: frame.tasks?.detect_meta?.detect_mode ?? null,
    cropMode: frame.tasks?.detect_meta?.crop_mode ?? null,
  };
}
