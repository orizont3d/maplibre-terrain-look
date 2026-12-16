// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
import { validateStyleMin, type LayerSpecification, type SourceSpecification, type StyleSpecification } from '@maplibre/maplibre-gl-style-spec';

/** The errors MapLibre's own style validator finds in a style holding these sources and layers (none = valid). */
export function styleErrors(sources: Record<string, SourceSpecification>, layers: LayerSpecification[]): string[] {
  const style: StyleSpecification = { version: 8, glyphs: 'https://example.invalid/{fontstack}/{range}.pbf', sources, layers };
  return validateStyleMin(style).map((e) => e.message);
}

export const DEM: SourceSpecification = { type: 'raster-dem', tiles: ['https://example.invalid/{z}/{x}/{y}.png'], tileSize: 256, encoding: 'terrarium' };
export const VECTOR: SourceSpecification = { type: 'vector', tiles: ['https://example.invalid/{z}/{x}/{y}.pbf'] };
