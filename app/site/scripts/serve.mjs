#!/usr/bin/env node
// Serves dist/ under /honeycomb/, as GitHub Pages serves the project site, to check the
// built site locally (relative paths, asset loading).
//
// Usage: node scripts/serve.mjs [port]
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../dist');
const base = '/honeycomb/';
const port = Number(process.argv[2] ?? 8080);

const TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.csv': 'text/csv',
    '.map': 'application/json',
};

createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (!url.pathname.startsWith(base)) {
        res.writeHead(302, { location: base }).end();
        return;
    }
    let file = normalize(join(root, decodeURIComponent(url.pathname.slice(base.length))));
    if (!file.startsWith(root)) {
        res.writeHead(403).end();
        return;
    }
    if (existsSync(file) && statSync(file).isDirectory()) {
        if (!url.pathname.endsWith('/')) {
            res.writeHead(301, { location: `${url.pathname}/` }).end();
            return;
        }
        file = join(file, 'index.html');
    }
    if (!existsSync(file)) {
        res.writeHead(404).end('Not found');
        return;
    }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).pipe(res);
}).listen(port, () => console.log(`serving ${root} at http://localhost:${port}${base}`));
