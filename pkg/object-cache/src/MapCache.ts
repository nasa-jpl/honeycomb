/** In-memory cache with the same interface as FileCache (the Node entry point's ObjectCache). */
export class MapCache<K = string, T = unknown> {
    private _map: Map<K, T>;

    constructor() {
        this._map = new Map();
    }

    has(key: K) {
        return this._map.has(key);
    }

    async set(key: K, v: T) {
        if (this._map.has(key)) {
            throw new Error(`Cache already contains ${key}.`);
        }
        return this._map.set(key, v);
    }

    async get(key: K) {
        if (!this._map.has(key)) {
            return null;
        }
        return this._map.get(key)!;
    }

    async delete(key: K) {
        return this._map.delete(key);
    }

    async clear() {
        return this._map.clear();
    }

    _keys() {
        return this._map.keys();
    }

    _values() {
        return this._map.values();
    }
}
