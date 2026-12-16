# @orizont3d/maplibre-terrain-look

The cartographic look of terrain on a MapLibre map: hypsometric tints and bathymetry, chromatic hillshade, contour lines with labels and zoom-dependent intervals, a legend as data, and visual aids (altitude ruler, reference grid, zone ring), all produced as plain style JSON.

**Live demo:** https://orizont3d.github.io/maplibre-terrain-look/

Works with MapLibre GL JS. Not affiliated with or endorsed by the MapLibre project.

Extracted from the Orizont engine (https://github.com/orizont3d/orizont). Part of the Orizont family, the open engine behind MapTheClouds Map Stories, by MapTheClouds.

## Install

```sh
npm install @orizont3d/maplibre-terrain-look maplibre-gl
```

Node 20 or newer, or any bundler. ESM only. `three` is needed only for the `./three` entry (the aids). The analysis it relies on (`contourInterval`, `heightRange`, `parseHex`) comes from `@orizont3d/relief`; the contour tiles come from `maplibre-contour` (BSD-3-Clause).

## Example

```ts
import * as maplibregl from 'maplibre-gl';
import { demSourceSpec, tintStops, colorReliefLayer, hillshadeLayer, multiHillshadePaint, contourLayers, contourSourceSpec, legendOf } from '@orizont3d/maplibre-terrain-look';
import { createContourSource } from '@orizont3d/maplibre-terrain-look/contours';

const dem = 'https://example.com/terrain/{z}/{x}/{y}.png';           // your Terrarium DEM tiles
map.addSource('dem', demSourceSpec({ tiles: dem, maxzoom: 12 }));
const stops = tintStops(400, 2500, { ramp: 'higher-lighter' });       // elevation stops, low to high
map.addLayer(colorReliefLayer({ id: 'tint', source: 'dem', stops, opacity: 0.55 }));
map.addLayer(hillshadeLayer({ id: 'shade', source: 'dem', paint: multiHillshadePaint({ azimuth: 315, altitude: 35 }) }));
const contours = createContourSource(maplibregl, { demTiles: dem, demMaxzoom: 12 }); // intervals follow the zoom
map.addSource('contours', contourSourceSpec(contours.tiles, 12));
contourLayers({ id: 'ct', source: 'contours', look: { opacity: 0.6, labelsFrom: 11 } }).forEach((l) => map.addLayer(l));
const legend = legendOf(stops);                                        // { entries: [{ elevation, color, label }], noData, summary }
```

## API

All of it returns data or style JSON; nothing touches a map except `createContourSource` (it registers a protocol) and the `./three` layers.

| Entry | What |
| --- | --- |
| `RAMPS`, `rampById`, `colorsOf` | Named ramps: `higher-lighter`, `humid` (land, lighter with height), `bathymetry` (lighter toward the surface). An unknown id throws and names the known ones. |
| `tintStops(min, max, { ramp, gamma, steps })` | Elevation stops, strictly ascending. `ramp` is an id or a list of hex colors. |
| `landSeaStops(min, max, { seaLevel })` | Bathymetry under the sea level, land above it, an abrupt coast. A range on one side gives that side only. |
| `colorReliefExpression`, `colorReliefLayer`, `demSourceSpec` | The `color-relief` expression and layer, and the `raster-dem` source spec. |
| `legendOf(stops)`, `legendGradient`, `altitudeTicks` | The legend as data: `entries` (`elevation`, `color`, `label`), `noData` apart, a text `summary`; a CSS gradient for a bar. |
| `rampReport(ramp, ink?)` | Checks: lightness order, smallest step between neighbors (also with protanopia, deuteranopia, tritanopia), worst contrast of a line color. |
| `hillshadePaint`, `sunHillshadePaint`, `multiHillshadePaint`, `chromaticHillshadePaint`, `hillshadeLayer` | One light, the sun, four colored lights, or three colored lights; paint JSON and layer. |
| `defaultThresholds`, `TOPO_STEPS`, `thresholdsOf`, `fixedThresholds`, `intervalAt` | Contour intervals by zoom (200, 100, 50, 20, 10 m by default; index lines every fifth). `intervalAt` answers `null` where no lines are drawn. Broken steps throw `ContourStepsError`. |
| `contourLayers`, `contourLineLayer`, `contourLabelLayer`, `contourInk`, `opacityByZoom` | Index lines thicker, intermediate lines fainter, heights on the index lines (12 px at least); an ink that follows the tint and keeps 3:1 with it. |
| `riseFrame`, `riseLineOpacity` | A reveal as style JSON: a height threshold climbs, optionally a disc grows outward. You own the clock. |
| `createContourSource` (`/contours`) | `maplibre-contour` set up with your steps; gives the tile URL. |
| `radialTile`, `registerRadialProtocol` (`/radial`) | Contour tiles cut into short pieces carrying their distance `r` to a center, for the disc reveal. |
| `ReliefRulerLayer`, `GridCageLayer`, `ZoneRingLayer` (`/three`) | Three.js custom layers: an altitude ruler at the center, a reference grid, a ground ribbon around a zone. Pure geometry (`rulerSegments`, `gridCageSegments`, `ribbon`) is in the main entry. |

## Missing values: null over wrong

A ground that is not known is `null`, not 0: the aid layers draw nothing until the terrain under them has loaded, and `intervalAt` answers `null` below the first zoom row. A ramp with a bad color, stops that do not ascend, or an unknown ramp id throws; nothing falls back to a default silently. "No data" in a legend is an entry of its own, never one of the classes.

## Accessibility

The package draws no UI, but it gives what an accessible UI needs: the legend as data (draw it as a table, not only as color), a `summary` sentence for a text alternative, `noData` kept apart, and ramps checked for lightness order and for color vision deficiencies (`rampReport`). Line inks are checked against the tint (`contourInk`, 3:1) and label colors against their halo (4.5:1 with the defaults). Reveals take a progress value, so a reduced-motion setting is "use 1". See `BROWSER_TESTING.md`.

Errors: a wrong argument throws at once, a `TypeError` for the wrong kind (a missing id, not a number, not a place) and a `RangeError` for a value not allowed (out of range, an unknown name). Every message starts with `maplibre-terrain-look:`. `UnknownRampError` and `ContourStepsError` extend `RangeError` and carry their class `name`.

## Limits

- Needs MapLibre GL JS 5.6 or newer (up to 6.x) for the `color-relief` tint; the hillshade, contours and aids do not need it.
- Contour tiles are computed in the browser from your DEM tiles, so they are as detailed as the DEM's highest zoom.
- A ramp is not a reading of height in meters by itself: pair it with the legend.
- The aids are Mercator-only: they are not drawn while the map blends to the globe.
- Color vision simulation is an estimate (Machado et al. 2009), not a medical test.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the setup, the checks a change must pass and the sign-off. Please follow the [code of conduct](CODE_OF_CONDUCT.md), and report security issues privately as in [SECURITY.md](SECURITY.md).

## License

MIT, Copyright (c) 2026 Alexa Cristina (MapTheClouds). Third-party notes are in `THIRD_PARTY.md`.
