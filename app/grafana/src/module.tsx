import React from 'react';
import { PanelPlugin } from '@grafana/data';
import {
    addHoneycombOptions,
    createHoneycombConfig,
    HoneycombPanel,
    type HoneycombPanelOptions,
} from '@gov.nasa.jpl.honeycomb/grafana';

// jpl-honeycomb-panel: the stock Honeycomb panel, built from @gov.nasa.jpl.honeycomb/grafana
// with the built-in annotation types. Other plugins compose the same package with their
// own config (annotation types, extra drivers).
const config = createHoneycombConfig();

export const plugin = new PanelPlugin<HoneycombPanelOptions>((props) => <HoneycombPanel {...props} config={config} />)
    .setPanelOptions((builder) => addHoneycombOptions(builder, config))
    .setDataSupport({ annotations: true });
