// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// Color math for ramps: OKLab lightness and distance, WCAG contrast, and a color vision deficiency simulation, so a
// ramp can be checked instead of trusted. Pure; colors are '#rrggbb' strings.
import { parseHex } from '@orizont3d/relief';

/** A color as [red, green, blue] channels, each 0..255. */
export type Rgb = [number, number, number];
/** A color vision deficiency that `simulate` can show. */
export type Cvd = 'protanopia' | 'deuteranopia' | 'tritanopia';

const lin = (v: number) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const gam = (c: number) => { const v = c <= 0.0031308 ? c * 12.92 : 1.055 * Math.max(0, c) ** (1 / 2.4) - 0.055; return Math.round(Math.min(1, Math.max(0, v)) * 255); };

/** '#rgb' / '#rrggbb' to channels; throws a RangeError for anything else (a bad color in a ramp is an error, not a gray). */
export function rgbOf(hex: string): Rgb {
  const c = parseHex(hex);
  if (!c) throw new RangeError(`maplibre-terrain-look: not a hex color: ${JSON.stringify(hex)}`);
  return c;
}

/** Channels (0..255, rounded and clamped) to '#rrggbb'. */
export const toHex = (c: ArrayLike<number>): string => `#${[0, 1, 2].map((i) => Math.min(255, Math.max(0, Math.round(c[i]))).toString(16).padStart(2, '0')).join('')}`;

/** WCAG 2 relative luminance, 0..1. */
export function luminance(hex: string): number {
  const [r, g, b] = rgbOf(hex);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** WCAG 2 contrast ratio, 1..21. */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** OKLab [L, a, b] (Ottosson 2020); L is 0..1. */
export function oklab(hex: string): [number, number, number] {
  const [r, g, b] = rgbOf(hex).map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

/** Perceptual lightness, 0 (black) to 1 (white). */
export const lightness = (hex: string): number => oklab(hex)[0];

/** The distance between two colors in OKLab, times 100 (about 1 is a just-noticeable difference). */
export function distance(a: string, b: string): number {
  const x = oklab(a), y = oklab(b);
  return 100 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
}

// Machado, Oliveira and Fernandes (2009), severity 1.0, applied to linear RGB.
const CVD: Record<Cvd, number[][]> = {
  protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritanopia: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
};
/** Every deficiency `simulate` knows: protanopia, deuteranopia, tritanopia. */
export const CVD_KINDS = Object.keys(CVD) as Cvd[];

/** The color as a person with the given deficiency sees it (an estimate), as '#rrggbb'. */
export function simulate(hex: string, kind: Cvd): string {
  const c = rgbOf(hex).map(lin), m = CVD[kind];
  return toHex(m.map((row) => gam(row[0] * c[0] + row[1] * c[1] + row[2] * c[2])));
}

/** The color at t in 0..1 (clamped) along a list of colors, interpolated in sRGB as MapLibre interpolates a color ramp.
 *  Throws a RangeError for an empty list or a color that is not hex. */
export function colorAt(colors: readonly string[], t: number): string {
  if (!colors.length) throw new RangeError('maplibre-terrain-look: a ramp needs at least one color');
  if (colors.length === 1) return toHex(rgbOf(colors[0]));
  const x = Math.min(1, Math.max(0, t)) * (colors.length - 1);
  const i = Math.min(colors.length - 2, Math.floor(x)), f = x - i;
  const a = rgbOf(colors[i]), b = rgbOf(colors[i + 1]);
  return toHex(a.map((v, k) => v + (b[k] - v) * f));
}
