// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import {
  CHROMATIC, chromaticHillshadePaint, chromaticLights, coloredLights, hillshadeLayer, hillshadePaint, multiHillshadePaint, multiLight,
  strongerWhenClose, sunHillshadePaint,
} from '../src/index.js';
import { DEM, styleErrors } from './helpers.js';

const valid = (paint: object) => styleErrors({ dem: DEM }, [hillshadeLayer({ id: 'hs', source: 'dem', paint: paint as never })]);

describe('hillshade paint', () => {
  it('a plain hillshade validates and follows the exaggeration, clamped to 0..1', () => {
    const p = hillshadePaint({ exaggeration: 2, direction: 370 });
    expect(p!['hillshade-exaggeration']).toBe(1);
    expect(p!['hillshade-illumination-direction']).toBe(10);
    expect(valid(p!)).toEqual([]);
  });
  it('lights from the sun, a warm shadow at golden hour, a fixed light and a weaker shade at night', () => {
    const day = sunHillshadePaint({ azimuth: 200, altitude: 40 }), gold = sunHillshadePaint({ azimuth: 270, altitude: 3 }, { golden: 1 });
    expect(day!['hillshade-illumination-direction']).toBe(200);
    expect(gold!['hillshade-shadow-color']).not.toBe(day!['hillshade-shadow-color']);
    const night = sunHillshadePaint({ azimuth: 10, altitude: -20 }, { exaggeration: 0.4, night: 0.5 });
    expect(night!['hillshade-illumination-direction']).toBe(315);
    expect(night!['hillshade-exaggeration']).toBeCloseTo(0.2, 9);
    for (const p of [day, gold, night]) expect(valid(p!)).toEqual([]);
  });
  it('four lights round the sun, a color each, validating', () => {
    const l = multiLight(300, true);
    expect(l.direction).toEqual([255, 300, 345, 30]);
    expect(multiLight(300, false).direction[1]).toBe(315);
    const c = coloredLights(true);
    expect(c.highlight).toHaveLength(4); expect(c.shadow).toHaveLength(4);
    const p = multiHillshadePaint({ azimuth: 300, altitude: 30 });
    expect(p!['hillshade-method']).toBe('multidirectional');
    expect(valid(p!)).toEqual([]);
    expect(multiHillshadePaint({ azimuth: 300, altitude: 30 }, { colored: false })!['hillshade-highlight-color']).toBe('#ffffff');
  });
});

describe('chromatic hillshade', () => {
  it('three lights round the middle one, with the colors as highlights over black shadows (screen)', () => {
    const l = chromaticLights({ ...CHROMATIC, azimuth: 315, spread: 120 });
    expect(l.direction).toEqual([195, 315, 75]);
    expect(l.highlight).toEqual(['#ff5a4d', '#ffd24d', '#4d8dff']);
    expect(l.shadow).toEqual(['#000000', '#000000', '#000000']);
  });
  it('follows the sun with azimuth -1, and 315 when it is down or unknown', () => {
    expect(chromaticLights(CHROMATIC, { azimuth: 100, altitude: 20 }).direction[1]).toBe(100);
    expect(chromaticLights(CHROMATIC, { azimuth: 100, altitude: -5 }).direction[1]).toBe(315);
    expect(chromaticLights(CHROMATIC).direction[1]).toBe(315);
  });
  it('multiply swaps the roles: colored shadows under white lights', () => {
    const l = chromaticLights({ ...CHROMATIC, blend: 'multiply' });
    expect(l.highlight).toEqual(['#ffffff', '#ffffff', '#ffffff']);
    expect(l.shadow).toEqual(['#ff5a4d', '#ffd24d', '#4d8dff']);
  });
  it('keeps spread and altitude in range and refuses a color that is not one', () => {
    const l = chromaticLights({ ...CHROMATIC, spread: 999, altitude: 0 });
    expect(l.direction).toEqual([135, 315, 135]);
    expect(l.altitude).toEqual([5, 5, 5]);
    expect(() => chromaticLights({ ...CHROMATIC, colors: ['#ff0000', 'blue-ish', '#0000ff'] })).toThrow(RangeError);
  });
  it('validates as paint on a hillshade layer', () => { expect(valid(chromaticHillshadePaint(CHROMATIC, { azimuth: 250, altitude: 30 })!)).toEqual([]); });
  it('grows the exaggeration with zoom, at most to 1', () => {
    expect(strongerWhenClose(0.3)).toEqual(['interpolate', ['linear'], ['zoom'], 15, 0.3, 17, 0.6]);
    expect(strongerWhenClose(0.8)[6]).toBe(1);
  });
});
