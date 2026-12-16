// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// Checks of a ramp, so it is verified rather than trusted: lightness order, the smallest step between neighboring
// colors (also as seen with a color vision deficiency), and the contrast of a line color against it.
import { CVD_KINDS, contrastRatio, distance, lightness, simulate, type Cvd } from './color.js';
import { colorsOf } from './ramps.js';

/** What `rampReport` measured on a ramp. */
export interface RampReport {
  /** Lightness (OKLab L) strictly rising from the first color to the last. */
  lightnessMonotone: boolean;
  /** The smallest OKLab distance (x100) between neighboring colors, as seen with normal vision. */
  minStep: number;
  /** The same as seen with each deficiency. */
  minStepCvd: Record<Cvd, number>;
  /** The lowest WCAG contrast of `ink` with any color of the ramp; null when no ink is given. */
  worstInkContrast: number | null;
}

/** Checks a ramp (an id or a list of hex colors): lightness order, the smallest perceptual step with normal vision
 *  and with each deficiency, and, with `ink` (a '#rrggbb' line or label color), its worst contrast on the ramp. */
export function rampReport(ramp: string | readonly string[], ink?: string): RampReport {
  const cs = colorsOf(ramp);
  const step = (list: readonly string[]) => Math.min(...list.slice(1).map((c, i) => distance(list[i], c)));
  const ls = cs.map(lightness);
  return {
    lightnessMonotone: ls.every((l, i) => !i || l > ls[i - 1]),
    minStep: step(cs),
    minStepCvd: Object.fromEntries(CVD_KINDS.map((k) => [k, step(cs.map((c) => simulate(c, k)))])) as Record<Cvd, number>,
    worstInkContrast: ink ? Math.min(...cs.map((c) => contrastRatio(c, ink))) : null,
  };
}
