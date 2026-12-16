// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { contourInterval } from '@orizont3d/relief';
import {
  ContourStepsError, TOPO_STEPS, contourInk, contourLabelLayer, contourLayers, contourSourceSpec, contrastRatio, defaultThresholds, fixedThresholds,
  indexOnlyBelowOf, intervalAt, labelsFromOf, landSeaStops, opacityByZoom, tintStops, thresholdsOf, widthByZoom,
} from '../src/index.js';
import { VECTOR, styleErrors } from './helpers.js';

describe('the contour interval by zoom', () => {
  it('follows relief\'s zoom steps by default (200, 100, 50, 20, 10 m), every fifth line an index line', () => {
    const t = defaultThresholds();
    for (const z of [9, 10, 11, 12, 13, 14, 15, 16]) {
      const [minor, index] = intervalAt(t, z)!;
      expect(minor).toBe(contourInterval(z < 10 ? 9 : z));
      expect(index).toBe(minor * 5);
    }
    expect(intervalAt(t, 9)).toEqual([200, 1000]);
    expect(intervalAt(t, 12.5)).toEqual([50, 250]);
    expect(intervalAt(t, 14)).toEqual([10, 50]);
  });
  it('gets finer as the zoom rises (never coarser)', () => {
    const t = defaultThresholds();
    let last = Infinity;
    for (let z = 9; z <= 16; z += 0.5) { const [m] = intervalAt(t, z)!; expect(m).toBeLessThanOrEqual(last); last = m; }
  });
  it('draws no lines below the first row: null, not a guess', () => { expect(intervalAt(defaultThresholds(), 8)).toBeNull(); });
  it('takes the printed-scale steps (200 m far out, 100 m at 1:200k, 20 m in detail, 10 m close)', () => {
    const t = thresholdsOf(TOPO_STEPS);
    expect(intervalAt(t, 9)).toEqual([200, 1000]);
    expect(intervalAt(t, 11)).toEqual([100, 500]);
    expect(intervalAt(t, 13)).toEqual([50, 100]);
    expect(intervalAt(t, 14)).toEqual([20, 100]);
    expect(intervalAt(t, 15)).toEqual([10, 50]);
  });
  it('fixes one interval at every zoom', () => {
    const t = fixedThresholds(25);
    expect(intervalAt(t, 0)).toEqual([25, 125]);
    expect(intervalAt(t, 20)).toEqual([25, 125]);
    expect(() => fixedThresholds(0)).toThrow(ContourStepsError);
  });
  it('fails loudly on broken steps instead of falling back', () => {
    expect(() => thresholdsOf([[12, 10, 25]])).toThrow(ContourStepsError); // 25 is not a multiple of 10
    expect(() => thresholdsOf([[12, 10, 50], [11, 20, 100]])).toThrow(/ascending/);
    expect(() => thresholdsOf([[12, 10, 50], [12, 5, 50]])).toThrow(ContourStepsError);
    expect(() => thresholdsOf([[25, 10, 50]])).toThrow(ContourStepsError);
    expect(() => thresholdsOf([[12, 0, 50]])).toThrow(ContourStepsError);
    expect(() => thresholdsOf([[12, 10]])).toThrow(ContourStepsError);
    expect(thresholdsOf([])).toEqual(defaultThresholds());
    expect(thresholdsOf(undefined)).toEqual(defaultThresholds());
  });
});

describe('the zoom tokens', () => {
  it('reads indexOnlyBelow (capped at 14) and labelsFrom, 0 when unset, an error when out of range', () => {
    expect(indexOnlyBelowOf({})).toBe(0);
    expect(indexOnlyBelowOf({ indexOnlyBelow: 20 })).toBe(14);
    expect(labelsFromOf({ labelsFrom: 13 })).toBe(13);
    expect(() => labelsFromOf({ labelsFrom: 40 })).toThrow(ContourStepsError);
    expect(() => indexOnlyBelowOf({ indexOnlyBelow: -2 })).toThrow(ContourStepsError);
  });
  it('keeps the line opacity: index at opacity, the others at 0.55 of it, up to at least 0.75 close in', () => {
    const e = opacityByZoom({ opacity: 0.4 }) as unknown as unknown[];
    expect(e.slice(0, 3)).toEqual(['interpolate', ['linear'], ['zoom']]);
    expect(e[3]).toBe(15);
    expect(e[4]).toEqual(['match', ['get', 'level'], 1, 0.4, 0.4 * 0.55]);
    expect(e[5]).toBe(17);
    expect(e[6]).toEqual(['match', ['get', 'level'], 1, 0.75, 0.75 * 0.55]);
  });
  it('fades the lines in over fadeIn and brings the intermediate ones in from indexOnlyBelow', () => {
    const e = opacityByZoom({ opacity: 0.5, fadeIn: [10, 12], indexOnlyBelow: 13 }) as unknown as unknown[];
    const zooms = e.filter((_, i) => i >= 3 && (i - 3) % 2 === 0);
    expect(zooms).toEqual([10, 12, 13, 14, 15, 17]);
    expect(e[4]).toBe(0);
    for (let i = 3; i + 2 < e.length; i += 2) expect(e[i + 2]).toBeGreaterThan(e[i] as number); // zooms strictly ascend
  });
  it('ignores a fadeIn that is not [from < to < 15]', () => {
    expect(opacityByZoom({ opacity: 0.5, fadeIn: [12, 10] })).toEqual(opacityByZoom({ opacity: 0.5 }));
    expect(opacityByZoom({ opacity: 0.5, fadeIn: [10, 16] })).toEqual(opacityByZoom({ opacity: 0.5 }));
  });
  it('makes index lines thicker than intermediate ones', () => {
    const w = widthByZoom(2) as unknown as unknown[][];
    expect(w[4]).toEqual(['match', ['get', 'level'], 1, 2.2, 1]);
    expect(w[6]).toEqual(['match', ['get', 'level'], 1, 4, 2]);
  });
});

