// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { RAMPS, UnknownRampError, colorsOf, rampById, rampReport, contrastRatio, lightness, simulate } from '../src/index.js';

describe('ramps', () => {
  for (const r of RAMPS) {
    describe(r.id, () => {
      const rep = rampReport(r.colors);
      it('is monotone in lightness, low to high (land: lighter with height; bathymetry: lighter toward the surface)', () => {
        expect(rep.lightnessMonotone).toBe(true);
        const ls = r.colors.map(lightness);
        for (let i = 1; i < ls.length; i++) expect(ls[i]).toBeGreaterThan(ls[i - 1]);
      });
      it('keeps neighboring colors apart, also with a color vision deficiency', () => {
        expect(rep.minStep).toBeGreaterThan(7);
        for (const v of Object.values(rep.minStepCvd)) expect(v).toBeGreaterThan(5.5);
      });
      it('holds hex colors only', () => { for (const c of r.colors) expect(c).toMatch(/^#[0-9a-f]{6}$/); });
    });
  }

  it('looks a ramp up by id and fails loudly for an unknown one', () => {
    expect(rampById('bathymetry').kind).toBe('bathymetry');
    expect(() => rampById('rainbow')).toThrow(UnknownRampError);
    expect(() => rampById('rainbow')).toThrow(/known: higher-lighter/);
  });

  it('accepts a list of hex colors and rejects a short or a broken one', () => {
    expect(colorsOf(['#000000', '#ffffff'])).toHaveLength(2);
    expect(() => colorsOf(['#000000'])).toThrow(RangeError);
    expect(() => colorsOf(['#000000', 'red'])).toThrow(RangeError);
  });

  it('measures contrast and simulates a deficiency', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#777777', '#777777')).toBeCloseTo(1, 5);
    // red and green fall together for a red-green deficiency
    expect(simulate('#ff0000', 'protanopia')).not.toBe('#ff0000');
    expect(simulate('#808080', 'deuteranopia')).toBe('#808080');
  });

  it('reports the worst contrast of a line color against a ramp', () => {
    const rep = rampReport('higher-lighter', '#2b1d10');
    expect(rep.worstInkContrast).toBeGreaterThan(3);
    expect(rampReport('higher-lighter').worstInkContrast).toBeNull();
  });
});
