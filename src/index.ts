// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
export { rgbOf, toHex, luminance, contrastRatio, oklab, lightness, distance, simulate, colorAt, CVD_KINDS, type Rgb, type Cvd } from './color.js';
export { RAMPS, rampById, colorsOf, UnknownRampError, type Ramp } from './ramps.js';
export { rampReport, type RampReport } from './report.js';
export {
  tintStops, landSeaStops, colorReliefExpression, colorReliefLayer, colorAtElevation, percentileRange, rangeOf, demSourceSpec,
  type Stops, type TintOptions, type LandSeaOptions, type TintLayerOptions, type DemSourceOptions,
} from './hypso.js';
export { legendOf, legendGradient, altitudeTicks, type Legend, type LegendEntry, type LegendOptions } from './legend.js';
export {
  hillshadePaint, sunHillshadePaint, multiLight, coloredLights, multiHillshadePaint, chromaticLights, chromaticHillshadePaint,
  strongerWhenClose, hillshadeLayer, CHROMATIC, type Sun, type ChromaticLook, type HillshadePaint,
} from './hillshade.js';
export {
  ContourStepsError, defaultThresholds, thresholdsOf, fixedThresholds, intervalAt, TOPO_STEPS, CONTOUR_LOOK, indexOnlyBelowOf, labelsFromOf,
  opacityByZoom, widthByZoom, contourInk, contourLayers, contourLineLayer, contourLabelLayer, contourSourceSpec, type Thresholds, type ContourLook, type ContourLayersOptions,
} from './contours.js';
export { riseThreshold, riseFrame, riseLineOpacity, type RiseOptions, type RiseFrame } from './rise.js';
export { radialEdge, radialFade } from './disc.js';
export { rulerSegments, rulerTicks, gridCageLook, gridCageSegments, ribbon, GRID_CAGE, type GridCageLook } from './aids.js';
