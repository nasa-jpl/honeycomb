#!/usr/bin/env node
// Copies the Caspian browser build and its demo data into the site:
//
//   app/caspian/dist/browser/*        -> dist/caspian/
//   <assets>/{configs,data,models}    -> dist/caspian/assets/
//
// Caspian loads the config named after `#` relative to its page, so
// caspian/#assets/configs/json/2021-06-25-20-14-48_sol00122.json works as on a local
// `yarn start` with the `assets` symlink.
//
// <assets> is a checkout of https://github.com/nasa-jpl/honeycomb-caspian-assets with its
// Git LFS files pulled.
//
// Usage: node scripts/stage-caspian.mjs <assets-dir>
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const caspianBuild = resolve(site, '../caspian/dist/browser');
const assets = process.argv[2] && resolve(process.argv[2]);
const out = join(site, 'dist/caspian');

if (!assets || !existsSync(join(assets, 'configs'))) {
    console.error('usage: node scripts/stage-caspian.mjs <honeycomb-caspian-assets checkout>');
    process.exit(2);
}
if (!existsSync(join(caspianBuild, 'index.html'))) {
    console.error(`stage-caspian: no Caspian build in ${relative(process.cwd(), caspianBuild)}; run \`yarn build:prod\` in app/caspian`);
    process.exit(1);
}

// An unpulled LFS file is a ~130 byte text pointer: Caspian would fail to parse it.
const pointers = [];
const walk = (dir) => {
    for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        const s = statSync(p);
        if (s.isDirectory()) {
            walk(p);
        } else if (s.size < 200 && readFileSync(p, 'utf8').startsWith('version https://git-lfs')) {
            pointers.push(relative(assets, p));
        }
    }
};
for (const d of ['configs', 'data', 'models']) {
    walk(join(assets, d));
}
if (pointers.length) {
    console.error(`stage-caspian: ${pointers.length} Git LFS pointer(s) in ${assets}, e.g. ${pointers[0]}; run \`git lfs pull\` there`);
    process.exit(1);
}

rmSync(out, { recursive: true, force: true });
cpSync(caspianBuild, out, { recursive: true });
for (const d of ['configs', 'data', 'models']) {
    cpSync(join(assets, d), join(out, 'assets', d), { recursive: true });
}
console.log(`stage-caspian: Caspian and its assets copied to ${relative(process.cwd(), out)}`);
