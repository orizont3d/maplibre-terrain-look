// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// The legend as data: altitudes with their colors, and "no data" apart, so an application can draw it as a bar, a
// table or a list, and read it out. The colors are those of the stops the layer uses (hypso.ts), never retyped.
import { colorAtElevation, type Stops } from './hypso.js';

/** One labeled elevation of the legend. */
export interface LegendEntry {
  /** Meters. */
  elevation: number;
  /** '#rrggbb', the color the layer gives this elevation. */
  color: string;
  /** For text: "1,200 m". */
  label: string;
}

/** The legend of a tint as data (`legendOf`). */
export interface Legend {
  /** The heading, 'Elevation' unless `LegendOptions.title` says otherwise. */
  title: string;
  /** The unit of every `elevation`: meters. */
  unit: 'm';
  /** Ascending. The first and last are the ends of the ramp, the ones between sit on round numbers. */
  entries: LegendEntry[];
  /** Where the map has no elevation data: kept apart, never one of the classes. */
  noData: { label: string; color: string };
  /** A sentence that says what the colors mean, for a text alternative (English). */
  summary: string;
}

/** The heights a bar labels: the min and the max, and between them a round step of 10, 20, 50, 100, 200, 500 or 1000 m
 *  that gives four to seven labels. */
export function altitudeTicks(min: number, max: number): number[] {
  if (!(max > min)) return [Math.round(min)];
  const span = max - min, step = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000].find((st) => span / st <= 6) ?? 5000;
  const out: number[] = [Math.round(min) || 0];
  for (let v = Math.ceil(min / step) * step || 0; v < max; v += step) if (v - out[out.length - 1] >= step * 0.4) out.push(v);
  if (Math.round(max) - out[out.length - 1] >= step * 0.4) out.push(Math.round(max)); else out[out.length - 1] = Math.round(max);
  // a range that crosses the sea level always labels it
  if (min < 0 && max > 0 && !out.includes(0)) {
    const kept = out.filter((v, i) => i === 0 || i === out.length - 1 || Math.abs(v) >= step * 0.4);
    return [...kept, 0].sort((a, b) => a - b);
  }
  return out;
}

const fmt = (v: number) => `${v < 0 ? '-' : ''}${Math.abs(v).toLocaleString('en-US')} m`;

/** Texts and colors of `legendOf`. */
export interface LegendOptions {
  /** The heading. Default 'Elevation'. */
  title?: string;
  /** The label of the no-data entry. Default 'No elevation data'. */
  noDataLabel?: string;
  /** The color of the map where there is no data (the style's background). Default '#d4d4d4'. */
  noDataColor?: string;
  /** Labels at these elevations instead of the round ticks. */
  ticks?: number[];
}

/** The legend of the stops a tint layer uses: labeled elevations (round ticks from `altitudeTicks`, or `o.ticks`) with
 *  the colors the layer gives them, the no-data entry apart, and a summary sentence. */
export function legendOf(stops: Stops, o: LegendOptions = {}): Legend {
  const min = stops[0][0], max = stops[stops.length - 1][0];
  const entries = (o.ticks ?? altitudeTicks(min, max)).map((e) => ({ elevation: e, color: colorAtElevation(stops, e), label: fmt(e) }));
  const first = entries[0], last = entries[entries.length - 1];
  return {
    title: o.title ?? 'Elevation',
    unit: 'm',
    entries,
    noData: { label: o.noDataLabel ?? 'No elevation data', color: o.noDataColor ?? '#d4d4d4' },
    summary: `Elevation from ${first.label} (${first.color}) to ${last.label} (${last.color}) in ${entries.length} labeled steps. Areas without elevation data are shown apart, as "${o.noDataLabel ?? 'No elevation data'}".`,
  };
}

/** A CSS `linear-gradient` of the stops, low to high along `direction` ('to top' by default), for a legend bar. */
export function legendGradient(stops: Stops, direction = 'to top'): string {
  const min = stops[0][0], span = stops[stops.length - 1][0] - min || 1;
  return `linear-gradient(${direction}, ${stops.map((s) => `${s[1]} ${(((s[0] - min) / span) * 100).toFixed(2)}%`).join(', ')})`;
}
