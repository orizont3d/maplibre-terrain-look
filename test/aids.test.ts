// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { GRID_CAGE, gridCageLook, gridCageSegments, ribbon, rulerSegments, rulerTicks } from '../src/index.js';

describe('the altitude ruler', () => {
  it('stands `real` meters tall at the exaggeration, with a tick every `step`, longer at the ends', () => {
    const s = rulerSegments(2, 50);
    expect(s.slice(0, 6)).toEqual([0, 0, 50, 0, 0, 1050]); // 500 m x 2 above 50
    expect(s.length).toBe(6 + 6 * 6); // the pole and 6 ticks (0..500 by 100)
    expect(s.slice(6, 12)).toEqual([-60, 0, 50, 60, 0, 50]);
    expect(s.slice(12, 18)).toEqual([-30, 0, 250, 30, 0, 250]);
  });
  it('lists the real heights of its ticks', () => { expect(rulerTicks(500, 100)).toEqual([0, 100, 200, 300, 400, 500]); });
  it('refuses a ruler with no height or no step', () => {
    expect(() => rulerSegments(1, 0, 0)).toThrow(RangeError);
    expect(() => rulerSegments(1, 0, 500, 0)).toThrow(RangeError);
  });
});

describe('the grid cage', () => {
  it('keeps its look in sane ranges: at most 40 cells a side, half at least 50 m, opacity 0..1', () => {
    const l = gridCageLook({ half: 10, spacing: 1, opacity: 4 });
    expect(l.half).toBe(50);
    expect(l.spacing).toBeGreaterThanOrEqual((50 * 2) / 40);
    expect(l.opacity).toBe(1);
    expect(gridCageLook()).toEqual(GRID_CAGE);
  });
  it('draws the grid at height over the ground, and corner posts down to it', () => {
    const s = gridCageSegments({ half: 100, spacing: 50, height: 200 }, 30);
    expect(s.length % 6).toBe(0);
    // the grid: 5 lines each way, all at z = 230
    for (let i = 0; i < 5 * 4 * 3; i += 3) expect(s[i + 2]).toBe(230);
    // a post goes from the ground (30) up to the grid (230)
    const post = s.slice(5 * 4 * 3, 5 * 4 * 3 + 6);
    expect(post).toEqual([-100, -100, 30, -100, -100, 230]);
  });
});

describe('the ribbon', () => {
  it('makes two triangles a segment, `w` wide, at the heights given', () => {
    const r = ribbon([[0, 0], [10, 0], [10, 10]], [1, 2, 3], 2);
    expect(r.length).toBe(2 * 6 * 3);
    expect(Array.from(r.slice(0, 3))).toEqual([0, -1, 1]); // first vertex: 1 m to one side of the start (w / 2)
    expect(Array.from(r.slice(3, 6))).toEqual([0, 1, 1]);
    expect(Math.max(...Array.from(r).filter((_, i) => i % 3 === 2))).toBe(3);
  });
  it('is empty for one point, and refuses heights that do not match the points', () => {
    expect(ribbon([[0, 0]], [0], 2).length).toBe(0);
    expect(() => ribbon([[0, 0], [1, 1]], [0], 2)).toThrow(RangeError);
  });
});
