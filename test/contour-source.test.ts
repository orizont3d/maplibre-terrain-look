// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { createContourSource } from '../src/contour-source.js';
import { defaultThresholds } from '../src/index.js';

describe('createContourSource', () => {
  it('registers the protocol on the map library and gives a tile URL with the thresholds and keys encoded', () => {
    const ids: string[] = [];
    const s = createContourSource({ addProtocol: (id) => { ids.push(id); } }, { demTiles: 'https://example.invalid/{z}/{x}/{y}.png', encoding: 'mapbox', demMaxzoom: 12, worker: false });
    expect(ids.length).toBeGreaterThan(0);
    expect(s.tiles).toMatch(/\{z\}\/\{x\}\/\{y\}/);
    expect(s.tiles).toContain('contourLayer=contours');
    expect(s.tiles).toContain('elevationKey=ele');
    expect(s.tiles).toContain('levelKey=level');
    expect(s.thresholds).toEqual(defaultThresholds());
  });
  it('takes steps as rows, or thresholds ready made, and fails loudly on a broken row', () => {
    const map = { addProtocol: () => {} };
    const base = { demTiles: 'https://example.invalid/{z}/{x}/{y}.png', demMaxzoom: 12, worker: false };
    expect(createContourSource(map, { ...base, steps: [[10, 20, 100]] }).thresholds).toEqual({ 10: [20, 100] });
    expect(createContourSource(map, { ...base, steps: { 0: [25, 125] } }).thresholds).toEqual({ 0: [25, 125] });
    expect(() => createContourSource(map, { ...base, steps: [[10, 20, 30]] })).toThrow(/multiple/);
  });
});
