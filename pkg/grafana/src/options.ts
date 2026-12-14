import type { PanelOptionsEditorBuilder } from '@grafana/data';

import type { HoneycombConfig } from './config.js';
import { addDataVolumeOptions } from './editors/DataVolumeOptions.js';
import { addFrameTrajectoriesOptions } from './editors/FrameTrajectoriesOptions.js';
import { addSceneEditor } from './editors/SceneEditor/index.js';
import { addTagGroupsOptions } from './editors/TagGroupsEditor.js';
import { addWidgetGroupsOptions } from './editors/WidgetGroupsEditor.js';
import { addWorldOptions } from './editors/WorldOptions.js';
import type { HoneycombPanelOptions } from './types.js';

/**
 * Adds Honeycomb's panel options (world, scene, data volumes, frame trajectories, tag and
 * widget groups) to a panel's options builder, for the annotation types in `config`.
 */
export function addHoneycombOptions<T extends HoneycombPanelOptions>(builder: PanelOptionsEditorBuilder<T>, config: HoneycombConfig) {
    const b = builder as unknown as PanelOptionsEditorBuilder<HoneycombPanelOptions>;
    addWorldOptions(b, config.worldDefaults);
    addSceneEditor(b, config);
    addDataVolumeOptions(b);
    addFrameTrajectoriesOptions(b);
    addTagGroupsOptions(b);
    addWidgetGroupsOptions(b, config);
    return builder;
}
