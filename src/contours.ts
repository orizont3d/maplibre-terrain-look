// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// Contour lines as MapLibre style JSON, in a cartographic hand: index (principal) lines thicker and labeled with
// their height, intermediate lines thinner and fainter, the interval following the zoom as printed scales do.
// The lines come as vector tiles from `maplibre-contour` (see ./contour-source.js) with the properties `ele` (meters)
// and `level` (1 = index, 0 = intermediate). This file is pure: thresholds, expressions and layer JSON.
import type { ExpressionSpecification, LineLayerSpecification, SymbolLayerSpecification, VectorSourceSpecification } from 'maplibre-gl';
import { contourInterval } from '@orizont3d/relief';
import { contrastRatio, rgbOf, toHex } from './color.js';
import type { Stops } from './hypso.js';

/** Thrown for contour steps, an interval or a zoom option that is not valid; the message names the value. A
 *  RangeError, so a caller that does not need the difference can catch it as one. */
export class ContourStepsError extends RangeError {
  override readonly name = 'ContourStepsError';
}

/** maplibre-contour's thresholds: the tile zoom from which they hold -> [interval m, index interval m]. */
export type Thresholds = Record<number, [number, number]>;

/** The zoom steps of `@orizont3d/relief`'s `contourInterval` (200, 100, 50, 20, 10 m), every fifth line an index line. */
export function defaultThresholds(): Thresholds {
  return Object.fromEntries([9, 10, 12, 13, 14].map((z) => [z, [contourInterval(z), contourInterval(z) * 5]]));
}

/** Rows of [zoom, interval m, index interval m] in the topographic use: coarse lines far out, 20 m (index 100 m)
 *  in detail, 10 m (index 50 m) from zoom 15 (the printed scales 1:200k, 1:50k and 1:25k). */
export const TOPO_STEPS: ReadonlyArray<readonly [number, number, number]> = [[9, 200, 1000], [11, 100, 500], [12, 50, 100], [14, 20, 100], [15, 10, 50]];

const zoomOk = (z: unknown): z is number => typeof z === 'number' && Number.isFinite(z) && z >= 0 && z <= 24;

/** Thresholds from rows of [zoom ascending 0..24, interval m > 0, index m a multiple of it]. A row that is not is an
 *  error, never a silent fallback; no rows is the default. */
export function thresholdsOf(steps?: ReadonlyArray<readonly number[]>): Thresholds {
  if (!steps || !steps.length) return defaultThresholds();
  const out: Thresholds = {};
  let last = -1;
  for (const row of steps) {
    const [z, minor, index] = Array.isArray(row) ? row : [];
    if (row.length !== 3 || !zoomOk(z) || !(minor > 0) || !(index > 0) || index % minor !== 0 || z <= last)
      throw new ContourStepsError(`maplibre-terrain-look: steps row ${JSON.stringify(row)}: [zoom ascending 0..24, interval m > 0, index m a multiple of it] is needed`);
    out[z] = [minor, index];
    last = z;
  }
  return out;
}

/** A fixed interval at every zoom (every fifth line an index line). */
export function fixedThresholds(interval: number): Thresholds {
  if (!(interval > 0)) throw new ContourStepsError(`maplibre-terrain-look: an interval above 0 is needed, got ${interval}`);
  return { 0: [interval, interval * 5] };
}

/** [interval, index interval] in meters at a tile zoom, the way maplibre-contour picks it (the row of the highest zoom
 *  not above it); null below the first row (no lines there), never a guess. */
export function intervalAt(thresholds: Thresholds, zoom: number): [number, number] | null {
  let best = -Infinity;
  for (const k of Object.keys(thresholds)) { const z = Number(k); if (z <= zoom && z > best) best = z; }
  return best === -Infinity ? null : thresholds[best];
}

