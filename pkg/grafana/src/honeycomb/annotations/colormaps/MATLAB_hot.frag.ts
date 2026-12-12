// GLSL source of the MATLAB_hot colormap, as a string so bundlers need no raw loader.
export default "vec4 colormap(float x) {\n    float r = clamp(8.0 / 3.0 * x, 0.0, 1.0);\n    float g = clamp(8.0 / 3.0 * x - 1.0, 0.0, 1.0);\n    float b = clamp(4.0 * x - 3.0, 0.0, 1.0);\n    return vec4(r, g, b, 1.0);\n}\n";
