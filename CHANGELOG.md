# Changelog

All notable changes to this project are documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-12-25

First public release.

### Added

- Hypsometric tints: named land ramps and a bathymetry ramp, elevation stops, land and sea with the coast at the sea level, `color-relief` expression and layer.
- Legend as data (altitudes, colors, labels, "no data" apart, text summary) and a CSS gradient.
- Ramp checks: lightness order, steps between neighbors also under three color vision deficiencies, contrast of a line color.
- Hillshade paint: one light, the sun, four colored lights, three chromatic lights.
- Contour lines: intervals by zoom, topographic steps, index and intermediate lines, labels on the index lines, ink that follows the tint, opacity by zoom, `maplibre-contour` source setup.
- Reveal as style JSON (height threshold, optional radial disc) and the radial tile cutter.
- Visual aids: altitude ruler, reference grid and zone ring, as geometry and as Three.js custom layers.

[0.1.0]: https://github.com/orizont3d/maplibre-terrain-look/releases/tag/v0.1.0
