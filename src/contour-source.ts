// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// The contour tiles: `maplibre-contour` (BSD-3-Clause) computes the lines in the browser, in a worker, from the same
// raster-dem tiles the terrain uses; it registers a protocol on MapLibre. This is the only file that imports it.
import mlcontour from 'maplibre-contour';
import { thresholdsOf, type Thresholds } from './contours.js';

/** The DEM tiles and the settings of `createContourSource`. */
export interface ContourSourceOptions {
  /** DEM tile URL template with {z}/{x}/{y}. */
  demTiles: string;
  /** How the DEM tiles pack the elevation in RGB. Default 'terrarium'. */
  encoding?: 'mapbox' | 'terrarium';
  /** The DEM's highest zoom. */
  demMaxzoom: number;
  /** Rows of [zoom, interval m, index m] (see `thresholdsOf`), or thresholds ready made. Default: the zoom steps of relief. */
  steps?: ReadonlyArray<readonly number[]> | Thresholds;
  /** Compute in a web worker (default true). */
  worker?: boolean;
  /** The size of maplibre-contour's tile cache. Default 100. */
  cacheSize?: number;
  /** Milliseconds before a DEM tile request gives up. Default 10000. */
  timeoutMs?: number;
}

/** What `createContourSource` set up. */
export interface ContourSource {
  /** The tile URL template to give `contourSourceSpec`. */
  tiles: string;
  /** The thresholds in use (from `steps`, or the default). */
  thresholds: Thresholds;
  /** The underlying `DemSource`, to share DEM tiles or read timings. */
  dem: InstanceType<typeof mlcontour.DemSource>;
}

/** Sets up a contour source and registers its protocol with `maplibregl` (pass the `maplibre-gl` module, or anything
 *  with `addProtocol`). Call once per DEM. */
export function createContourSource(maplibre: { addProtocol: (id: string, protocol: never) => void }, o: ContourSourceOptions): ContourSource {
  const thresholds = Array.isArray(o.steps) || o.steps === undefined ? thresholdsOf(o.steps as ReadonlyArray<readonly number[]> | undefined) : (o.steps as Thresholds);
  const dem = new mlcontour.DemSource({ url: o.demTiles, encoding: o.encoding ?? 'terrarium', maxzoom: o.demMaxzoom, worker: o.worker ?? true, cacheSize: o.cacheSize ?? 100, timeoutMs: o.timeoutMs ?? 10_000 });
  dem.setupMaplibre(maplibre as never);
  const tiles = dem.contourProtocolUrl({ thresholds, contourLayer: 'contours', elevationKey: 'ele', levelKey: 'level' });
  return { tiles, thresholds, dem };
}
