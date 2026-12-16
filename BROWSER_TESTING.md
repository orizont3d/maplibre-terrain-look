# Browser testing

What to check by hand in the demo (`npm run demo`, then open the address it prints). Each release or change adds a section.

## One copy of three in the demo

1. DevTools console: no "Multiple instances of Three.js being imported" warning; the ruler, the grid cage and the zone ring draw as before.

## US English names

1. Every public name is now in US English (`center`, `meters`, `color`, ...). The demo opens exactly as before: same place, same view, same colors and controls; the DevTools console shows no errors.
2. The hypsometric legend's text summary reads "labeled steps".

## 0.1.0: first release

1. The map opens over the Inn valley, tilted, with the tint, the colored hillshade and the contour lines. The status line says it is ready.
2. Tint: switch it off and on; change the ramp (higher is lighter, humid, bathymetry, land and sea). The legend (bar and table) changes with it, and the table always shows the same colors as the map for the same heights. The "No elevation data" row is separate from the heights.
3. Tint opacity: the slider changes the strength at once; the lines and labels stay readable at 0.1 and at 1.
4. Shading: off, one light, four colored lights, chromatic. The sun azimuth slider turns the light; shadows are colored, not black, with the colored modes.
5. Contours: the lines show with index lines thicker than the others; heights are written on the index lines along the line, not on top of each other. Zoom in and out: the interval line under "Contour lines" follows ("a line every 50 m, index lines every 250 m"), and it changes between zoom 12 and 14. Below the first row of the steps it says there are no lines yet.
6. Intervals: "Topographic steps" and "Fixed 100 m" redraw the lines with their own spacing and update the interval line.
7. Ink: with "Ink that follows the tint", lines turn white on dark tints and dark brown on light ones (try bathymetry); switched off, they are one brown. Check the line stays visible on every tint color.
8. Reveal: drag the slider; lines appear from the lowest height up, the newest one fading in; at 1 all lines are back. "Play the reveal" runs it. With the system setting "reduce motion" on, it jumps to the end and does not animate.
9. 3D terrain: toggle and change the exaggeration; the tint and the lines follow the relief. The aids need terrain.
10. Aids: the altitude ruler stands at the map's center on the ground, grows with the exaggeration, and moves when you pan. The grid stands over the ground at the center. The zone ring lies on the ground (hidden behind hills, not floating). None of them appears at sea level under the relief while the tiles load.
11. Keyboard only: Tab goes through every switch, select and slider in order; Space toggles a checkbox; arrow keys move a slider and a select; the focus ring is always visible; the legend table is reachable by a screen reader (caption, column headers, a row per height) and the summary is read.
12. Contrast: the panel text, the legend text and the focus ring are readable (4.5:1 for text, 3:1 for the ring and the swatch outlines). Zoom the page to 200 percent: the panel scrolls and nothing is cut off.
13. Globe: not applicable to the tint and the lines; the aids are not drawn during a blend to the globe (known limit).
14. DevTools console: no errors or warnings from the package; the network panel shows only demotiles.maplibre.org requests (no OpenStreetMap services).
