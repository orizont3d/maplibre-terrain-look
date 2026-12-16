// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// Errors look the same in every tool: a TypeError for the wrong kind, a RangeError for a value not allowed, the package first.
import { describe, expect, it } from 'vitest';
import { ContourStepsError, fixedThresholds, rampById, UnknownRampError } from '../src/index.js';

describe('errors', () => {
  it('its own errors extend RangeError, carry their class name, and name the package', () => {
    const unknown = (() => { try { rampById('nope'); } catch (e) { return e; } })();
    expect(unknown).toBeInstanceOf(UnknownRampError);
    expect(unknown).toBeInstanceOf(RangeError);
    expect((unknown as Error).name).toBe('UnknownRampError');
    expect((unknown as Error).message).toMatch(/^maplibre-terrain-look: /);
    const steps = (() => { try { fixedThresholds(0); } catch (e) { return e; } })();
    expect(steps).toBeInstanceOf(ContourStepsError);
    expect(steps).toBeInstanceOf(RangeError);
    expect((steps as Error).name).toBe('ContourStepsError');
    expect((steps as Error).message).toMatch(/^maplibre-terrain-look: /);
  });
});
