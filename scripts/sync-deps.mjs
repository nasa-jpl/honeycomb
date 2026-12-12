#!/usr/bin/env node
// Rewrites dependencies / peerDependencies of every pkg/*/package.json from what its
// sources import (the same scan as check-deps.mjs), so the manifests follow the code.
//
//   - Honeycomb packages: dependencies at the workspace version (lerna fixed mode).
//   - PEERS (one copy per app: three, React, Grafana's runtime packages): peerDependencies
//     with the range below, and the same package as a devDependency for building.
//   - Everything else: dependencies, keeping an existing range, else RANGES, else the
//     version installed in node_modules as ^x.y.z.
// Unused entries are dropped. `--check` reports what would change and exits 1.
//
// Usage: node scripts/sync-deps.mjs [--check]

import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { builtinModules } from 'node:module';
import { join, relative } from 'node:path';

import { importsOf, loadPackages, packageOf, TYPES_ONLY } from './check-deps.mjs';

const root = process.cwd();
const SCOPE = '@gov.nasa.jpl.honeycomb/';
const check = process.argv.includes('--check');

/** Shared with the host app: never bundled twice. */
export const PEERS = {
  three: '>=0.169.0 <0.170.0',
  react: '>=18.0.0',
  'react-dom': '>=18.0.0',
  '@emotion/css': '^11.10.0',
  '@grafana/data': '>=12.3.0',
  '@grafana/ui': '>=12.3.0',
  '@grafana/runtime': '>=12.3.0',
  '@grafana/schema': '>=12.3.0',
  '@grafana/e2e-selectors': '>=12.3.0',
  lodash: '^4.17.21',
};

/** Ranges for third-party dependencies that are not yet declared anywhere. */
const RANGES = {};

const NODE_BUILTINS = new Set(builtinModules.flatMap((m) => [m, `node:${m}`]));
const TEST = /(^|\/)(test|tests|__tests__|benchmarks)\/|\.(test|spec)\.[a-z]+$/;

function installedVersion(name) {
  const p = join(root, 'node_modules', name, 'package.json');
  return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')).version : undefined;
}

function sourceImports(dir) {
  const used = new Set();
  const walk = (d) => {
    for (const ent of readdirSyncSafe(d)) {
      const p = join(d, ent.name);
      if (ent.isDirectory()) {
        if (ent.name !== 'node_modules' && ent.name !== 'dist') {
          walk(p);
        }
      } else if (/\.(ts|tsx|js|jsx|mjs)$/.test(ent.name) && !TEST.test(relative(dir, p))) {
        for (const { spec } of importsOf(readFileSync(p, 'utf8'))) {
          const n = packageOf(spec);
          if (n && !NODE_BUILTINS.has(n)) {
            used.add(n);
          }
        }
      }
    }
  };
  walk(join(dir, 'src'));
  return used;
}

function readdirSyncSafe(d) {
  return existsSync(d) ? readdirSync(d, { withFileTypes: true }) : [];
}

const sorted = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));

const pkgs = loadPackages(root);
const version = JSON.parse(readFileSync(join(root, 'lerna.json'), 'utf8')).version;
const known = new Map(pkgs.map((p) => [p.json.name, p]));
let changed = 0;
for (const { dir, json } of pkgs) {
  const used = sourceImports(dir);
  used.delete(json.name);
  const before = JSON.stringify([json.dependencies, json.peerDependencies, json.devDependencies]);
  const oldDeps = { ...json.dependencies, ...json.peerDependencies };
  // Optional peers (peerDependenciesMeta.optional) serve optional entry points such as
  // extensions/ros; they are kept as they are, never turned back into dependencies.
  const optional = new Set(Object.keys(json.peerDependenciesMeta ?? {}).filter((n) => json.peerDependenciesMeta[n]?.optional));
  const deps = {};
  const peers = {};
  const dev = { ...json.devDependencies };
  for (const name of used) {
    if (optional.has(name)) {
      peers[name] = json.peerDependencies[name];
      if (name.startsWith(SCOPE)) {
        peers[name] = version;
        dev[name] = version;
      }
    } else if (TYPES_ONLY.has(name)) {
      dev[`@types/${name}`] ??= `^${installedVersion(`@types/${name}`)}`;
    } else if (name.startsWith(SCOPE)) {
      if (!known.has(name)) {
        throw new Error(`${json.name} imports unknown workspace package ${name}`);
      }
      deps[name] = version;
    } else if (name in PEERS) {
      peers[name] = PEERS[name];
      dev[name] ??= installedVersion(name) ?? PEERS[name];
    } else {
      const range = oldDeps[name] ?? RANGES[name] ?? (installedVersion(name) && `^${installedVersion(name)}`);
      if (!range) {
        throw new Error(`${json.name} imports ${name}: not installed and no range known (add it to RANGES)`);
      }
      deps[name] = range;
    }
  }
  for (const name of Object.keys(dev)) {
    if ((name in PEERS || optional.has(name)) && !(name in peers)) {
      delete dev[name];
    }
  }
  if (json.peerDependenciesMeta) {
    json.peerDependenciesMeta = Object.fromEntries(Object.entries(json.peerDependenciesMeta).filter(([n]) => n in peers));
    if (Object.keys(json.peerDependenciesMeta).length === 0) {
      delete json.peerDependenciesMeta;
    }
  }
  json.dependencies = sorted(deps);
  json.peerDependencies = sorted(peers);
  json.devDependencies = sorted(dev);
  for (const k of ['dependencies', 'peerDependencies', 'devDependencies']) {
    if (Object.keys(json[k]).length === 0) {
      delete json[k];
    }
  }
  if (JSON.stringify([json.dependencies, json.peerDependencies, json.devDependencies]) !== before) {
    changed++;
    if (check) {
      console.error(`sync-deps: ${relative(root, dir)}/package.json is out of date`);
    } else {
      writeFileSync(join(dir, 'package.json'), `${JSON.stringify(json, null, 2)}\n`);
    }
  }
}
if (check && changed > 0) {
  process.exit(1);
}
console.log(`sync-deps: ${check ? 'checked' : 'updated'} ${changed} of ${pkgs.length} package.json files`);
