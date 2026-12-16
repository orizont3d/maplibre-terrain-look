// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
import * as THREE from 'three';
import { localFrame, groundAt } from '@orizont3d/maplibre-three-models';
import { rulerSegments } from '../aids.js';
import { AidLayer } from './base.js';

/** The look of `ReliefRulerLayer`. */
export interface ReliefRulerOptions {
  /** The layer id. Default 'terrain-look-ruler'. */
  id?: string;
  /** Line color. Default '#ffffff'. */
  color?: string;
  /** Line opacity, 0..1. Default 0.55. */
  opacity?: number;
  /** Real meters the ruler stands (default 500) and the step of its ticks (default 100). */
  real?: number;
  /** Real meters between two ticks. Default 100. */
  step?: number;
}

/** A vertical ruler at the map's center, standing on the terrain, `real` meters tall in steps of `step`, drawn at the
 *  terrain's exaggeration so the eye can measure what the relief's height means. Moves with the view; needs terrain. */
export class ReliefRulerLayer extends AidLayer {
  /** The MapLibre `CustomLayerInterface` id. */
  readonly id: string;
  protected readonly events = ['moveend', 'terrain'];
  private mat: THREE.LineBasicMaterial;
  private real: number;
  private step: number;

  constructor(o: ReliefRulerOptions = {}) {
    super();
    this.id = o.id ?? 'terrain-look-ruler';
    this.real = o.real ?? 500; this.step = o.step ?? 100;
    this.mat = new THREE.LineBasicMaterial({ color: o.color ?? '#ffffff', transparent: true, opacity: o.opacity ?? 0.55, depthWrite: false });
  }

  /** The MapLibre `CustomLayerInterface` hook: stops listening to the map and frees the ruler's GPU objects. */
  override onRemove() { super.onRemove(); this.mat.dispose(); }

  protected build() {
    const m = this.map;
    if (!m) return;
    this.clear();
    const t = m.getTerrain();
    if (!t) return;
    const c = m.getCenter();
    // The ground under the center, in the map's meters (exaggeration included); unknown while the DEM tile has not loaded:
    // then nothing is drawn (null over a ruler standing at sea level), and the next `idle` tries again.
    const z0 = groundAt(m as never, c.lng, c.lat);
    if (z0 === null) { this.retryWhenIdle(); return; }
    localFrame(c, this.origin);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(rulerSegments(t.exaggeration ?? 1, z0, this.real, this.step), 3));
    const line = new THREE.LineSegments(g, this.mat);
    line.frustumCulled = false;
    this.scene.add(line);
    m.triggerRepaint();
  }

  protected override clear() { for (const c of [...this.scene.children]) { this.scene.remove(c); (c as THREE.LineSegments).geometry?.dispose(); } }
}
