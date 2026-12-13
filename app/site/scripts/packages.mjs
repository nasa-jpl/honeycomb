// The package index on the landing page, read from pkg/*/package.json at build time so it
// follows the packages that are actually published.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Landing page groups, by package directory. A package not listed here goes to the last group. */
const GROUPS = [
    ['Grafana and React', ['grafana', 'ui']],
    ['Core', ['honeycomb', 'honeycomb-extensions', 'scene-viewers', 'telemetry-animator', 'telemetry-primitives', 'terrain-rendering']],
    ['File formats', ['arksml-loader', 'rksml-loader', 'rosbag-loader', 'ros-message-converter', 'ros-transform-tracker', 'pds-loader', 'vicar-loader', 'pgm-loader', 'sgi-loader', 'camera-loader']],
    ['Rendering and geometry', ['mars-sky', 'mixin-shaders', 'three-extensions', 'view-cube', 'frame-transformer', 'cahvore-utilities', 'geometry-optimization-utils', 'sampler-2d']],
    ['Utilities', []],
];

/** The first paragraph of a README, without markdown links or emphasis. */
function readmeSummary(file) {
    if (!existsSync(file)) {
        return '';
    }
    const paragraphs = readFileSync(file, 'utf8').split(/\n\s*\n/);
    const text = paragraphs.find((p) => /^[A-Za-z]/.test(p.trim())) ?? '';
    return text
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/[*_`]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

/** A usable description: package.json's unless it is empty or a version string, else the README's. */
function describe(dir, json) {
    const description = (json.description ?? '').trim();
    if (description && !/^v?\d+\.\d+/.test(description)) {
        return description;
    }
    return readmeSummary(join(dir, 'README.md'));
}

/** [{ title, packages: [{ name, dir, description }] }] for the packages in `<repo>/pkg`. */
export function packageGroups(repo) {
    const groups = GROUPS.map(([title]) => ({ title, packages: [] }));
    const groupOf = new Map(GROUPS.flatMap(([, dirs], i) => dirs.map((d) => [d, i])));

    for (const name of readdirSync(join(repo, 'pkg')).sort()) {
        const dir = join(repo, 'pkg', name);
        const file = join(dir, 'package.json');
        if (!existsSync(file)) {
            continue;
        }
        const json = JSON.parse(readFileSync(file, 'utf8'));
        if (json.private) {
            continue;
        }
        groups[groupOf.get(name) ?? groups.length - 1].packages.push({
            name: json.name,
            dir: `pkg/${name}`,
            description: describe(dir, json),
        });
    }

    // Keep the order of GROUPS within each group; the rest stay alphabetical.
    for (const [i, [, dirs]] of GROUPS.entries()) {
        const order = (p) => dirs.indexOf(p.dir.slice('pkg/'.length));
        if (dirs.length) {
            groups[i].packages.sort((a, b) => order(a) - order(b));
        }
    }
    return groups.filter((g) => g.packages.length);
}

/** The first ```tsx block of a README (the usage example). */
export function readmeExample(file) {
    const match = /```tsx\n([\s\S]*?)```/.exec(readFileSync(file, 'utf8'));
    return match ? match[1].trimEnd() : '';
}
