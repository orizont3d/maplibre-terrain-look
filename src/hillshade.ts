// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// The hillshade's look as MapLibre paint JSON: one light (the sun), four lights around it with a color each, or the
// chromatic look (three lights, a color each). Pure; the sun is plain numbers ({ azimuth, altitude } in degrees).
import type { ExpressionSpecification, HillshadeLayerSpecification } from 'maplibre-gl';
import { rgbOf, toHex } from './color.js';

/** The sun for a hillshade, in degrees. */
export interface Sun {
  /** Degrees clockwise from north. */
  azimuth: number;
  /** Degrees above the horizon; 0 or less is night. */
  altitude: number;
}

const norm = (a: number) => Math.round(((a % 360) + 360) % 360);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const mixHex = (a: string, b: string, t: number) => { const x = rgbOf(a), y = rgbOf(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };

/** The `paint` of a MapLibre `hillshade` layer. */
export type HillshadePaint = HillshadeLayerSpecification['paint'];

/** A plain hillshade: one light from `direction` (the real sun's azimuth, or 315), shadows in `shadow`. */
export function hillshadePaint(o: { exaggeration?: number; direction?: number; altitude?: number; shadow?: string; highlight?: string; accent?: string } = {}): HillshadePaint {
  return {
    'hillshade-method': 'standard',
    'hillshade-illumination-anchor': 'map',
    'hillshade-illumination-direction': norm(o.direction ?? 315),
    ...(o.altitude ? { 'hillshade-illumination-altitude': clamp(o.altitude, 1, 89) } : {}),
    'hillshade-exaggeration': clamp(o.exaggeration ?? 0.35, 0, 1),
    'hillshade-shadow-color': o.shadow ?? 'rgba(70, 58, 44, 0.25)',
    'hillshade-highlight-color': o.highlight ?? 'rgba(255, 255, 255, 0.2)',
    'hillshade-accent-color': o.accent ?? 'rgba(70, 58, 44, 0.1)',
  };
}

/** A hillshade lit by the sun: its direction, the shadow warming toward `golden` (0..1, near the horizon). Under the
 *  horizon the light stays fixed (315) and the shade weakens by `night`. */
export function sunHillshadePaint(sun: Sun, o: { exaggeration?: number; golden?: number; night?: number } = {}): HillshadePaint {
  const up = sun.altitude > 0, golden = clamp(o.golden ?? 0, 0, 1) * 0.8, e = o.exaggeration ?? 0.35;
  return hillshadePaint({
    direction: up ? sun.azimuth : 315,
    exaggeration: up ? e : e * (o.night ?? 0.7),
    shadow: up ? mixHex('#000000', '#6b4a12', golden) : '#000000',
    highlight: '#ffffff', accent: '#000000',
  });
}

/** Four light directions around the sun's azimuth (multidirectional), with their altitudes. */
export function multiLight(azimuth: number, up = true): { direction: number[]; altitude: number[] } {
  const base = up ? azimuth : 315;
  return { direction: [norm(base - 45), norm(base), norm(base + 45), norm(base + 90)], altitude: [30, 45, 30, 20] };
}

/** The colors of the four lights of `multiLight` and of their shadows: the sun's own light warm, the side and back
 *  lights cool, the shadows violet and blue instead of black; at night all neutral and dim. */
export function coloredLights(up = true): { highlight: string[]; shadow: string[] } {
  if (!up) return { highlight: ['#b8c0d8', '#c4cbe0', '#b8c0d8', '#aab3cc'], shadow: ['#10131c', '#0d1018', '#10131c', '#121520'] };
  return { highlight: ['#ffe2b8', '#fff4dc', '#d9e6ff', '#c9d2ff'], shadow: ['#3d2c55', '#2c2338', '#24344f', '#2a2f4a'] };
}

/** Four colored lights around the sun as paint (multidirectional, one color per light); `colored: false` gives white
 *  lights and black shadows. Exaggeration 0..1, default 0.35. */
export function multiHillshadePaint(sun: Sun, o: { exaggeration?: number; colored?: boolean } = {}): HillshadePaint {
  const up = sun.altitude > 0, l = multiLight(sun.azimuth, up), c = o.colored === false ? null : coloredLights(up);
  return {
    'hillshade-method': 'multidirectional',
    'hillshade-illumination-anchor': 'map',
    'hillshade-illumination-direction': l.direction,
    'hillshade-illumination-altitude': l.altitude,
    'hillshade-exaggeration': clamp(o.exaggeration ?? 0.35, 0, 1),
    'hillshade-highlight-color': c ? c.highlight : '#ffffff',
    'hillshade-shadow-color': c ? c.shadow : '#000000',
  } as HillshadePaint;
}

/** The chromatic hillshade: three colored lights around a middle azimuth. */
export interface ChromaticLook {
  /** The middle light's azimuth in degrees from north, clockwise; -1 = the sun's while it is up (315 otherwise). */
  azimuth: number;
  /** Degrees between the three lights (120 = all round the compass; 45 = a fan round the middle one). */
  spread: number;
  /** The lights' height over the horizon in degrees (low = long, grazing shade). */
  altitude: number;
  /** Three hex colors, for the lights at azimuth minus spread, azimuth, azimuth plus spread. */
  colors: readonly [string, string, string];
  /** The other end of each light: the shadow color in 'screen', the highlight color in 'multiply'. Default black in
   *  'screen', white in 'multiply'. */
  base?: string;
  /** 'screen' = colored lights over dark shadows (a dark map); 'multiply' = colored shadows under white lights (a light map). */
  blend: 'screen' | 'multiply';
  /** The hillshade's exaggeration, 0..1. */
  strength: number;
}

/** The default chromatic look: red, yellow and blue lights 120 degrees apart around the sun, 35 degrees up, 'screen'. */
export const CHROMATIC: ChromaticLook = { azimuth: -1, spread: 120, altitude: 35, colors: ['#ff5a4d', '#ffd24d', '#4d8dff'], blend: 'screen', strength: 0.6 };

/** The three lights for MapLibre's multidirectional hillshade: directions, altitudes, highlight and shadow colors
 *  (one entry per light). Spread is clamped to 5..180 and altitude to 5..85 degrees. A color that is not hex is an error. */
export function chromaticLights(look: ChromaticLook = CHROMATIC, sun?: Sun): { direction: number[]; altitude: number[]; highlight: string[]; shadow: string[] } {
  const mid = look.azimuth >= 0 ? look.azimuth : sun && sun.altitude > 0 ? sun.azimuth : 315;
  const spread = clamp(look.spread, 5, 180), alt = clamp(look.altitude, 5, 85), multiply = look.blend === 'multiply';
  const cols = look.colors.map((c) => toHex(rgbOf(c)));
  const base = toHex(rgbOf(look.base ?? (multiply ? '#ffffff' : '#000000'))), same = [base, base, base];
  return { direction: [norm(mid - spread), norm(mid), norm(mid + spread)], altitude: [alt, alt, alt], highlight: multiply ? same : cols, shadow: multiply ? cols : same };
}

/** The chromatic look as `hillshade` paint (multidirectional, the lights of `chromaticLights`). Without `sun`, or with
 *  the sun down, an azimuth of -1 lights from 315 degrees. */
export function chromaticHillshadePaint(look: ChromaticLook = CHROMATIC, sun?: Sun): HillshadePaint {
  const c = chromaticLights(look, sun);
  return {
    'hillshade-method': 'multidirectional',
    'hillshade-illumination-anchor': 'map',
    'hillshade-illumination-direction': c.direction,
    'hillshade-illumination-altitude': c.altitude,
    'hillshade-highlight-color': c.highlight,
    'hillshade-shadow-color': c.shadow,
    'hillshade-exaggeration': clamp(look.strength, 0, 1),
  } as HillshadePaint;
}

/** An exaggeration as is up to zoom `from`, growing to twice (at most 1) at `to`: wide frames unchanged, close ones stronger. */
export const strongerWhenClose = (e: number, from = 15, to = 17): ExpressionSpecification =>
  ['interpolate', ['linear'], ['zoom'], from, e, to, Math.min(1, e * 2)];

/** A `hillshade` layer. */
export function hillshadeLayer(o: { id: string; source: string; paint: HillshadePaint; minzoom?: number; maxzoom?: number }): HillshadeLayerSpecification {
  return {
    id: o.id, type: 'hillshade', source: o.source,
    ...(o.minzoom !== undefined ? { minzoom: o.minzoom } : {}), ...(o.maxzoom !== undefined ? { maxzoom: o.maxzoom } : {}),
    paint: o.paint,
  };
}
