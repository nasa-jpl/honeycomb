// Jest for the packages in pkg/, the Caspian app and the demo site: TypeScript and ESM through @swc/jest,
// workspace packages resolved to their sources (no build needed), jsdom for the DOM-using
// packages. `yarn test` runs every suite; `yarn test pkg/tag-tracker` runs one package.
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

export default {
  testEnvironment: 'jsdom',
  roots: ['<rootDir>/pkg', '<rootDir>/app/caspian', '<rootDir>/app/site'],
  testMatch: ['**/test/**/*.test.{js,ts,tsx}'],
  testPathIgnorePatterns: ['/node_modules/'],
  moduleNameMapper,
  transform: {
    '^.+\\.(t|j)sx?$': ['@swc/jest', { jsc: { parser: { syntax: 'typescript', tsx: true }, transform: { react: { runtime: 'automatic' } } } }],
  },
  transformIgnorePatterns: ['/node_modules/(?!(three|urdf-loader|xacro-parser)/)'],
};
