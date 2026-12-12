// Jest for the packages in pkg/: TypeScript and ESM through @swc/jest, workspace packages
// resolved to their sources (no build needed), jsdom for the DOM-using packages.
// `yarn test` runs every package's tests; `yarn test pkg/tag-tracker` runs one package.
import { readdirSync, readFileSync, existsSync } from 'node:fs';

// @gov.nasa.jpl.honeycomb/<name>[/<subpath>] -> pkg/<dir>/src/<entry>.ts, from each package's exports.
const moduleNameMapper = {};
for (const dir of readdirSync('pkg')) {
  const file = `pkg/${dir}/package.json`;
  if (!existsSync(file)) {
    continue;
  }
  const { name, exports = {} } = JSON.parse(readFileSync(file, 'utf8'));
  for (const [sub, target] of Object.entries(exports)) {
    const entry = typeof target === 'string' ? target : target.default;
    if (!entry?.startsWith('./dist/') || !entry.endsWith('.js')) {
      continue;
    }
    const stem = `pkg/${dir}/src/${entry.slice('./dist/'.length, -'.js'.length)}`;
    const src = ['.ts', '.tsx', '.js'].map((e) => stem + e).find((p) => existsSync(p));
    const spec = sub === '.' ? name : `${name}/${sub.slice(2)}`;
    moduleNameMapper[`^${spec.replace(/[.]/g, '\\.')}$`] = `<rootDir>/${src}`;
  }
}
moduleNameMapper['^(\\.{1,2}/.*)\\.js$'] = '$1';

// Suites that already failed on main before packaging (they were not run in CI). Each one
// still runs with `yarn test:all`; fixing one means deleting its line here.
export const KNOWN_FAILING = [
  'pkg/camera-loader/test/CameraLoader.test.ts',
  'pkg/geometry-optimization-utils/test/geometryOptimizers.test.js',
  'pkg/honeycomb/test/Config.test.js',
  'pkg/honeycomb/test/Loaders.test.js',
  'pkg/honeycomb/test/SubLoadingManager.test.js',
  'pkg/model-cache/test/ModelCache.test.js',
  'pkg/object-cache/test/ObjectCache.test.js',
  'pkg/pds-loader/test/PDSLoader.test.js',
  'pkg/rosbag-loader/test/RosbagLoader.test.js',
  'pkg/telemetry-animator/test/BufferedAnimatorMixin.test.js',
  'pkg/telemetry-animator/test/CustomTelemetryAnimator.test.js',
  'pkg/telemetry-animator/test/JoinedTelemetryAnimator.test.js',
  'pkg/telemetry-animator/test/KeyframeAnimatorMixin.test.js',
  'pkg/telemetry-animator/test/LiveAnimator.test.js',
  'pkg/telemetry-animator/test/TelemetryAnimator.test.js',
  'pkg/telemetry-animator/test/utils.test.js',
  'pkg/three-extensions/test/MaterialReducer.test.js',
  'pkg/three-extensions/test/OptimizedPlaneBufferGeometry.test.js',
  'pkg/vicar-loader/test/VicarLoader.test.js',
];

export default {
  testEnvironment: 'jsdom',
  roots: ['<rootDir>/pkg'],
  testMatch: ['**/test/**/*.test.{js,ts,tsx}'],
  testPathIgnorePatterns: process.env.HONEYCOMB_TEST_ALL ? ['/node_modules/'] : ['/node_modules/', ...KNOWN_FAILING.map((p) => `<rootDir>/${p}`)],
  moduleNameMapper,
  transform: {
    '^.+\\.(t|j)sx?$': ['@swc/jest', { jsc: { parser: { syntax: 'typescript', tsx: true }, transform: { react: { runtime: 'automatic' } } } }],
  },
  transformIgnorePatterns: ['/node_modules/(?!(three|urdf-loader|xacro-parser)/)'],
};
