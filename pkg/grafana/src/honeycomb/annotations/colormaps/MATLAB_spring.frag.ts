// GLSL source of the MATLAB_spring colormap, as a string so bundlers need no raw loader.
export default "vec4 colormap(float x) {\n    return vec4(1.0, clamp(x, 0.0, 1.0), clamp(1.0 - x, 0.0, 1.0), 1.0);\n}\n";
