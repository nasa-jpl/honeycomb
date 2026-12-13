# Honeycomb demo site

The site published to GitHub Pages (https://nasa-jpl.github.io/honeycomb/) by
`.github/workflows/pages.yml` on every push to `main`:

- `/` — the landing page (`src/index.html`). The package list is read from `pkg/*/package.json`
  and the code example from `pkg/grafana/README.md` at build time.
- `/grafana/` — the Grafana panel demo: `HoneycombPanel` from `@gov.nasa.jpl.honeycomb/grafana`,
  the component the `jpl-honeycomb-panel` plugin renders, running without Grafana. It reads the
  panel options of `app/grafana/provisioning/dashboards/*.json` as they are and gives the panel
  `app/grafana/dev/data/drive.csv` parsed into the frames the InfluxDB data source returns
  (`src/grafana/influxCsv.ts`), so it shows what the development dashboards show.
- `/caspian/` — the Caspian app (`app/caspian`) with the data of
  [honeycomb-caspian-assets](https://github.com/nasa-jpl/honeycomb-caspian-assets), e.g.
  `/caspian/#assets/configs/json/2021-06-25-20-14-48_sol00122.json`.

## Build and run locally

The Grafana demo assets are in Git LFS (`git lfs pull`). From the repository root:

```sh
yarn install && yarn build                        # the packages
cd app/caspian && npx webpack --config webpack.config.js --config-name browser --env prod --mode=production
cd ../site
yarn build                                        # landing page and Grafana demo -> dist/
yarn stage:caspian <honeycomb-caspian-assets>     # Caspian and its data -> dist/caspian/ (LFS pulled)
yarn serve                                        # http://localhost:8080/honeycomb/
```

`yarn serve` serves `dist/` under `/honeycomb/`, as GitHub Pages does, so relative paths are
checked too. `yarn dev` rebuilds the landing page and the Grafana demo on change.

## Running the panel outside Grafana

`src/grafana/grafanaRuntime.ts` sets up the two things the panel needs from Grafana: the
option editors in `standardEditorsRegistry` (the panel builds its annotation types' options
when it loads a scene) and `window.__grafana_build_path__`, where `@grafana/ui` fetches its
icons. The icons `@grafana/ui` does not ship are in `icons/` (see `icons/README.md`).
