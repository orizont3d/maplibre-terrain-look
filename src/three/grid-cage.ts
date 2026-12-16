// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
import * as THREE from 'three';
import { localFrame, groundAt } from '@orizont3d/maplibre-three-models';
import { gridCageLook, gridCageSegments, type GridCageLook } from '../aids.js';
import { AidLayer } from './base.js';

/** A 3D reference grid above the map, standing on the terrain at the map's center (a scale cage), rebuilt when the map
 *  comes to rest. */
export class GridCageLayer extends AidLayer {
  /** The MapLibre `CustomLayerInterface` id ('terrain-look-cage' unless `look.id` says otherwise). */
  readonly id: string;
  protected readonly events = ['moveend', 'terrain'];
  private mat = new THREE.LineBasicMaterial({ transparent: true, depthWrite: false });
  private look: GridCageLook;

  constructor(look: Partial<GridCageLook> & { id?: string } = {}) {
    super();
    this.id = look.id ?? 'terrain-look-cage';
    this.look = gridCageLook(look);
    this.paint();
  }

  private paint() { this.mat.color.set(this.look.color); this.mat.opacity = this.look.opacity; }

  /** Changes the look (merged with the current one, kept in range by `gridCageLook`) and redraws. */
  setLook(look: Partial<GridCageLook>) { this.look = gridCageLook({ ...this.look, ...look }); this.paint(); this.rebuild(); }

  /** The MapLibre `CustomLayerInterface` hook: stops listening to the map and frees the grid's GPU objects. */
  override onRemove() { super.onRemove(); this.mat.dispose(); }

  protected build() {
    const m = this.map;
    if (!m) return;
    this.clear();
    const c = m.getCenter(), z0 = groundAt(m as never, c.lng, c.lat);
    if (z0 === null) { this.retryWhenIdle(); return; } // the ground is not known yet: draw nothing rather than at 0
    localFrame(c, this.origin);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(gridCageSegments(this.look, z0), 3));
    const lines = new THREE.LineSegments(g, this.mat);
    lines.frustumCulled = false;
    this.scene.add(lines);
    m.triggerRepaint();
  }

  protected override clear() { for (const c of [...this.scene.children]) { this.scene.remove(c); (c as THREE.LineSegments).geometry?.dispose(); } }
}
