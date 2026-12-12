import { Loaders } from '@gov.nasa.jpl.honeycomb/core';
import { loadGLTF } from './models/gltfModelLoader.js';
import { loadCollada } from './models/colladaModelLoader.js';
import { loadSTL } from './models/stlModelLoader.js';
import { loadFBX } from './models/fbxModelLoader.js';
import { loadObj } from './models/objModelLoader.js';
import { loadURDF } from './models/urdfModelLoader.js';
import { loadXacro } from './models/xacroModelLoader.js';
import { loadVicarHeightMap } from './models/vicarModelLoader.js';
import { loadPGMHeightMap } from './models/pgmModelLoader.js';
import { loadGeoTiff } from './models/geoTiffModelLoader.js';

export * from './drivers/KinematicsDriver.js';
export * from './drivers/AnnotationDriver.js';
export { TransformAnimator } from './telemetry/TransformAnimator.js';
import { loadCSV } from './telemetry/loadCSV.js';

import {
    loadSGITextureFunction,
    loadPGMTextureFunction,
    loadTextureFunction,
} from './textures/loadTextureFunctions.js';

/**
 * Registers the model, texture and CSV telemetry loaders and the camera and kinematics
 * drivers. ROS and 3D Tiles are separate entry points: `registerRosLoaders` from
 * `@gov.nasa.jpl.honeycomb/extensions/ros` and `registerTilesLoaders` from
 * `@gov.nasa.jpl.honeycomb/extensions/tiles`.
 */
export function registerCommonLoaders() {
    Loaders.registerDriver('CameraDisplayDriver', async (options, manager) => {
        const { CameraDisplayDriver } = await import('./drivers/CameraDisplayDriver.js');
        return new CameraDisplayDriver(options, manager);
    });

    Loaders.registerTelemetryAnimatorLoader('csv', loadCSV);

    Loaders.registerDriver('KinematicsDriver', async (_, manager) => {
        const { KinematicsDriver } = await import('./drivers/KinematicsDriver.js');
        return new KinematicsDriver(manager);
    });

    // register model loaders
    Loaders.registerModelLoader({
        name: 'GTLF',
        description: 'Supports binary .glb and text JSON .gtlf',
        ext: ['gltf', 'glb'],
        load: loadGLTF
    });

    Loaders.registerModelLoader({
        name: 'Collada',
        ext: 'dae',
        load: loadCollada
    });

    Loaders.registerModelLoader({
        name: 'STL',
        description: 'Raw mesh (no textures)',
        ext: 'stl',
        load: loadSTL
    });

    Loaders.registerModelLoader({
        name: 'FBX',
        ext: 'fbx',
        load: loadFBX
    });

    Loaders.registerModelLoader({
        name: 'OBJ',
        ext: 'obj',
        load: loadObj
    });

    Loaders.registerModelLoader({
        name: 'URDF',
        description: 'ROS2 Unified Robotics Description Format',
        ext: 'urdf',
        load: loadURDF,
        optionSchema: {
            type: "object",
            properties: {
                ignoreJointLimits: {
                    type: "boolean",
                    title: "Ignore Joint Limits",
                    description: "Allow unbounded joints motion in visualization",
                    default: false
                },
                parseVisual: {
                    type: "boolean",
                    title: "Visual",
                    description: "Load the visual mesh",
                    default: true
                },
                parseCollision: {
                    type: "boolean",
                    title: "Collision",
                    description: "Load the collision volume",
                    default: true
                },
                packages: {
                    type: "object",
                    title: "Packages",
                    description: "Handles 'package://' entries in the URDF",
                    additionalProperties: { type: "string" }
                }
            }
        }
    });

    Loaders.registerModelLoader({
        name: 'XACRO (URDF)',
        description: 'Macro XML that wraps a URDF',
        ext: 'xacro',
        load: loadXacro
    });

    Loaders.registerModelLoader({
        name: 'VICAR',
        description: 'VICAR Heightmap',
        ext: 'ht',
        load: loadVicarHeightMap
    });

    Loaders.registerModelLoader({
        name: 'PGM',
        description: 'Portable graymap file for text-based heightmap',
        ext: 'pgm',
        load: loadPGMHeightMap
    });

    Loaders.registerModelLoader({
        name: 'GeoTIFF',
        description: 'GeoTIFF Textured heightmaps',
        ext: 'tif',
        load: loadGeoTiff
    });

    // register texture loaders
    Loaders.registerTextureLoader('rgb', loadSGITextureFunction);

    Loaders.registerTextureLoader('pgm', loadPGMTextureFunction);

    Loaders.registerTextureLoader(['png', 'jpg', 'jpeg'], loadTextureFunction);
}
