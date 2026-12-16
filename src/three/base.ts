// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// The shared part of the aid layers: a Three.js scene drawn on MapLibre's context with a local origin, rebuilt by the
// subclass when the view or the terrain changes. Camera, frames and renderer come from `@orizont3d/maplibre-three-models`.
import * as THREE from 'three';
import type { CustomLayerInterface, CustomRenderMethodInput, Map as MLMap } from 'maplibre-gl';
// A dependency of this package: its frames, camera and shared renderer are not copied here.
import { drawLayer, mapRenderer, releaseMapRenderer, disposeScene } from '@orizont3d/maplibre-three-models';

export abstract class AidLayer implements CustomLayerInterface {
  abstract readonly id: string;
  readonly type = 'custom' as const;
  readonly renderingMode = '3d' as const;
  protected map?: MLMap;
  protected renderer?: THREE.WebGLRenderer;
  protected scene = new THREE.Scene();
  protected camera = new THREE.Camera();
  protected origin = new THREE.Matrix4();
  /** Map events that make the layer build again. */
  protected abstract readonly events: string[];

  /** Clear the scene and build it again for the map's current state. */
  protected abstract build(): void;

  onAdd(map: MLMap, gl: WebGLRenderingContext | WebGL2RenderingContext): void {
    this.map = map;
    this.renderer = mapRenderer(map, gl);
    for (const e of this.events) map.on(e as 'idle', this.rebuild);
    this.rebuild();
  }

  onRemove(): void {
    for (const e of this.events) this.map?.off(e as 'idle', this.rebuild);
    this.clear();
    releaseMapRenderer(this.renderer);
    this.renderer = undefined;
    this.map = undefined;
  }

  protected rebuild = (): void => { if (this.map) this.build(); };

  private waiting = false;
  /** The ground was not known yet: try again once the map is idle (never in a loop: a failed build asks for no repaint). */
  protected retryWhenIdle(): void {
    const m = this.map;
    if (!m || this.waiting) return;
    this.waiting = true;
    m.once('idle', () => { this.waiting = false; this.rebuild(); });
  }

  protected clear(): void {
    for (const c of [...this.scene.children]) { this.scene.remove(c); disposeScene(c); }
  }

  protected hasContent(): boolean { return this.scene.children.length > 0; }

  render(_gl: WebGLRenderingContext | WebGL2RenderingContext, args: CustomRenderMethodInput): void {
    if (!this.renderer || !this.hasContent()) return;
    // Not drawn while the map is blending to the globe: the local frame is a Mercator one.
    if (args.defaultProjectionData.projectionTransition > 0.01) return;
    drawLayer(this.renderer, this.scene, this.camera, args, this.origin);
  }
}
