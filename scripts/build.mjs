#!/usr/bin/env node
// Builds every package in pkg/: `tsc -b` over tsconfig.packages.json (JS, .d.ts and source
// maps into pkg/*/dist), then copies the non-code assets in each src/ (models, textures)
// next to the modules that reference them with `new URL('./x', import.meta.url)`.
//
// Usage: node scripts/build.mjs [--clean]

import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

const root = process.cwd();
const CODE = /\.(ts|tsx|js|jsx|mjs|cjs|json)$/;

if (process.argv.includes('--clean')) {
  for (const d of readdirSync(join(root, 'pkg'))) {
    if (existsSync(join(root, 'pkg', d, 'package.json'))) {
      rmSync(join(root, 'pkg', d, 'dist'), { recursive: true, force: true });
    }
  }
}

const tsc = join(root, 'node_modules', 'typescript', 'bin', 'tsc');
execFileSync(process.execPath, [tsc, '-b', 'tsconfig.packages.json'], { stdio: 'inherit' });

let copied = 0;
const walk = (src, dist) => {
  for (const name of readdirSync(src)) {
    const from = join(src, name);
    if (statSync(from).isDirectory()) {
      walk(from, join(dist, name));
    } else if (!CODE.test(name)) {
      mkdirSync(dist, { recursive: true });
      cpSync(from, join(dist, name));
      copied++;
    }
  }
};
for (const d of readdirSync(join(root, 'pkg'))) {
  const src = join(root, 'pkg', d, 'src');
  if (existsSync(join(root, 'pkg', d, 'package.json')) && existsSync(src)) {
    walk(src, join(root, 'pkg', d, 'dist'));
  }
}
console.log(`build: packages built, ${copied} asset(s) copied`);
