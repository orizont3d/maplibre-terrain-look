// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// Visual aids for the relief, as pure geometry in local meters (x east, y north, z up) around a center: a vertical
// altitude ruler, a reference grid with corner posts (a cage), and a ground ribbon for a zone's outline. The Three.js
// layers that draw them are in `./three`. Drawing aids (scales), not data.

/** The ruler's line segments at exaggeration `x`, from height `z0`: the pole and a tick every `step` real meters
 *  (longer at 0 and at `real`). A flat [x, y, z, x, y, z, ...] array. */
export function rulerSegments(x: number, z0: number, real = 500, step = 100): number[] {
  if (!(step > 0) || !(real > 0)) throw new RangeError('maplibre-terrain-look: real and step must be above 0');
  const pts = [0, 0, z0, 0, 0, z0 + real * x];
  for (let m = 0; m <= real; m += step) { const z = z0 + m * x, w = m === 0 || m === real ? 60 : 30; pts.push(-w, 0, z, w, 0, z); }
  return pts;
}

/** The heights the ruler's ticks stand for, in real meters (for a text alternative). */
export const rulerTicks = (real = 500, step = 100): number[] => { const t: number[] = []; for (let m = 0; m <= real; m += step) t.push(m); return t; };

/** The reference grid with corner posts drawn by `GridCageLayer`. */
export interface GridCageLook {
  /** Half the side of the square, meters. */
  half: number;
  /** Grid spacing, meters. */
  spacing: number;
  /** Height of the grid over the ground at the center, meters. */
  height: number;
  /** Line color, '#rrggbb'. */
  color: string;
  /** Line opacity, 0..1. */
  opacity: number;
}
/** The default grid: 2 km a side, a line every 250 m, 300 m over the ground, white at 0.55. */
export const GRID_CAGE: GridCageLook = { half: 1000, spacing: 250, height: 300, color: '#ffffff', opacity: 0.55 };

/** A look completed with the defaults and kept in sane ranges (at most 40 cells a side, half at least 50 m). */
export function gridCageLook(raw: Partial<GridCageLook> = {}): GridCageLook {
  const l = { ...GRID_CAGE, ...raw };
  l.half = Math.max(50, Number(l.half) || GRID_CAGE.half);
  l.spacing = Math.max(l.spacing > 0 ? l.spacing : GRID_CAGE.spacing, (l.half * 2) / 40);
  l.height = Math.max(0, Number(l.height) || 0);
  l.opacity = Math.min(1, Math.max(0, Number(l.opacity)));
  return l;
}

/** The cage's line segments: the grid at `height` over `z0`, a post at each corner with a tick every `spacing`. */
export function gridCageSegments(look: Pick<GridCageLook, 'half' | 'spacing' | 'height'>, z0 = 0): number[] {
  const { half, spacing, height } = look, top = z0 + height, out: number[] = [];
  const n = Math.round((half * 2) / spacing), step = (half * 2) / n;
  for (let i = 0; i <= n; i++) {
    const v = -half + i * step;
    out.push(v, -half, top, v, half, top, -half, v, top, half, v, top);
  }
  for (const [cx, cy] of [[-half, -half], [half, -half], [half, half], [-half, half]]) {
    out.push(cx, cy, z0, cx, cy, top);
    const t = Math.min(spacing * 0.12, 40), sx = Math.sign(cx), sy = Math.sign(cy);
    for (let z = z0; z <= top + 1e-6; z += spacing) out.push(cx, cy, z, cx - sx * t, cy, z, cx, cy, z, cx, cy - sy * t, z);
  }
  return out;
}

/** A ribbon of `w` meters along `pts` (local meters), as triangle positions at heights `z` (one per point). */
export function ribbon(pts: [number, number][], z: number[], w: number): Float32Array {
  if (z.length !== pts.length) throw new RangeError('maplibre-terrain-look: one height per point is needed');
  const out: number[] = [], n = pts.length;
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    const len = Math.hypot(x1 - x0, y1 - y0) || 1, nx = (-(y1 - y0) / len) * (w / 2), ny = ((x1 - x0) / len) * (w / 2);
    const a = [x0 - nx, y0 - ny, z[i]], b = [x0 + nx, y0 + ny, z[i]], c = [x1 + nx, y1 + ny, z[i + 1]], d = [x1 - nx, y1 - ny, z[i + 1]];
    out.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  return new Float32Array(out);
}
