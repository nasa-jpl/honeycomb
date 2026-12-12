// 3D Tiles support (`@gov.nasa.jpl.honeycomb/extensions/tiles`): the TilesRendererDriver
// and the 3d-tiles-renderer dependency, bundled only by apps that use them.
import { Loaders } from '@gov.nasa.jpl.honeycomb/core';

export { TilesRendererDriver } from './drivers/TilesRendererDriver.js';

/** Registers the `TilesRendererDriver` driver. */
export function registerTilesLoaders() {
    Loaders.registerDriver('TilesRendererDriver', async (options, manager) => {
        const { TilesRendererDriver } = await import('./drivers/TilesRendererDriver.js');
        return new TilesRendererDriver(options, manager);
    });
}
