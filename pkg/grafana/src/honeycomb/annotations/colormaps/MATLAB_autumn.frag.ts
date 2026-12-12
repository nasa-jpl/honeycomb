// GLSL source of the MATLAB_autumn colormap, as a string so bundlers need no raw loader.
export default "vec4 colormap(float x) {\n    float g = clamp(x, 0.0, 1.0);\n    return vec4(1.0, g, 0.0, 1.0);\n}\n";