/** How the contour lines look. */
export interface ContourLook {
  /** Line color (a hex color, or an expression such as `contourInk`). */
  color: string | ExpressionSpecification;
  /** Opacity of the index lines (the others get 0.55 of it). */
  opacity: number;
  /** [from, to] zoom: the lines at 0 below `from`, in by `to`. */
  fadeIn?: readonly number[];
  /** The zoom from which the intermediate lines come in; below it only the index ones. 0 or unset = always. */
  indexOnlyBelow?: number;
  /** The zoom from which the heights are written on the index lines. 0 or unset = with the lines. */
  labelsFrom?: number;
}

/** The default look: brown lines ('#5c4028'), index lines at opacity 0.55. */
export const CONTOUR_LOOK: ContourLook = { color: '#5c4028', opacity: 0.55 };

const zoomToken = (v: unknown, where: string): number => {
  if (v === undefined || v === null || v === 0) return 0;
  if (!zoomOk(v)) throw new ContourStepsError(`maplibre-terrain-look: ${where} is ${JSON.stringify(v)}: a zoom 0..24 is needed`);
  return v;
};

/** The zoom from which the intermediate lines show (0 = always with the index ones). */
export const indexOnlyBelowOf = (look: Pick<ContourLook, 'indexOnlyBelow'>) => Math.min(14, zoomToken(look.indexOnlyBelow, 'indexOnlyBelow'));
/** The minzoom of the labels (0 = with the lines). */
export const labelsFromOf = (look: Pick<ContourLook, 'labelsFrom'>) => zoomToken(look.labelsFrom, 'labelsFrom');

/** The line opacity by zoom: index (level 1) at `opacity`, the others at 0.55 of it; from zoom 15 to 17 up to `close`
 *  (at least 0.75). With `fadeIn`, 0 below its start; with `indexOnlyBelow`, the intermediate lines at 0 below it. */
export function opacityByZoom(look: Pick<ContourLook, 'opacity' | 'fadeIn' | 'indexOnlyBelow'>): ExpressionSpecification {
  const op = look.opacity, close = Math.max(op, 0.75);
  const both = ['match', ['get', 'level'], 1, op, op * 0.55], indexOnly = ['match', ['get', 'level'], 1, op, 0];
  const near = ['match', ['get', 'level'], 1, close, close * 0.55];
  const f = Array.isArray(look.fadeIn) && look.fadeIn.length === 2 && look.fadeIn[0] < look.fadeIn[1] && look.fadeIn[1] < 15 ? look.fadeIn : null;
  const z0 = indexOnlyBelowOf(look), stops: [number, unknown][] = [];
  if (f) stops.push([f[0], 0], [f[1], z0 && f[1] < z0 ? indexOnly : both]);
  if (z0) {
    if (!f || f[1] < z0) stops.push([z0, indexOnly]);
    if (z0 + 1 < 15 && (!f || f[1] < z0 + 1)) stops.push([z0 + 1, both]);
  }
  stops.push([15, both], [17, near]);
  return ['interpolate', ['linear'], ['zoom'], ...stops.flat()] as ExpressionSpecification;
}

/** The line width in px by zoom: thin intermediate lines, thicker index lines, `k` times as wide. */
export const widthByZoom = (k = 1): ExpressionSpecification =>
  ['interpolate', ['linear'], ['zoom'], 15, ['match', ['get', 'level'], 1, 1.1 * k, 0.5 * k], 17, ['match', ['get', 'level'], 1, 2 * k, 1 * k]] as ExpressionSpecification;

/** A line color that reads on the tint under it: the dark ink where the tint is light, the light ink where it is dark,
 *  a `step` on the line's height (`ele`). It flips at the middle of two stops whose best ink differs, and every stop
 *  keeps at least `minRatio` (WCAG, default 3:1 for graphics) with the ink it gets; a pair that cannot is an error. */
