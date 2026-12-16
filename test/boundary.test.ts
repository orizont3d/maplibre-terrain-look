// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// The en dash and the em dash, by code point, so this file holds none itself.
const DASHES_RE = new RegExp(`[${String.fromCharCode(0x2013)}${String.fromCharCode(0x2014)}]`);

const SRC = join(import.meta.dirname, '..', 'src');
// The declared dependencies and peers, and the package's own files.
const ALLOWED = [
  /^three$/, /^maplibre-gl$/, /^maplibre-contour$/, /^pbf$/, /^@mapbox\/vector-tile$/,
  /^@orizont3d\/relief$/, /^@orizont3d\/maplibre-three-models$/, /^\.{1,2}\/[\w-]+(\/[\w-]+)*\.js$/,
];

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? files(p) : p.endsWith('.ts') ? [p] : []; });
}

describe('package boundary', () => {
  it('src imports only its own files and the declared dependencies', () => {
    const bad: string[] = [];
    for (const f of files(SRC)) {
      const text = readFileSync(f, 'utf8');
      for (const m of text.matchAll(/(?:import|export)[^'"]*?from\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g)) {
        const spec = m[1] ?? m[2];
        if (!ALLOWED.some((r) => r.test(spec))) bad.push(`${f.slice(SRC.length)}: ${spec}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('declares the three of the ./three entry as an optional peer and keeps it out of the main entry', () => {
    const pkg = JSON.parse(readFileSync(join(SRC, '..', 'package.json'), 'utf8'));
    expect(pkg.peerDependencies.three).toBeTruthy();
    expect(pkg.peerDependenciesMeta.three.optional).toBe(true);
    for (const f of files(SRC).filter((p) => !p.includes('/three/'))) expect(readFileSync(f, 'utf8')).not.toMatch(/from\s+['"]three['"]/);
  });

  it('keeps the main entry free of the heavy and the Three.js parts (those are subpath entries)', () => {
    const index = readFileSync(join(SRC, 'index.ts'), 'utf8');
    expect(index).not.toMatch(/radial\.js|contour-source|\/three\//);
  });

  it('keeps no local paths, app storage, global module state or React in src', () => {
    for (const f of files(SRC)) {
      const text = readFileSync(f, 'utf8');
      expect(text, f).not.toMatch(/\/home\/|localStorage|from ['"]react/);
      expect(text, f).not.toMatch(DASHES_RE);
    }
  });
});
