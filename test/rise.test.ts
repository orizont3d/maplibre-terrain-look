// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { riseFrame, riseLineOpacity, riseThreshold } from '../src/index.js';
import { VECTOR, styleErrors } from './helpers.js';

describe('the rising reveal', () => {
  it('climbs from `from` to `to`, eased out, clamped to 0..1', () => {
    expect(riseThreshold(0, 100, 500)).toBe(100);
    expect(riseThreshold(1, 100, 500)).toBe(500);
    expect(riseThreshold(-3, 100, 500)).toBe(100);
    expect(riseThreshold(9, 100, 500)).toBe(500);
    expect(riseThreshold(0.5, 100, 500)).toBeGreaterThan(300);
  });
  it('gives a filter on `ele` and an opacity that fades the newest line in', () => {
    const f = riseFrame(0.5, { from: 100, to: 500, fade: 20 });
    const thr = riseThreshold(0.5, 100, 520);
    expect(f.filter).toEqual(['<=', ['get', 'ele'], thr]);
    expect(f.opacity).toEqual(['interpolate', ['linear'], ['get', 'ele'], thr - 20, 1, thr, 0]);
    expect(f.labelFilter).toEqual(['all', ['>', ['get', 'level'], 0], ['<=', ['get', 'ele'], thr - 20]]);
  });
  it('shows everything at the end and nothing at the start', () => {
    const end = riseFrame(1, { from: 100, to: 500, fade: 20 }), start = riseFrame(0, { from: 100, to: 500, fade: 20 });
    expect((end.filter as unknown[])[2]).toBe(520);
    expect((start.filter as unknown[])[2]).toBe(100);
  });
  it('masks by distance too with a radius, the disc growing with the same progress', () => {
    const f = riseFrame(1, { from: 0, to: 300, radius: 10000 });
    expect((f.filter as unknown[])[0]).toBe('all');
    expect(JSON.stringify(f.filter)).toContain('"r"');
    expect(JSON.stringify(f.opacity)).toContain('"r"');
    // at the end the disc has passed the radius by a whole fade (2000 m): the farthest line is drawn
    expect(JSON.stringify(f.filter)).toContain('12000');
  });
  it('refuses a rise that does not rise', () => { expect(() => riseFrame(0.5, { from: 500, to: 500 })).toThrow(RangeError); });
  it('passes MapLibre\'s validation as a layer filter and opacity', () => {
    const f = riseFrame(0.4, { from: 0, to: 400, radius: 5000 });
    const layer = { id: 'l', type: 'line' as const, source: 'c', 'source-layer': 'contours', filter: f.filter, paint: { 'line-opacity': f.opacity } };
    expect(styleErrors({ c: VECTOR }, [layer])).toEqual([]);
  });

  it('writes a line opacity for the reveal that validates (no zoom inside a product)', () => {
    for (const radius of [0, 4000]) {
      const f = riseFrame(0.6, { from: 0, to: 400, radius });
      const layer = { id: 'l', type: 'line' as const, source: 'c', 'source-layer': 'contours', filter: f.filter, paint: { 'line-opacity': riseLineOpacity(f, 0.5) } };
      expect(styleErrors({ c: VECTOR }, [layer])).toEqual([]);
    }
  });
});
