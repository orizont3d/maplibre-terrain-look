// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
import * as THREE from 'three';
import { localFrame, groundAt } from '@orizont3d/maplibre-three-models';
import { ribbon } from '../aids.js';
import { AidLayer } from './base.js';

/** The look of a `ZoneRingLayer` ribbon. */
export interface ZoneRingStyle {
  /** Ribbon color. Default '#7dff5c'. */
  color?: string;
  /** Width of the ribbon in meters (default 6). */
  width?: number;
  /** Opacity of the ribbon (default 0.55). */
  alpha?: number;
  /** 0..1: also draw the ribbon behind what stands in front of it, at this share of `alpha` (default 0: hidden). */
  xray?: number;
}

/** A zone's outline as a ribbon on the ground (a ring of [lng, lat], closed or not), hidden by whatever stands in
 *  front of it unless `xray` > 0. Waits for the ground under every point of the ring (null over wrong). */
export class ZoneRingLayer extends AidLayer {
  /** The MapLibre `CustomLayerInterface` id. Default 'terrain-look-zone-ring'. */
  readonly id: string;
  protected readonly events: string[] = [];
  private ring: [number, number][] = [];
  private style: Required<ZoneRingStyle> = { color: '#7dff5c', width: 6, alpha: 0.55, xray: 0 };
  private meshes: THREE.Mesh[] = [];

  constructor(id = 'terrain-look-zone-ring') { super(); this.id = id; }

  /** Set the ring and its style, then build. */
  set(ring: [number, number][], style: ZoneRingStyle = {}) {
    this.ring = ring; this.style = { ...this.style, ...style };
    this.rebuild();
  }

  protected build() {
    const m = this.map;
    this.clear();
    if (!m || this.ring.length < 3) return;
    const n = this.ring.length, cx = this.ring.reduce((a, p) => a + p[0], 0) / n, cy = this.ring.reduce((a, p) => a + p[1], 0) / n;
    const grounds = this.ring.map((p) => groundAt(m as never, p[0], p[1]));
    if (grounds.some((g) => g === null)) { this.retryWhenIdle(); return; } // wait for the terrain under the whole ring (the next `idle`)
    const toLocal = localFrame({ lng: cx, lat: cy }, this.origin);
    const pts = this.ring.map(([x, y]) => toLocal(x, y));
    const z = grounds.map((g) => (g as number) + 0.6);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(ribbon(pts, z, this.style.width), 3));
    const col = new THREE.Color().setStyle(this.style.color, THREE.SRGBColorSpace);
    const front = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: this.style.alpha, depthWrite: false, side: THREE.DoubleSide }));
    const back = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: this.style.alpha * this.style.xray, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
    back.renderOrder = 1;
    for (const mesh of this.style.xray > 0 ? [back, front] : [front]) { mesh.frustumCulled = false; this.scene.add(mesh); this.meshes.push(mesh); }
    m.triggerRepaint();
  }

  protected override clear() {
    for (const mesh of this.meshes) { this.scene.remove(mesh); (mesh.material as THREE.Material).dispose(); }
    this.meshes[0]?.geometry.dispose();
    this.meshes = [];
  }
}
