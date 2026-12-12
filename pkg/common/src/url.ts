/**
 * Path helpers for URLs and URL paths, for browser code (Node's `path` is not available
 * there). Query strings and fragments are ignored by `extname` and `basename`.
 */

function pathPart(url: string): string {
    return url.replace(/[?#].*$/, '');
}

/** The extension including the dot (`.glb`), or `''`; like Node's `path.extname`. */
export function urlExtname(url: string): string {
    const base = urlBasename(url);
    const dot = base.lastIndexOf('.');
    return dot > 0 ? base.slice(dot) : '';
}

/** The last path segment; like Node's `path.basename`. */
export function urlBasename(url: string): string {
    const p = pathPart(url).replace(/[\\/]+$/, '');
    return p.slice(Math.max(p.lastIndexOf('/'), p.lastIndexOf('\\')) + 1);
}

/** Everything up to (not including) the last path segment; like Node's `path.dirname`. */
export function urlDirname(url: string): string {
    const p = pathPart(url).replace(/[\\/]+$/, '');
    const i = Math.max(p.lastIndexOf('/'), p.lastIndexOf('\\'));
    if (i < 0) {
        return '.';
    }
    return i === 0 ? p[0] : p.slice(0, i);
}

const ABSOLUTE = /^[a-zA-Z][a-zA-Z\d+.-]*:/;

/**
 * Resolves `url` against `base` the way a browser resolves a link (`new URL(url, base)`),
 * but also for relative bases: the result stays relative when both are relative.
 */
export function resolveUrl(base: string, url: string): string {
    if (ABSOLUTE.test(url)) {
        return url;
    }
    if (ABSOLUTE.test(base)) {
        return new URL(url, base.endsWith('/') ? base : `${base}/`).href;
    }
    const origin = 'http://honeycomb.invalid';
    const abs = new URL(url, new URL(base.endsWith('/') ? base : `${base}/`, `${origin}/`));
    const resolved = abs.href.slice(origin.length) ;
    return base.startsWith('/') || url.startsWith('/') ? resolved : resolved.replace(/^\//, '');
}

/** An absolute form of `url` for cache keys: resolved against the page when there is one. */
export function absoluteUrl(url: string): string {
    const base = typeof document !== 'undefined' && document.baseURI ? document.baseURI : 'http://honeycomb.invalid/';
    try {
        return new URL(url, base).href;
    } catch {
        return url;
    }
}
