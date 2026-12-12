#!/usr/bin/env node
// Packs every pkg/* (after a build) and checks the tarballs the way consumers will see them:
//   - publint: package.json fields, exports and files point at files that are in the tarball;
//   - @arethetypeswrong/cli: the types resolve for bundlers and Node ESM;
//   - the tarball holds dist/ and no sources, tests or build info.
// Tarballs go to --out (default .packs/), which `yarn pack:local` consumers can install.
//
// Usage: node scripts/check-packs.mjs [--out <dir>] [--no-attw]

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const args = process.argv.slice(2);
const out = resolve(args.includes('--out') ? args[args.indexOf('--out') + 1] : '.packs');
const attw = !args.includes('--no-attw');
const { loadPackages } = await import('./check-deps.mjs');

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const bin = (name) => join(process.cwd(), 'node_modules', '.bin', name);
const fails = [];
for (const { dir, json } of loadPackages(process.cwd())) {
  if (!existsSync(join(dir, 'dist'))) {
    fails.push(`${json.name}: no dist/ (run yarn build first)`);
    continue;
  }
  const file = execFileSync('npm', ['pack', '--silent', '--pack-destination', out], { cwd: dir, encoding: 'utf8' }).trim().split('\n').pop();
  const tgz = join(out, file);
  const listing = execFileSync('tar', ['-tzf', tgz], { encoding: 'utf8' }).split('\n').filter(Boolean);
  const stray = listing.filter((f) => /^package\/(src|test|benchmarks)\//.test(f) || f.endsWith('.tsbuildinfo'));
  if (stray.length > 0) {
    fails.push(`${json.name}: tarball contains ${stray.slice(0, 3).join(', ')}${stray.length > 3 ? ', …' : ''}`);
  }
  try {
    execFileSync(bin('publint'), ['run', tgz, '--strict', '--level', 'warning'], { stdio: 'pipe', encoding: 'utf8' });
  } catch (e) {
    fails.push(`${json.name}: publint\n${(e.stdout || '') + (e.stderr || '')}`.trim());
  }
  if (attw) {
    try {
      // ESM-only packages: CommonJS resolution is not supported, so ignore those modes.
      execFileSync(bin('attw'), [tgz, '--profile', 'esm-only', '--format', 'ascii'], { stdio: 'pipe', encoding: 'utf8' });
    } catch (e) {
      fails.push(`${json.name}: attw\n${(e.stdout || '') + (e.stderr || '')}`.trim());
    }
  }
}
for (const f of fails) {
  console.error(`check-packs: ${f}`);
}
if (fails.length > 0) {
  process.exit(1);
}
console.log(`check-packs: OK (${readdirSync(out).length} tarballs in ${out})`);
