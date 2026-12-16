// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// The demo: MapLibre's demo tiles and terrain (the Inn valley), with the tint, the shading, the contours, the legend
// and the aids as switches. Everything the package draws is style JSON it produced; this file only adds it to the map.
import 'maplibre-gl/dist/maplibre-gl.css';
import * as maplibregl from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import {
  CHROMATIC, TOPO_STEPS, chromaticHillshadePaint, colorReliefLayer, contourInk, contourLayers, contourSourceSpec, demSourceSpec, fixedThresholds,
  hillshadeLayer, hillshadePaint, intervalAt, landSeaStops, legendGradient, legendOf, multiHillshadePaint, opacityByZoom, riseFrame, riseLineOpacity,
  sunHillshadePaint, tintStops, thresholdsOf, type Stops, type Thresholds,
} from '../src/index.js';
import { createContourSource, type ContourSource } from '../src/contour-source.js';
import { GridCageLayer, ReliefRulerLayer, ZoneRingLayer } from '../src/three/index.js';

maplibregl.setWorkerUrl(workerUrl);

const CENTER: [number, number] = [11.39085, 47.27574];
const TILES = 'https://demotiles.maplibre.org/terrain-tiles/{z}/{x}/{y}.png';
// The demo terrain: Mapbox encoding, to zoom 12 (JAXA AW3D30), over the Inn valley.
const MIN = 500, MAX = 3000;

const map = new maplibregl.Map({ container: 'map', style: 'https://demotiles.maplibre.org/style.json', center: CENTER, zoom: 11.2, pitch: 55, bearing: -20, maxPitch: 80 });
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const val = (id: string) => ($(id) as HTMLInputElement).value;
const on = (id: string) => ($(id) as HTMLInputElement).checked;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

const ruler = new ReliefRulerLayer({ id: 'aid-ruler' }), cage = new GridCageLayer({ id: 'aid-cage', half: 1500, spacing: 500, height: 600 }), ring = new ZoneRingLayer('aid-ring');

function ringPoints(): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 72; i++) { const a = (i / 72) * 2 * Math.PI; pts.push([CENTER[0] + (1000 * Math.cos(a)) / (111320 * Math.cos((CENTER[1] * Math.PI) / 180)), CENTER[1] + (1000 * Math.sin(a)) / 110540]); }
  return pts;
}

let stops: Stops = tintStops(MIN, MAX);
const thresholdsFor = (k: string): Thresholds => (k === 'topo' ? thresholdsOf(TOPO_STEPS) : k === 'fixed' ? fixedThresholds(100) : thresholdsOf());
const contourSources = new Map<string, ContourSource>();
let contourKey = '';

function currentStops(): Stops {
  const ramp = val('tint-ramp');
  if (ramp === 'land-sea') return landSeaStops(-300, MAX, { steps: 16 });
  if (ramp === 'bathymetry') return tintStops(-MAX, 0, { ramp: 'bathymetry' });
  return tintStops(MIN, MAX, { ramp });
}

function sun() { return { azimuth: Number(val('azimuth')), altitude: 35 }; }

function renderLegend() {
  const lg = legendOf(stops, { title: 'Elevation above sea level' });
  $('legend-bar').style.background = legendGradient(stops);
  const rows = lg.entries.slice().reverse().map((e) => `<tr><th scope="row"><span class="swatch" style="background:${e.color}"></span></th><td>${e.label}</td><td>${e.color}</td></tr>`).join('');
  $('legend-table').innerHTML = `<caption>${lg.title} (meters)</caption><thead><tr><th scope="col">Color</th><th scope="col">Height</th><th scope="col">Value</th></tr></thead><tbody>${rows}<tr><th scope="row"><span class="swatch nodata"></span></th><td>${lg.noData.label}</td><td>shown apart</td></tr></tbody>`;
  $('legend-summary').textContent = lg.summary;
}

function setTint() {
  stops = currentStops();
  const layer = colorReliefLayer({ id: 'look-tint', source: 'look-dem', stops, opacity: Number(val('tint-opacity')), maxzoom: 16 });
  if (map.getLayer('look-tint')) { map.setPaintProperty('look-tint', 'color-relief-color', layer.paint!['color-relief-color']); map.setPaintProperty('look-tint', 'color-relief-opacity', layer.paint!['color-relief-opacity']); }
  else map.addLayer(layer);
  map.setLayoutProperty('look-tint', 'visibility', on('tint-on') ? 'visible' : 'none');
  renderLegend();
  setContourInk();
}

function setShade() {
  const mode = val('shade');
  const paint = mode === 'sun' ? sunHillshadePaint(sun(), { exaggeration: 0.5 }) : mode === 'chromatic' ? chromaticHillshadePaint({ ...CHROMATIC, strength: 0.7 }, sun())
    : mode === 'multi' ? multiHillshadePaint(sun(), { exaggeration: 0.5 }) : hillshadePaint({ exaggeration: 0 });
  if (map.getLayer('look-shade')) map.removeLayer('look-shade');
  const before = map.getLayer('look-contours-lines') ? 'look-contours-lines' : undefined;
  if (mode !== 'off') map.addLayer(hillshadeLayer({ id: 'look-shade', source: 'look-dem', paint: paint!, maxzoom: 16 }), before);
}

