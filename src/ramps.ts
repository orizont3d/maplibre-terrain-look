// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// Hypsometric tints as named ramps (low to high). Land ramps get lighter with height, so they read the same with a
// color vision deficiency and in gray; the bathymetry ramp gets lighter toward the surface ("the shallower, the
// lighter"). The color values are original (set in OKLCH with even lightness steps); the principles are cited.
// Not a reading of height in meters by itself: pair a ramp with its legend (legend.ts).
import { colorAt } from './color.js';

/** A named hypsometric ramp. */
export interface Ramp {
  /** The id `rampById` and the `ramp` options take, for example 'higher-lighter'. */
  id: string;
  /** A short English name for a picker or a legend. */
  label: string;
  /** 'land' rises with elevation; 'bathymetry' runs from the deepest water to the surface. */
  kind: 'land' | 'bathymetry';
  /** '#rrggbb' stops, low to high (for bathymetry: the deepest first, the surface last). */
  colors: readonly string[];
  /** The principle the ramp follows. */
  after: string;
}

/** The built-in ramps: 'higher-lighter' and 'humid' (land), 'bathymetry'. */
export const RAMPS: readonly Ramp[] = [
  {
    id: 'higher-lighter', label: 'Higher is lighter', kind: 'land',
    colors: ['#4b726c', '#5f8a72', '#81a071', '#adb276', '#cfc595', '#e7dcbf', '#f8f5ec'],
    after: 'Imhof, Cartographic Relief Presentation (1982), ch. 13',
  },
  {
    id: 'humid', label: 'Humid lowlands', kind: 'land',
    colors: ['#407750', '#5e8d53', '#88a05d', '#b3af78', '#d5c1a0', '#e8d9cc', '#f8f5ef'],
    after: 'Patterson and Jenny, Cartographic Perspectives 69 (2011)',
  },
  {
    id: 'bathymetry', label: 'Bathymetry', kind: 'bathymetry',
    colors: ['#0a2540', '#12406b', '#1f5f90', '#3f87b6', '#78b0d0', '#b5d4e5', '#e6f1f6'],
    after: 'Sequential light-to-dark, the deeper the darker (Brewer, ColorBrewer sequential schemes)',
  },
];

/** Thrown by `rampById` (and every option that takes a ramp id) for an id that is not in `RAMPS`. A RangeError, so a
 *  caller that does not need the difference can catch it as one. */
export class UnknownRampError extends RangeError {
  override readonly name = 'UnknownRampError';
}

/** A ramp by id; an unknown id is an error naming the known ones, never a silent default. */
export function rampById(id: string): Ramp {
  const r = RAMPS.find((x) => x.id === id);
  if (!r) throw new UnknownRampError(`maplibre-terrain-look: unknown ramp ${JSON.stringify(id)}; known: ${RAMPS.map((x) => x.id).join(', ')}`);
  return r;
}

/** The ramp's colors as a list: a ramp id, or a list of hex colors (at least two) passed through checked. Throws
 *  `UnknownRampError` for an unknown id and a RangeError for a short list or a color that is not hex. */
export function colorsOf(ramp: string | readonly string[]): readonly string[] {
  if (typeof ramp === 'string') return rampById(ramp).colors;
  if (ramp.length < 2) throw new RangeError('maplibre-terrain-look: a ramp needs at least two colors');
  ramp.forEach((c) => colorAt([c, c], 0));
  return ramp;
}
