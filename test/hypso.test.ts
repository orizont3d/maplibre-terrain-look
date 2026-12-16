// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import {
  colorReliefExpression, colorReliefLayer, colorAtElevation, demSourceSpec, landSeaStops, percentileRange, rangeOf, rampById, tintStops,
} from '../src/index.js';
import { DEM, styleErrors } from './helpers.js';

const ascending = (xs: readonly (readonly [number, string])[]) => xs.every((s, i) => !i || s[0] > xs[i - 1][0]);

describe('tintStops', () => {
  it('spans the range with the ramp\'s first color at min and last at max, strictly ascending', () => {
    const s = tintStops(100, 1300, { ramp: 'higher-lighter', steps: 12 });
    expect(s).toHaveLength(13);
    expect(s[0]).toEqual([100, rampById('higher-lighter').colors[0]]);
    expect(s[12]).toEqual([1300, rampById('higher-lighter').colors.at(-1)]);
    expect(ascending(s)).toBe(true);
  });
  it('spends more of the ramp on the low ground with gamma > 1', () => {
    const flat = tintStops(0, 1000, { steps: 10 }), low = tintStops(0, 1000, { steps: 10, gamma: 2 });
    // the color at the middle is further along the ramp (lighter) with gamma 2
    expect(low[5][1]).not.toBe(flat[5][1]);
  });
  it('refuses a range that is not a range, and thins stops a narrow range cannot hold', () => {
    expect(() => tintStops(5, 5)).toThrow(RangeError);
    expect(() => tintStops(Number.NaN, 5)).toThrow(RangeError);
    const narrow = tintStops(0, 0.05, { steps: 64 });
    expect(ascending(narrow)).toBe(true);
  });
  it('takes a list of colors too', () => {
    const s = tintStops(0, 10, { ramp: ['#000000', '#ffffff'], steps: 2 });
    expect(s.map((x) => x[1])).toEqual(['#000000', '#808080', '#ffffff']);
  });
});

describe('landSeaStops', () => {
  it('puts bathymetry under the sea level and land above, with the coast at 0', () => {
    const s = landSeaStops(-400, 1200);
    expect(ascending(s)).toBe(true);
    expect(s[0]).toEqual([-400, rampById('bathymetry').colors[0]]);
    expect(s.at(-1)).toEqual([1200, rampById('higher-lighter').colors.at(-1)]);
    const below = s.filter((x) => x[0] <= 0), above = s.filter((x) => x[0] > 0);
    expect(below.at(-1)![1]).toBe(rampById('bathymetry').colors.at(-1));
    expect(above[0][0]).toBeLessThan(0.1);
    expect(above[0][1]).toBe(rampById('higher-lighter').colors[0]);
  });
  it('gives only one side when the range lies on one side of the sea level', () => {
    expect(landSeaStops(10, 500)[0][1]).toBe(rampById('higher-lighter').colors[0]);
    expect(landSeaStops(-500, -10)[0][1]).toBe(rampById('bathymetry').colors[0]);
  });
  it('honors a sea level other than 0 (a lake)', () => {
    const s = landSeaStops(200, 900, { seaLevel: 450 });
    expect(s.some((x) => x[0] > 450 && x[0] < 450.1)).toBe(true);
  });
});

describe('the style JSON', () => {
  const stops = landSeaStops(-400, 1200);
  it('is a plain interpolate on elevation (survives a JSON round trip)', () => {
    const e = colorReliefExpression(stops);
    expect(e.slice(0, 3)).toEqual(['interpolate', ['linear'], ['elevation']]);
    expect((e.length - 3) % 2).toBe(0);
    expect(JSON.parse(JSON.stringify(e))).toEqual(e);
  });
  it('passes MapLibre\'s own style validation', () => {
    const layer = colorReliefLayer({ id: 'tint', source: 'dem', stops, opacity: 0.6, minzoom: 2, maxzoom: 16 });
    expect(styleErrors({ dem: DEM }, [layer])).toEqual([]);
    expect(layer.type).toBe('color-relief');
  });
  it('refuses stops that do not ascend or a color that is not one', () => {
    expect(() => colorReliefExpression([[0, '#000000'], [0, '#ffffff']])).toThrow(/ascend/);
    expect(() => colorReliefExpression([[0, '#000000'], [1, 'nope']])).toThrow(RangeError);
    expect(() => colorReliefExpression([[0, '#000000']])).toThrow(RangeError);
  });
  it('writes a raster-dem source spec that validates', () => {
    const spec = demSourceSpec({ tiles: 'https://example.invalid/{z}/{x}/{y}.png', encoding: 'mapbox', maxzoom: 12 });
    expect(spec).toMatchObject({ type: 'raster-dem', encoding: 'mapbox', tileSize: 256, maxzoom: 12 });
    expect(styleErrors({ dem: spec }, [])).toEqual([]);
  });
});

describe('heights', () => {
  it('reads the color at an elevation, clamped at the ends', () => {
    const s = tintStops(0, 100, { ramp: ['#000000', '#ffffff'], steps: 2 });
    expect(colorAtElevation(s, -50)).toBe('#000000');
    expect(colorAtElevation(s, 500)).toBe('#ffffff');
    expect(colorAtElevation(s, 50)).toBe('#808080');
  });
  it('clips the range to percentiles, null without samples, a flat range of 1 m', () => {
    const v = Array.from({ length: 101 }, (_, i) => i);
    v.push(Number.NaN, 10_000);
    expect(percentileRange(v, 2)!.max).toBeLessThan(110);
    expect(percentileRange([], 2)).toBeNull();
    expect(percentileRange([Number.NaN], 2)).toBeNull();
    expect(percentileRange([5, 5, 5])).toEqual({ min: 5, max: 6 });
  });
  it('takes a grid\'s range from relief, NaN ignored', () => {
    expect(rangeOf(new Float32Array([3, Number.NaN, 9]))).toEqual({ min: 3, max: 9 });
  });
});
