#!/usr/bin/env node
// Checks that every package under pkg/ declares exactly what its sources import.
//
// For each pkg/<dir>/package.json it collects the bare module specifiers imported by the
// package's published sources (src/, excluding tests) and fails on:
//   - an import that is not in dependencies or peerDependencies (missing dependency);
//   - a dependency or peerDependency that no source imports (unused dependency);
//   - a deep import into another Honeycomb package (`@gov.nasa.jpl.honeycomb/x/src/...`);
//     only the entry points in that package's `exports` may be imported;
//   - a Node built-in imported by a package that runs in the browser (every package except
//     those listing it under `honeycomb.node`);
//   - a dependency cycle between Honeycomb packages.
// Test files (test/, *.test.*, benchmarks/) may also use devDependencies.
//
// Usage: node scripts/check-deps.mjs [--root <repo>]

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { builtinModules } from 'node:module';
import { join, relative } from 'node:path';

const args = process.argv.slice(2);
const root = args.includes('--root') ? args[args.indexOf('--root') + 1] : process.cwd();
const SCOPE = '@gov.nasa.jpl.honeycomb/';
const NODE_BUILTINS = new Set(builtinModules.flatMap((m) => [m, `node:${m}`]));
const SOURCE = /\.(ts|tsx|js|jsx|mjs)$/;
const TEST = /(^|\/)(test|tests|__tests__|benchmarks)\/|\.(test|spec)\.[a-z]+$/;
// Modules that exist only as type declarations (@types/<name>): imported with `import type`.
export const TYPES_ONLY = new Set(['json-schema']);

// import x from 'm' / import 'm' / export … from 'm' / import('m') / require('m') / new URL('m', import.meta.url)
const SPECIFIER = [
  /\b(?:import|export)\s+(?:type\s+)?(?:[\w*{}\s,$]+\s+from\s+)?['"]([^'"\n]+)['"]/g,
  /\bimport\s*\(\s*['"]([^'"\n]+)['"]\s*\)/g,
  /\brequire\s*\(\s*['"]([^'"\n]+)['"]\s*\)/g,
];

function stripComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
}

function walk(dir, out = []) {
  if (!existsSync(dir)) {
    return out;
  }
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist') {
      continue;
    }
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      walk(p, out);
    } else if (SOURCE.test(name)) {
      out.push(p);
    }
  }
  return out;
}

/** The package a bare specifier names ('@a/b/c' -> '@a/b', 'three/examples/x' -> 'three'); null for relative paths. */
export function packageOf(spec) {
  if (spec.startsWith('.') || spec.startsWith('/') || spec.startsWith('#')) {
    return null;
  }
  const parts = spec.split('/');
  return spec.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
}

/** Every bare specifier in a source text, with the type-only flag. */
export function importsOf(text) {
  const src = stripComments(text);
  const out = [];
  for (const re of SPECIFIER) {
    for (const m of src.matchAll(re)) {
      out.push({ spec: m[1], typeOnly: /^\s*(?:import|export)\s+type\s/.test(m[0]) });
    }
  }
  return out;
}

export function loadPackages(repo) {
  const pkgDir = join(repo, 'pkg');
  const pkgs = [];
  for (const dir of readdirSync(pkgDir).sort()) {
    const file = join(pkgDir, dir, 'package.json');
    if (existsSync(file)) {
      pkgs.push({ dir: join(pkgDir, dir), json: JSON.parse(readFileSync(file, 'utf8')) });
    }
  }
  return pkgs;
}

export function checkPackages(repo, pkgs) {
  const errors = [];
  const names = new Set(pkgs.map((p) => p.json.name));
  const graph = new Map();
  for (const { dir, json } of pkgs) {
    const rel = relative(repo, dir);
    const deps = new Set([...Object.keys(json.dependencies ?? {}), ...Object.keys(json.peerDependencies ?? {})]);
    const dev = new Set(Object.keys(json.devDependencies ?? {}));
    const nodeAllowed = new Set(json.honeycomb?.node ?? []);
    const used = new Set();
    const edges = new Set();
    for (const file of walk(dir)) {
      const fileRel = relative(dir, file);
      const isTest = TEST.test(fileRel);
      for (const { spec } of importsOf(readFileSync(file, 'utf8'))) {
        const name = packageOf(spec);
        if (!name || name === json.name) {
          continue;
        }
        const where = `${rel}/${fileRel}`;
        if (NODE_BUILTINS.has(name)) {
          if (!isTest && !nodeAllowed.has(name)) {
            errors.push(`${where}: imports the Node built-in '${name}' (browser package; list it under honeycomb.node in package.json if this file only runs in Node)`);
          }
          continue;
        }
        if (name.startsWith(SCOPE) && spec !== name && !isTest) {
          const target = pkgs.find((p) => p.json.name === name);
          const sub = `./${spec.slice(name.length + 1)}`;
          if (!target?.json.exports || !(sub in target.json.exports)) {
            errors.push(`${where}: deep import '${spec}'; import from a public entry point of ${name}`);
          }
        }
        if (isTest) {
          if (!deps.has(name) && !dev.has(name)) {
            errors.push(`${where}: test imports '${name}', which is not a dependency or devDependency of ${json.name}`);
          }
          continue;
        }
        used.add(name);
        // a type-only module (no runtime code) may come from @types/<name> instead
        const typesPkg = `@types/${name.replace(/^@([^/]+)\//, '$1__')}`;
        if (TYPES_ONLY.has(name) && (deps.has(typesPkg) || dev.has(typesPkg))) {
          continue;
        }
        if (!deps.has(name)) {
          errors.push(`${where}: imports '${name}', which is not in dependencies or peerDependencies of ${json.name}`);
        }
        if (names.has(name)) {
          // type-only imports count too: TypeScript project references must be acyclic
          edges.add(name);
        }
      }
    }
    for (const d of deps) {
      if (!used.has(d) && !d.startsWith('@types/')) {
        errors.push(`${rel}/package.json: declares '${d}', which no source imports`);
      }
    }
    graph.set(json.name, edges);
  }
  for (const cycle of findCycles(graph)) {
    errors.push(`dependency cycle: ${cycle.join(' -> ')}`);
  }
  return errors;
}

/** Strongly connected components with more than one node, each as a closed path. */
export function findCycles(graph) {
  let index = 0;
  const idx = new Map();
  const low = new Map();
  const stack = [];
  const on = new Set();
  const out = [];
  const visit = (v) => {
    idx.set(v, index);
    low.set(v, index);
    index++;
    stack.push(v);
    on.add(v);
    for (const w of graph.get(v) ?? []) {
      if (!idx.has(w)) {
        visit(w);
        low.set(v, Math.min(low.get(v), low.get(w)));
      } else if (on.has(w)) {
        low.set(v, Math.min(low.get(v), idx.get(w)));
      }
    }
    if (low.get(v) === idx.get(v)) {
      const comp = [];
      let w;
      do {
        w = stack.pop();
        on.delete(w);
        comp.push(w);
      } while (w !== v);
      if (comp.length > 1) {
        out.push([...comp.sort(), comp[0]]);
      }
    }
  };
  for (const v of graph.keys()) {
    if (!idx.has(v)) {
      visit(v);
    }
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const pkgs = loadPackages(root);
  const errors = checkPackages(root, pkgs);
  for (const e of errors) {
    console.error(`check-deps: ${e}`);
  }
  if (errors.length > 0) {
    console.error(`check-deps: ${errors.length} problem(s) in ${pkgs.length} packages`);
    process.exit(1);
  }
  console.log(`check-deps: OK (${pkgs.length} packages)`);
}
