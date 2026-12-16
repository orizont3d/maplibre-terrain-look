// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// The hypsometric tint as MapLibre style JSON: a `color-relief` layer whose color is an `interpolate` on
// ['elevation']. Land, bathymetry, or both with the coast at sea level. Pure: it returns JSON, it touches no map.
import type { ColorReliefLayerSpecification, ExpressionSpecification, RasterDEMSourceSpecification } from 'maplibre-gl';
import { heightRange as gridRange } from '@orizont3d/relief';
import { colorAt, toHex, rgbOf } from './color.js';
import { colorsOf } from './ramps.js';

/** Elevation stops, strictly ascending in meters: [elevation, '#rrggbb'][]. */
export type Stops = ReadonlyArray<readonly [number, string]>;

/** How `tintStops` spreads a ramp over a range. */
export interface TintOptions {
  /** A ramp id or a list of hex colors, low to high. Default 'higher-lighter'. */
  ramp?: string | readonly string[];
  /** >1 spends more of the ramp on the low ground, <1 on the high ground. Default 1 (even); at least 0.1. */
  gamma?: number;
  /** Color stops along the ramp (the expression's resolution), 2..64, rounded. Default 12. */
  steps?: number;
}

const round = (v: number) => Math.round(v * 100) / 100;

/** `steps + 1` stops from `min` to `max` (meters), the color at (k / steps) ^ (1 / gamma) along the ramp. Elevations
 *  are rounded to 0.01 m; a span too small for that gives fewer stops. Throws a RangeError unless max > min, both finite. */
export function tintStops(min: number, max: number, opts: TintOptions = {}): Stops {
  if (!Number.isFinite(min) || !Number.isFinite(max) || !(max > min)) throw new RangeError(`maplibre-terrain-look: a range with max > min is needed, got ${min}..${max}`);
  const colors = colorsOf(opts.ramp ?? 'higher-lighter'), n = Math.min(64, Math.max(2, Math.round(opts.steps ?? 12)));
  const g = Math.max(0.1, opts.gamma ?? 1), out: [number, string][] = [];
  for (let k = 0; k <= n; k++) {
    const e = round(min + ((max - min) * k) / n);
    if (out.length && e <= out[out.length - 1][0]) continue; // a span too small for the resolution: fewer stops, still ascending
    out.push([e, colorAt(colors, Math.pow(k / n, 1 / g))]);
  }
  if (out.length < 2) throw new RangeError(`maplibre-terrain-look: the range ${min}..${max} is too narrow for a ramp`);
  return out;
}

/** The two ramps of `landSeaStops` and where the coast is. */
export interface LandSeaOptions {
  /** The ramp above the sea level: an id or hex colors, low to high. Default 'higher-lighter'. */
  land?: string | readonly string[];
  /** The ramp below the sea level: an id or hex colors, deepest first. Default 'bathymetry'. */
  sea?: string | readonly string[];
  /** The elevation of the coast in meters (default 0). */
  seaLevel?: number;
  /** Stops in all; with both sides each side gets half (at least 2). Default 12. */
  steps?: number;
  /** As in `TintOptions.gamma`, for each side. */
  gamma?: number;
}

/** Bathymetry below `seaLevel` (deepest = `min`), land above it (highest = `max`), with an abrupt coast. A range that
 *  lies on one side of the sea level gives only that side's ramp. */
export function landSeaStops(min: number, max: number, opts: LandSeaOptions = {}): Stops {
  const level = opts.seaLevel ?? 0, sea = opts.sea ?? 'bathymetry', land = opts.land ?? 'higher-lighter';
  const half = (opts.steps ?? 12) <= 4 ? 2 : Math.round((opts.steps ?? 12) / 2);
  if (min >= level) return tintStops(min, max, { ramp: land, steps: opts.steps, gamma: opts.gamma });
  if (max <= level) return tintStops(min, max, { ramp: sea, steps: opts.steps, gamma: opts.gamma });
  const seaStops = tintStops(min, level, { ramp: sea, steps: half, gamma: opts.gamma });
  const landStops = tintStops(level, max, { ramp: land, steps: half, gamma: opts.gamma });
  // the first land stop sits a hair above the coast, so the interpolation is a step there
  const first = landStops[0], coast: [number, string] = [round(level + 0.01), first[1]];
  return [...seaStops, coast, ...landStops.slice(1).filter((s) => s[0] > coast[0])];
}