export function contourInk(stops: Stops, o: { dark?: string; light?: string; minRatio?: number } = {}): ExpressionSpecification {
  const dark = toHex(rgbOf(o.dark ?? '#2b1d10')), light = toHex(rgbOf(o.light ?? '#ffffff')), min = o.minRatio ?? 3;
  const pick = (c: string) => (contrastRatio(c, dark) >= contrastRatio(c, light) ? dark : light);
  const out: unknown[] = ['step', ['get', 'ele'], pick(stops[0][1])];
  let cur = pick(stops[0][1]);
  stops.forEach((s, i) => {
    const ink = pick(s[1]);
    if (contrastRatio(s[1], ink) < min) throw new RangeError(`maplibre-terrain-look: no ink reaches ${min}:1 on ${s[1]} at ${s[0]} m`);
    if (i && ink !== cur) { out.push((stops[i - 1][0] + s[0]) / 2, ink); cur = ink; }
  });
  return out as unknown as ExpressionSpecification;
}

/** The layers of `contourLayers` (also `contourLineLayer` and `contourLabelLayer`). */
export interface ContourLayersOptions {
  /** The id prefix: layers are `<id>-lines` and `<id>-labels`. */
  id: string;
  /** The vector source (see `contourSourceSpec`). */
  source: string;
  /** Overrides of `CONTOUR_LOOK`. */
  look?: Partial<ContourLook>;
  /** Written heights on the index lines. Default true. */
  labels?: boolean;
  /** Label font stack. Default ['Noto Sans Regular']. */
  fonts?: string[];
  /** Label color. Default '#3b2a1a'. */
  labelColor?: string;
  /** Label halo color (a ground color, so the number reads). Default '#ffffff'. */
  haloColor?: string;
  /** Label size in px, at least 12. Default 12. */
  labelSize?: number;
  /** Label spacing along the line in px. Default 480. */
  labelSpacing?: number;
}

/** The line layer: index lines thicker, intermediate ones thinner and fainter, opacity by zoom. */
export function contourLineLayer(o: ContourLayersOptions): LineLayerSpecification {
  const look: ContourLook = { ...CONTOUR_LOOK, ...o.look };
  return {
    id: `${o.id}-lines`, type: 'line', source: o.source, 'source-layer': 'contours',
    layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: { 'line-color': look.color, 'line-opacity': opacityByZoom(look), 'line-width': widthByZoom(1) },
  };
}

/** The label layer: heights in meters on the index lines, along the line, 12 px at least. */
export function contourLabelLayer(o: ContourLayersOptions): SymbolLayerSpecification {
  const look: ContourLook = { ...CONTOUR_LOOK, ...o.look };
  const from = labelsFromOf(look), size = Math.max(12, o.labelSize ?? 12);
  return {
    id: `${o.id}-labels`, type: 'symbol', source: o.source, 'source-layer': 'contours',
    filter: ['>', ['get', 'level'], 0], ...(from ? { minzoom: from } : {}),
    layout: {
      'symbol-placement': 'line', 'symbol-spacing': o.labelSpacing ?? 480,
      'text-field': ['concat', ['number-format', ['get', 'ele'], {}], ' m'], 'text-font': o.fonts ?? ['Noto Sans Regular'],
      'text-size': size, 'text-pitch-alignment': 'viewport', 'text-max-angle': 30,
    },
    paint: { 'text-color': o.labelColor ?? '#3b2a1a', 'text-opacity': Math.min(1, look.opacity + 0.3), 'text-halo-color': o.haloColor ?? '#ffffff', 'text-halo-width': 1.4 },
  };
}

/** The line layer, then the label layer (unless `labels: false`). */
export function contourLayers(o: ContourLayersOptions): Array<LineLayerSpecification | SymbolLayerSpecification> {
  return o.labels === false ? [contourLineLayer(o)] : [contourLineLayer(o), contourLabelLayer(o)];
}

/** The vector source spec for contour tiles at `tiles` (the URL `contourSource` gives). */
export function contourSourceSpec(tiles: string, maxzoom = 15): VectorSourceSpecification {
  return { type: 'vector', tiles: [tiles], maxzoom };
}