function setContours() {
  for (const id of ['look-contours-labels', 'look-contours-lines']) if (map.getLayer(id)) map.removeLayer(id);
  if (map.getSource('look-contours')) map.removeSource('look-contours');
  if (!on('contours-on')) { $('interval').textContent = ''; return; }
  const key = val('steps');
  contourKey = key;
  let src = contourSources.get(key);
  if (!src) {
    // The demo's DEM is Mapbox encoded and ends at zoom 12; the same URL the terrain uses, so the tiles are shared by the cache.
    src = createContourSource(maplibregl, { demTiles: TILES, encoding: 'mapbox', demMaxzoom: 12, steps: thresholdsFor(key), worker: false });
    contourSources.set(key, src);
  }
  map.addSource('look-contours', contourSourceSpec(src.tiles, 12));
  const layers = contourLayers({ id: 'look-contours', source: 'look-contours', labels: on('labels'), look: { color: '#5c4028', opacity: 0.6, labelsFrom: 11 }, labelColor: '#2b1d10', haloColor: '#ffffff', fonts: ['Noto Sans Regular'] });
  for (const l of layers) map.addLayer(l);
  setContourInk();
  setRise();
  reportInterval();
}

function setContourInk() {
  if (!map.getLayer('look-contours-lines')) return;
  const ink = on('ink') ? contourInk(stops, { dark: '#2b1d10', light: '#ffffff' }) : '#5c4028';
  map.setPaintProperty('look-contours-lines', 'line-color', ink);
}

function setRise() {
  if (!map.getLayer('look-contours-lines')) return;
  const k = Number(val('rise'));
  if (k >= 1) {
    map.setFilter('look-contours-lines', null);
    map.setPaintProperty('look-contours-lines', 'line-opacity', opacityByZoom({ opacity: 0.6 }));
    if (map.getLayer('look-contours-labels')) map.setFilter('look-contours-labels', ['>', ['get', 'level'], 0]);
    return;
  }
  const f = riseFrame(k, { from: MIN, to: MAX });
  map.setFilter('look-contours-lines', f.filter);
  map.setPaintProperty('look-contours-lines', 'line-opacity', riseLineOpacity(f, 0.6));
  if (map.getLayer('look-contours-labels')) map.setFilter('look-contours-labels', f.labelFilter);
}

function reportInterval() {
  if (!on('contours-on')) return;
  const iv = intervalAt(src().thresholds, Math.floor(map.getZoom()));
  $('interval').textContent = iv ? `At zoom ${Math.floor(map.getZoom())}: a line every ${iv[0]} m, index lines every ${iv[1]} m.` : `At zoom ${Math.floor(map.getZoom())}: no contour lines yet.`;
}
const src = () => contourSources.get(contourKey)!;

function setTerrain() {
  if (on('terrain-on')) map.setTerrain({ source: 'look-dem-terrain', exaggeration: Number(val('exag')) });
  else map.setTerrain(null);
}

function setAids() {
  for (const [id, layer, flag] of [['aid-ruler', ruler, on('ruler')], ['aid-cage', cage, on('cage')], ['aid-ring', ring, on('ring')]] as const) {
    if (flag && !map.getLayer(id)) map.addLayer(layer);
    else if (!flag && map.getLayer(id)) map.removeLayer(id);
  }
  if (on('ring')) ring.set(ringPoints(), { color: '#7dff5c', width: 8, alpha: 0.7 });
}

let ready = false;
map.on('load', () => {
  map.addSource('look-dem', demSourceSpec({ tiles: TILES, encoding: 'mapbox', maxzoom: 12, attribution: 'AW3D30 (JAXA)' }));
  map.addSource('look-dem-terrain', demSourceSpec({ tiles: TILES, encoding: 'mapbox', maxzoom: 12 }));
  setTint(); setContours(); setShade(); setTerrain(); setAids();
  ready = true;
  $('status').textContent = 'Ready. Switch the tint, the shading, the contours and the aids.';
});
map.on('zoomend', reportInterval);

const wire = (ids: string[], fn: () => void) => ids.forEach((id) => $(id).addEventListener('input', () => ready && fn()));
wire(['tint-on', 'tint-ramp', 'tint-opacity'], setTint);
wire(['shade', 'azimuth'], setShade);
wire(['contours-on', 'steps', 'labels'], setContours);
wire(['ink'], setContourInk);
wire(['rise'], setRise);
wire(['terrain-on', 'exag'], setTerrain);
wire(['ruler', 'cage', 'ring'], setAids);

// The reveal: a slider that anyone can move; the button plays it, and with "reduce motion" it jumps to the end.
let timer = 0;
$('play').addEventListener('click', () => {
  window.clearInterval(timer);
  const slider = $('rise') as HTMLInputElement;
  if (reduced) { slider.value = '1'; setRise(); return; }
  slider.value = '0'; setRise();
  timer = window.setInterval(() => {
    slider.value = String(Math.min(1, Number(slider.value) + 0.02)); setRise();
    if (Number(slider.value) >= 1) window.clearInterval(timer);
  }, 60);
});
