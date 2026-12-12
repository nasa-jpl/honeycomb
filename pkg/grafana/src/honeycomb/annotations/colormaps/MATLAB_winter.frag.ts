// GLSL source of the MATLAB_winter colormap, as a string so bundlers need no raw loader.
export default "vec4 colormap(float x) {\n    return vec4(0.0, clamp(x, 0.0, 1.0), clamp(-0.5 * x + 1.0, 0.0, 1.0), 1.0);\n}\n";
