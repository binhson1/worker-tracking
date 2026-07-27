"use client";

/** Subtle floating particles for cyber atmosphere (CSS-only, cheap). */
export function ParticleBackground() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="particle-field absolute inset-0 opacity-40" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(34,211,238,0.08),transparent_55%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_right,rgba(168,85,247,0.08),transparent_50%)]" />
    </div>
  );
}

/** Holographic grid + scanline overlay. */
export function HolographicGrid() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="holo-grid absolute inset-0 opacity-[0.18]" />
      <div className="scanlines absolute inset-0 opacity-[0.07]" />
    </div>
  );
}