/** The `color-relief-color` expression of stops. */
export function colorReliefExpression(stops: Stops): ExpressionSpecification {
  if (stops.length < 2) throw new RangeError('maplibre-terrain-look: an expression needs at least two stops');
  stops.forEach((s, i) => { rgbOf(s[1]); if (i && !(s[0] > stops[i - 1][0])) throw new RangeError(`maplibre-terrain-look: stops must ascend, got ${stops[i - 1][0]} then ${s[0]}`); });
  return ['interpolate', ['linear'], ['elevation'], ...stops.flatMap((s) => [s[0], s[1]])] as ExpressionSpecification;
}

/** The color of stops at an elevation in meters (clamped to the first and last stop), the way MapLibre interpolates it. */
export function colorAtElevation(stops: Stops, elevation: number): string {
  if (elevation <= stops[0][0]) return toHex(rgbOf(stops[0][1]));
  const last = stops[stops.length - 1];
  if (elevation >= last[0]) return toHex(rgbOf(last[1]));
  let i = 0;
  while (stops[i + 1][0] < elevation) i++;
  const [e0, c0] = stops[i], [e1, c1] = stops[i + 1];
  return colorAt([c0, c1], (elevation - e0) / (e1 - e0));
}

/** The p-th and (100 - p)-th percentiles of heights (NaN ignored), to stretch a ramp over what is in view; null without
 *  samples (null over wrong); a flat range gets 1 m. */
export function percentileRange(samples: ArrayLike<number>, clip = 2): { min: number; max: number } | null {
  const v = Array.from(samples).filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const at = (p: number) => v[Math.min(v.length - 1, Math.max(0, Math.round((p / 100) * (v.length - 1))))];
  const min = at(clip), max = at(100 - clip);
  return max - min < 1 ? { min, max: min + 1 } : { min, max };
}

/** The lowest and highest height of a grid or any list (NaN and the optional `noData` value ignored), from `@orizont3d/relief`. */
export const rangeOf = gridRange;

/** The `color-relief` layer of `colorReliefLayer`. */
export interface TintLayerOptions {
  /** The layer id. */
  id: string;
  /** The id of a `raster-dem` source already on the map. */
  source: string;
  /** The elevation stops (`tintStops`, `landSeaStops`), strictly ascending. */
  stops: Stops;
  /** `color-relief-opacity`, 0..1. Default 0.55. */
  opacity?: number;
  /** The layer's minzoom; none by default. */
  minzoom?: number;
  /** The layer's maxzoom; none by default. */
  maxzoom?: number;
}

/** A `color-relief` layer. Add it under the hillshade and the lines (`map.addLayer(layer, beforeId)`). */
export function colorReliefLayer(o: TintLayerOptions): ColorReliefLayerSpecification {
  return {
    id: o.id, type: 'color-relief', source: o.source,
    ...(o.minzoom !== undefined ? { minzoom: o.minzoom } : {}), ...(o.maxzoom !== undefined ? { maxzoom: o.maxzoom } : {}),
    paint: { 'color-relief-color': colorReliefExpression(o.stops), 'color-relief-opacity': o.opacity ?? 0.55 },
  };
}

/** The `raster-dem` source of `demSourceSpec`. */
export interface DemSourceOptions {
  /** Tile URL template with {z}/{x}/{y}. */
  tiles: string;
  /** How the tiles pack the elevation in RGB. Default 'terrarium'. */
  encoding?: 'mapbox' | 'terrarium';
  /** Tile size in pixels. Default 256. */
  tileSize?: number;
  /** The highest zoom of the tiles (MapLibre overzooms past it); none by default. */
  maxzoom?: number;
  /** The DEM's attribution (HTML), shown by the attribution control; none when empty. */
  attribution?: string;
}

/** A `raster-dem` source spec. */
export function demSourceSpec(o: DemSourceOptions): RasterDEMSourceSpecification {
  return {
    type: 'raster-dem', tiles: [o.tiles], encoding: o.encoding ?? 'terrarium', tileSize: o.tileSize ?? 256,
    ...(o.maxzoom !== undefined ? { maxzoom: o.maxzoom } : {}), ...(o.attribution ? { attribution: o.attribution } : {}),
  };
}
