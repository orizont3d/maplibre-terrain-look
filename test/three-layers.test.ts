// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// The 3D aid layers without WebGL: a fake map and a stand in renderer. Each one draws only on known ground, waits for
// the next idle otherwise (null over a drawing at sea level), and gives back its listeners when removed.
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@orizont3d/maplibre-three-models', async (orig) => ({
  ...(await orig<typeof import('@orizont3d/maplibre-three-models')>()),
  mapRenderer: () => ({}),
  releaseMapRenderer: () => {},
}));
const { GridCageLayer, ReliefRulerLayer, ZoneRingLayer } = await import('../src/three/index.js');
const { contourLineLayer } = await import('../src/index.js');

function fakeMap(ground: number | null, exaggeration = 2) {
  const on = new Map<string, Set<() => void>>(), once: (() => void)[] = [];
  let repaints = 0;
  return {
    getCenter: () => ({ lng: 23.6, lat: 46.77 }),
    getTerrain: () => ({ source: 'dem', exaggeration }),
    // a DEM that has not loaded reports its state, so a 0 is not taken for the ground
    queryTerrainElevation: () => (ground ?? 0),
    terrain: { getElevationAndDEMStateForLngLat: () => ({ elevation: ground ?? 0, demState: ground === null ? 'loading' : 'loaded' }) },
    transform: { zoom: 12 }, getZoom: () => 12,
    on: (t: string, f: () => void) => { if (!on.has(t)) on.set(t, new Set()); on.get(t)!.add(f); },
    off: (t: string, f: () => void) => { on.get(t)?.delete(f); },
    once: (_t: string, f: () => void) => { once.push(f); },
    triggerRepaint: () => { repaints++; },
    listeners: () => [...on.values()].reduce((a, s) => a + s.size, 0),
    idle: () => { for (const f of once.splice(0)) f(); },
    get repaints() { return repaints; },
    set ground(g: number | null) { ground = g; },
  };
}
const gl = {} as WebGL2RenderingContext;
const sceneOf = (layer: object) => (layer as unknown as { scene: THREE.Scene }).scene;
const zs = (o: THREE.Object3D) => [...((o as THREE.LineSegments).geometry.getAttribute('position').array as Float32Array)].filter((_, i) => i % 3 === 2);

describe('ReliefRulerLayer', () => {
  it('stands on the ground at the center, its height times the exaggeration; removed, it leaves no listener', () => {
    const map = fakeMap(400, 2), ruler = new ReliefRulerLayer({ real: 500, step: 100 });
    ruler.onAdd(map as never, gl);
    const [line] = sceneOf(ruler).children;
    expect(Math.min(...zs(line!))).toBeCloseTo(400, 3);
    expect(Math.max(...zs(line!))).toBeCloseTo(400 + 500 * 2, 3);
    expect(map.listeners()).toBe(2);
    ruler.onRemove();
    expect(sceneOf(ruler).children).toHaveLength(0);
    expect(map.listeners()).toBe(0);
  });
  it('the ground not known yet: nothing drawn, and the next idle draws it', () => {
    const map = fakeMap(null), ruler = new ReliefRulerLayer();
    ruler.onAdd(map as never, gl);
    expect(sceneOf(ruler).children).toHaveLength(0);
    map.ground = 120; map.idle();
    expect(sceneOf(ruler).children).toHaveLength(1);
    expect(Math.min(...zs(sceneOf(ruler).children[0]!))).toBeCloseTo(120, 3);
  });
});

describe('GridCageLayer', () => {
  it('a cage on the ground at the center; setLook changes its color and draws it again, once', () => {
    const map = fakeMap(250), cage = new GridCageLayer({ height: 300, color: '#ff0000' });
    cage.onAdd(map as never, gl);
    const [lines] = sceneOf(cage).children;
    expect(Math.min(...zs(lines!))).toBeCloseTo(250, 3);
    expect(Math.max(...zs(lines!))).toBeCloseTo(550, 3);
    cage.setLook({ color: '#00ff00' });
    expect(sceneOf(cage).children).toHaveLength(1);
    expect(((sceneOf(cage).children[0] as THREE.LineSegments).material as THREE.LineBasicMaterial).color.getHexString()).toBe('00ff00');
    cage.onRemove();
    expect(map.listeners()).toBe(0);
  });
  it('waits for the ground, never draws at 0', () => {
    const map = fakeMap(null), cage = new GridCageLayer();
    cage.onAdd(map as never, gl);
    expect(sceneOf(cage).children).toHaveLength(0);
  });
});

describe('ZoneRingLayer', () => {
  const ring: [number, number][] = [[23.59, 46.76], [23.61, 46.76], [23.61, 46.78], [23.59, 46.78]];
  it('a ribbon just over the ground; xray adds a second pass drawn behind what stands in front', () => {
    const map = fakeMap(300), zone = new ZoneRingLayer();
    zone.onAdd(map as never, gl);
    zone.set(ring, { color: '#3366ff' });
    expect(sceneOf(zone).children).toHaveLength(1);
    expect(Math.min(...zs(sceneOf(zone).children[0]!))).toBeCloseTo(300.6, 3);
    zone.set(ring, { xray: 0.5 });
    const meshes = sceneOf(zone).children as THREE.Mesh[];
    expect(meshes).toHaveLength(2);
    expect(meshes.some((m) => (m.material as THREE.Material).depthTest === false)).toBe(true);
  });
  it('fewer than 3 points draw nothing; ground missing under one point waits for idle', () => {
    const map = fakeMap(null), zone = new ZoneRingLayer();
    zone.onAdd(map as never, gl);
    zone.set(ring.slice(0, 2));
    expect(sceneOf(zone).children).toHaveLength(0);
    zone.set(ring);
    expect(sceneOf(zone).children).toHaveLength(0);
    map.ground = 10; map.idle();
    expect(sceneOf(zone).children).toHaveLength(1);
  });
});

describe('contourLineLayer', () => {
  it('a line layer on the contours source layer, in the look color, its id from the given one', () => {
    const l = contourLineLayer({ id: 'ct', source: 'contours', look: { color: '#123456' } });
    expect(l).toMatchObject({ id: 'ct-lines', type: 'line', source: 'contours', 'source-layer': 'contours', paint: { 'line-color': '#123456' } });
    expect(l.layout).toEqual({ 'line-join': 'round', 'line-cap': 'round' });
    expect(l.paint!['line-opacity']).toBeDefined();
    expect(l.paint!['line-width']).toBeDefined();
  });
});