describe('the contour layers (style JSON)', () => {
  it('give a line layer and a label layer that pass MapLibre\'s own validation', () => {
    const layers = contourLayers({ id: 'ct', source: 'contours', look: { opacity: 0.5, fadeIn: [9, 11], indexOnlyBelow: 13, labelsFrom: 12 } });
    expect(layers.map((l) => l.id)).toEqual(['ct-lines', 'ct-labels']);
    expect(styleErrors({ contours: VECTOR }, layers)).toEqual([]);
    expect(JSON.parse(JSON.stringify(layers))).toEqual(layers);
  });
  it('label only the index lines (level above 0), from labelsFrom, in meters, at 12 px or more', () => {
    const labels = contourLabelLayer({ id: 'ct', source: 'contours', look: { labelsFrom: 12 }, labelSize: 8 });
    expect(labels).toMatchObject({ type: 'symbol', filter: ['>', ['get', 'level'], 0], minzoom: 12 });
    expect(labels.layout!['text-field']).toEqual(['concat', ['number-format', ['get', 'ele'], {}], ' m']);
    expect(labels.layout!['symbol-placement']).toBe('line');
    expect(labels.layout!['text-size']).toBe(12);
  });
  it('keeps the label color at 4.5:1 against its halo (the defaults)', () => {
    const labels = contourLabelLayer({ id: 'ct', source: 'contours' });
    expect(contrastRatio(labels.paint!['text-color'] as string, labels.paint!['text-halo-color'] as string)).toBeGreaterThanOrEqual(4.5);
  });
  it('can leave the labels out', () => { expect(contourLayers({ id: 'ct', source: 'contours', labels: false })).toHaveLength(1); });
  it('writes the vector source spec', () => {
    const s = contourSourceSpec('maplibre-contour://{z}/{x}/{y}?x=1', 12);
    expect(s).toEqual({ type: 'vector', tiles: ['maplibre-contour://{z}/{x}/{y}?x=1'], maxzoom: 12 });
  });
});

describe('contourInk', () => {
  for (const [name, stops] of [['land', tintStops(0, 2000)], ['bathymetry', tintStops(-4000, 0, { ramp: 'bathymetry' })], ['land and sea', landSeaStops(-400, 1200)]] as const) {
    it(`keeps 3:1 with the tint at every stop (${name})`, () => {
      const e = contourInk(stops) as unknown as unknown[];
      expect(e.slice(0, 2)).toEqual(['step', ['get', 'ele']]);
      const inkAt = (m: number): string => { let ink = e[2] as string; for (let i = 3; i < e.length; i += 2) if (m >= (e[i] as number)) ink = e[i + 1] as string; return ink; };
      for (const [m, color] of stops) expect(contrastRatio(color, inkAt(m))).toBeGreaterThanOrEqual(3);
    });
  }
  it('uses the dark ink on the light tint and the light ink on the dark tint (bathymetry)', () => {
    const e = contourInk(tintStops(-4000, 0, { ramp: 'bathymetry' }), { dark: '#000000', light: '#ffffff' }) as unknown as string[];
    expect(e[2]).toBe('#ffffff'); // the deepest, darkest blue
    expect(e).toContain('#000000'); // the shallow, light blue
  });
  it('fails when no ink reaches the ratio', () => {
    expect(() => contourInk([[0, '#808080'], [1, '#909090']], { dark: '#707070', light: '#a0a0a0' })).toThrow(/no ink/);
  });
  it('is a valid line color', () => {
    const layers = contourLayers({ id: 'ct', source: 'contours', look: { color: contourInk(landSeaStops(-400, 1200)) } });
    expect(styleErrors({ contours: VECTOR }, layers)).toEqual([]);
  });
});
