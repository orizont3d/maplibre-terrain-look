# Third-party references

## Dependencies (not copied into this package)

| Package | License | Use |
| --- | --- | --- |
| maplibre-contour | BSD-3-Clause | Computes contour lines from DEM tiles in the browser (`createContourSource`). The approach (a protocol on MapLibre, tiles with `ele` and `level`) is theirs. |
| pbf, @mapbox/vector-tile | BSD-3-Clause | Reading and writing vector tiles in `radial.ts`. |
| @orizont3d/relief, @orizont3d/maplibre-three-models | MIT | Terrain analysis helpers, and the frames, camera and shared renderer of the Three.js aids. |

## Methods and principles

No third-party source code is included. The code is original and MIT licensed; these are the published ideas it follows.

| What | Reference |
| --- | --- |
| "The higher, the lighter" land ramp | Imhof, E. (1982), Cartographic Relief Presentation, ch. 13. The color values are original, set with even lightness steps in OKLCH. |
| Humid-lowlands ramp | Patterson, T. and Jenny, B. (2011), The Development and Rationale of Cross-blended Hypsometric Tints, Cartographic Perspectives 69. Principle only; the values are original. |
| Sequential bathymetry ramp | The sequential light-to-dark principle of Brewer's ColorBrewer schemes; no values copied. |
| OKLab | Ottosson, B. (2020), A perceptual color space for image processing. |
| Color vision deficiency simulation | Machado, G. M., Oliveira, M. M. and Fernandes, L. A. F. (2009), A Physiologically-based Model for Simulation of Color Vision Deficiency, IEEE TVCG 15(6). The published matrices at severity 1.0. |
| Contrast ratio | WCAG 2.2, relative luminance and contrast ratio definitions. |
| Index and intermediate contours, intervals by scale | Common topographic practice (every fifth line an index line; 200 to 10 m by zoom). |
| Multidirectional hillshade | MapLibre's own `hillshade-method: multidirectional`; this package only sets its lights and colors. |

## Data in the demo

The demo loads MapLibre's public demo tiles (style and elevation tiles derived from AW3D30, JAXA). They are fetched at run time, never bundled in the package.
