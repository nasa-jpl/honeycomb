# @gov.nasa.jpl.honeycomb/grafana

Honeycomb's 3D scene as building blocks for Grafana panel plugins: the panel component,
its option editors (world, scene, data volumes, frame trajectories, tag and widget groups),
the animators that bind scene channels to query fields, and the built-in annotation types
(marker, cost map, height map, debug, ENav, coordinate frame).

`jpl-honeycomb-panel` (`app/grafana`) is this package with the built-in config. Another
plugin composes the same pieces with its own config:

```tsx
import { PanelPlugin } from '@grafana/data';
import {
  addHoneycombOptions,
  createAnnotationRegistry,
  createHoneycombConfig,
  HoneycombPanel,
  type HoneycombPanelOptions,
} from '@gov.nasa.jpl.honeycomb/grafana';

const config = createHoneycombConfig({
  // the built-in annotation types plus your own [registration, options] pairs
  annotations: createAnnotationRegistry([myAnnotation]),
  // runs once per panel after the viewer exists: add drivers, animators, objects
  setup: (viewer, { drivers, animators, manager }) => {
    viewer.addDriver(new MyDriver(), 'mine');
    return () => viewer.removeDriver('mine');
  },
});

export const plugin = new PanelPlugin<HoneycombPanelOptions>((props) => <HoneycombPanel {...props} config={config} />)
  .setPanelOptions((builder) => addHoneycombOptions(builder, config))
  .setDataSupport({ annotations: true });
```

Share one `config` between `HoneycombPanel` and `addHoneycombOptions`: Grafana renders the
option editors outside the panel, so they get the annotation types from it.

Peer dependencies: `react`, `react-dom` (18 or 19), `three` 0.169, `@grafana/data` and
`@grafana/ui` (12.3 or later), `@emotion/css`, `lodash`. A Grafana plugin built with
`@grafana/create-plugin` already externalizes all of them except `three`, which the plugin
bundles.
