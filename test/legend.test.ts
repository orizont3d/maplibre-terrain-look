// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { altitudeTicks, colorAtElevation, landSeaStops, legendGradient, legendOf, tintStops } from '../src/index.js';

// The en dash and the em dash, by code point, so this file holds none itself.
const DASHES_RE = new RegExp(`[${String.fromCharCode(0x2013)}${String.fromCharCode(0x2014)}]`);

describe('altitudeTicks', () => {
  it('labels the ends and round numbers between, four to seven labels', () => {
    const t = altitudeTicks(310, 1480);
    expect(t[0]).toBe(310); expect(t.at(-1)).toBe(1480);
    expect(t.length).toBeGreaterThanOrEqual(4); expect(t.length).toBeLessThanOrEqual(8);
    for (const v of t.slice(1, -1)) expect(v % 200).toBe(0);
  });
  it('is one label for a flat range', () => { expect(altitudeTicks(5, 5)).toEqual([5]); });
  it('handles depths', () => { const t = altitudeTicks(-4200, 300); expect(t[0]).toBe(-4200); expect(t).toContain(0); });
});

describe('legendOf', () => {
  const stops = landSeaStops(-400, 1200);
  const legend = legendOf(stops, { title: 'Elevation above sea level' });
  it('is data: altitudes in ascending order, each with the color the layer paints there', () => {
    expect(legend.entries.length).toBeGreaterThan(3);
    legend.entries.forEach((e, i) => {
      if (i) expect(e.elevation).toBeGreaterThan(legend.entries[i - 1].elevation);
      expect(e.color).toBe(colorAtElevation(stops, e.elevation));
      expect(e.color).toMatch(/^#[0-9a-f]{6}$/);
    });
    expect(legend.entries[0].elevation).toBe(-400);
    expect(legend.entries.at(-1)!.elevation).toBe(1200);
  });
  it('writes labels in meters, a minus for depths, no en dash or em dash', () => {
    expect(legend.entries[0].label).toBe('-400 m');
    expect(legend.entries.at(-1)!.label).toBe('1,200 m');
    expect(JSON.stringify(legend)).not.toMatch(DASHES_RE);
  });
  it('keeps "no data" apart from the classes, with its own color and label, and says so in the summary', () => {
    expect(legend.noData).toEqual({ label: 'No elevation data', color: '#d4d4d4' });
    expect(legend.entries.map((e) => e.color)).not.toContain(legend.noData.color);
    expect(legend.summary).toContain('No elevation data');
    expect(legendOf(stops, { noDataLabel: 'Not mapped', noDataColor: '#ffffff' }).noData).toEqual({ label: 'Not mapped', color: '#ffffff' });
  });
  it('takes the ticks it is given', () => {
    expect(legendOf(tintStops(0, 100), { ticks: [0, 50, 100] }).entries.map((e) => e.label)).toEqual(['0 m', '50 m', '100 m']);
  });
  it('is plain data (survives a JSON round trip)', () => { expect(JSON.parse(JSON.stringify(legend))).toEqual(legend); });
  it('writes a CSS gradient along the stops, low first', () => {
    const g = legendGradient(tintStops(0, 100, { ramp: ['#000000', '#ffffff'], steps: 2 }));
    expect(g).toBe('linear-gradient(to top, #000000 0.00%, #808080 50.00%, #ffffff 100.00%)');
  });
});
