# Releasing

Every package in `pkg/` is published to npm under `@gov.nasa.jpl.honeycomb/*`, all at one
version (lerna fixed mode). A release also attaches the `jpl-honeycomb-panel` Grafana plugin
zip to the GitHub release.

## What a package contains

- `dist/`: ES modules, `.d.ts` declarations and source maps, built by `yarn build`
  (`tsc -b` over `tsconfig.packages.json`) plus the package's assets (models, textures).
- `package.json` `exports` names every entry point; nothing else may be imported
  (`scripts/check-deps.mjs` rejects deep imports between packages).
- `three`, `react`, `react-dom`, `@emotion/css`, `lodash` and `@grafana/*` are
  **peerDependencies**: the app provides one copy. Honeycomb packages depend on each other
  at the exact release version.
- Assets and workers are loaded with `new URL('./file', import.meta.url)`, which webpack 5,
  Vite and esbuild handle without extra loaders.

## Before a release

`ci.yml` runs on every pull request:

```sh
yarn install --frozen-lockfile --ignore-scripts
node scripts/check-deps.mjs        # dependencies match the imports, no cycles, no deep imports
node scripts/sync-deps.mjs --check # package.json dependency lists are up to date
yarn lint                          # ESLint over pkg/, app/caspian and scripts/
yarn build                         # every package to dist/
node scripts/check-packs.mjs       # npm pack + publint + are-the-types-wrong on every tarball
yarn test --ci
```

When an import changes, `node scripts/sync-deps.mjs` rewrites the dependency lists; new
third-party ranges come from what is installed. To try unreleased packages in an app, run
`node scripts/check-packs.mjs --out <dir>` and install the tarballs from `<dir>`.

`yarn test` runs every suite in `pkg/` and `app/caspian`; `yarn test pkg/<dir>` runs one
package.

## Cutting a release

1. Merge everything for the release to `main` with CI green.
2. Draft a GitHub release with a new tag `vX.Y.Z` on `main` (or `vX.Y.Z-rc.N` for a
   prerelease) and publish it.
3. `publish.yml` then:
   - sets `X.Y.Z` in every package and in every internal dependency, peer and devDependency
     (`scripts/set-version.mjs`), committed inside the runner because lerna will not publish
     from a modified tree; that commit is never pushed and `main` keeps `0.0.0`;
   - checks, builds, packs and tests as CI does;
   - publishes every package with `lerna publish from-package` to the `latest` dist-tag, or
     `next` for a prerelease, with npm provenance;
   - builds `jpl-honeycomb-panel` at `X.Y.Z` and attaches `jpl-honeycomb-panel.zip`.

A run that fails half-way can be re-run: versions already on npm are skipped.

## npm setup (once)

Publishing uses npm **trusted publishing**: GitHub Actions authenticates with OIDC, so no
npm token is stored in the repository.

1. Each package on npmjs.com > Settings > Trusted publishing: add GitHub Actions,
   organization `nasa-jpl`, repository `honeycomb`, workflow `publish.yml`,
   environment `npm`.
2. A package that does not exist on npm yet cannot have a trusted publisher. Publish its
   first version by hand (`npm publish --access public` from `pkg/<dir>` after
   `yarn build`, by an owner of the `@gov.nasa.jpl.honeycomb` scope), then add the
   publisher.
3. The repository has an environment `npm` (Settings > Environments); add required
   reviewers there to gate releases.
