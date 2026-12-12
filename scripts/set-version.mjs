#!/usr/bin/env node
// Sets one release version across pkg/*: every package's `version` and every reference to
// another Honeycomb package in dependencies, peerDependencies (including optional ones,
// which `lerna version` leaves alone) and devDependencies; also lerna.json and
// app/grafana. Used by publish.yml, which commits the result in the runner (lerna will not
// publish from a modified tree) but never pushes it.
//
// Usage: node scripts/set-version.mjs <version>

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { loadPackages } from './check-deps.mjs';

const version = process.argv[2];
if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(version ?? '')) {
  console.error('usage: node scripts/set-version.mjs <MAJOR.MINOR.PATCH[-pre]>');
  process.exit(2);
}
const root = process.cwd();
const pkgs = loadPackages(root);
const names = new Set(pkgs.map((p) => p.json.name));
const stamp = (json) => {
  for (const k of ['dependencies', 'peerDependencies', 'devDependencies']) {
    for (const name of Object.keys(json[k] ?? {})) {
      if (names.has(name)) {
        json[k][name] = version;
      }
    }
  }
};
for (const { dir, json } of pkgs) {
  json.version = version;
  stamp(json);
  writeFileSync(join(dir, 'package.json'), `${JSON.stringify(json, null, 2)}\n`);
}
for (const file of ['lerna.json', 'app/grafana/package.json']) {
  const json = JSON.parse(readFileSync(join(root, file), 'utf8'));
  json.version = version;
  stamp(json);
  writeFileSync(join(root, file), `${JSON.stringify(json, null, file.endsWith('lerna.json') ? 2 : 4)}\n`);
}
console.log(`set-version: ${version} in ${pkgs.length} packages, lerna.json and app/grafana`);
