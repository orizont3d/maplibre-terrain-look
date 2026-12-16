// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// A "rising" contour reveal as style JSON: a height threshold climbs from `from` to `to`, the lines under it drawn, the
// one at it fading in; with a radial center (radial.ts) a disc grows outward on the same progress. Stateless: give a
// progress k in 0..1, get the filter and opacity expressions for that frame. The caller owns the clock (a timer, a
// video frame, a slider) and decides what reduced motion means (use k = 1).
import type { ExpressionSpecification, FilterSpecification } from 'maplibre-gl';
import { radialEdge, radialFade } from './disc.js';

/** The threshold at progress k (eased out), between `from` and `to`. */
export const riseThreshold = (k: number, from: number, to: number): number => {
  const t = Math.min(1, Math.max(0, k)), e = 1 - (1 - t) * (1 - t);
  return from + (to - from) * e;
};

/** The heights of a rise, in meters. */
export interface RiseOptions {
  /** The height the threshold starts at, meters. */
  from: number;
  /** The height every line is drawn by, meters; above `from`. */
  to: number;
  /** Meters the fade spans (default 15: a contour and a half at 10 m; at least 5). */
  fade?: number;
  /** A disc radius in meters: lines are also masked by `r` (needs the radial protocol). 0 or unset = none. */
  radius?: number;
}

/** The expressions of one frame of a rise, for the contour line and label layers. */
export interface RiseFrame {
  /** The filter for the line layer: the lines under the threshold (and inside the disc). */
  filter: FilterSpecification;
  /** Multiply into the line opacity. */
  opacity: ExpressionSpecification;
  /** The filter for the height labels: only lines fully drawn. */
  labelFilter: FilterSpecification;
}

/** The frame at progress k in 0..1 (clamped, eased out). Throws a RangeError unless `to` > `from`. */
export function riseFrame(k: number, o: RiseOptions): RiseFrame {
  if (!(o.to > o.from)) throw new RangeError(`maplibre-terrain-look: a rise needs to > from, got ${o.from}..${o.to}`);
  const fade = Math.max(5, o.fade ?? 15), radius = o.radius && o.radius > 0 ? o.radius : 0;
  const thr = riseThreshold(k, o.from, o.to + fade);
  const ramp = ['interpolate', ['linear'], ['get', 'ele'], thr - fade, 1, thr, 0];
  if (!radius) {
    return {
      filter: ['<=', ['get', 'ele'], thr], opacity: ramp as ExpressionSpecification,
      labelFilter: ['all', ['>', ['get', 'level'], 0], ['<=', ['get', 'ele'], thr - fade]],
    };
  }
  const rFade = radialFade(radius), edge = radialEdge(k, radius, rFade);
  const disc = ['interpolate', ['linear'], ['get', 'r'], edge - rFade, 1, edge, 0];
  return {
    filter: ['all', ['<=', ['get', 'ele'], thr], ['<=', ['get', 'r'], edge]],
    opacity: ['*', ramp, disc] as unknown as ExpressionSpecification,
    labelFilter: ['all', ['>', ['get', 'level'], 0], ['<=', ['get', 'ele'], thr - fade], ['<=', ['get', 'r'], edge - rFade]],
  };
}

/** The line opacity while a rise is drawing: the index lines at `opacity`, the others at 0.55 of it, times the frame's
 *  fade. MapLibre allows `zoom` only at the top level of an expression, so this replaces `opacityByZoom` for the
 *  length of the reveal (put `opacityByZoom` back after). */
export function riseLineOpacity(frame: RiseFrame, opacity: number): ExpressionSpecification {
  return ['*', ['match', ['get', 'level'], 1, opacity, opacity * 0.55], frame.opacity] as unknown as ExpressionSpecification;
}
