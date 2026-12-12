import { ExtendedShaderMaterial } from './ExtendedShaderMaterial.js';
import { WorldUnitsPointsShader } from './WorldUnitsPointsShader.js';
import { ScreenPlaneShader } from './ScreenPlaneShader.js';
import { cloneShader, applyMixins } from './utils.js';
import * as Mixins from './shaderMixins.js';
export * from './shaderMixins.js';

// TODO: Remove this
function getMaterialClass(base: any, mixinList?: any) {
    return ExtendedShaderMaterial.createClass(base, mixinList);
}

const Shaders = {
    WorldUnitsPointsShader,
    ScreenPlaneShader,
};

export { ExtendedShaderMaterial, getMaterialClass, applyMixins, cloneShader, Mixins, Shaders };
