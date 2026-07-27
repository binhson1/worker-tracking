/**
 * PPE helpers — safe reads for both crop modes (`part` | `person`).
 * Spec: CLIENT_PAYLOAD.md §5
 */

import type { PersonPpe, SegmentEntry } from "@/types/worker";

export function hasHelmet(person: PersonPpe | undefined | null): boolean {
  return Boolean(person?.helmet?.detected);
}

export function gloveCount(person: PersonPpe | undefined | null): number {
  if (!person) return 0;
  let n = 0;
  if (person.gloves.left) n += 1;
  if (person.gloves.right) n += 1;
  n += person.gloves.other?.length ?? 0;
  return n;
}

export function hasAnyGlove(person: PersonPpe | undefined | null): boolean {
  return gloveCount(person) > 0;
}

/** Fully compliant: helmet + at least one glove signal. */
export function isPpeCompliant(person: PersonPpe | undefined | null): boolean {
  return hasHelmet(person) && hasAnyGlove(person);
}

export function dominantHex(entry: SegmentEntry | null | undefined): string | null {
  if (!entry || entry.ignored || !entry.colors?.length) return null;
  return entry.colors[0].hex;
}

export function summarizeFramePpe(ppeMap: Record<string, PersonPpe> | undefined) {
  const entries = Object.values(ppeMap ?? {});
  const total = entries.length;
  if (total === 0) {
    return { total: 0, helmetRate: 0, gloveRate: 0, complianceRate: 0 };
  }

  let helmets = 0;
  let gloves = 0;
  let compliant = 0;

  for (const person of entries) {
    if (hasHelmet(person)) helmets += 1;
    if (hasAnyGlove(person)) gloves += 1;
    if (isPpeCompliant(person)) compliant += 1;
  }

  return {
    total,
    helmetRate: (helmets / total) * 100,
    gloveRate: (gloves / total) * 100,
    complianceRate: (compliant / total) * 100,
  };
}
