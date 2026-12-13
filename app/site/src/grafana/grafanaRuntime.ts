// What Grafana sets up before it loads a panel plugin, for the parts the Honeycomb panel
// relies on. Imported first by the demo's entry point.
import { standardEditorsRegistry, type StandardEditorsRegistryItem } from '@grafana/data';

/**
 * The page directory: @grafana/ui fetches its icons from `${__grafana_build_path__}img/icons/`,
 * which Grafana points at its own public build; the site serves a copy next to the page.
 */
export const base = new URL('./', window.location.href).href;
(window as unknown as { __grafana_build_path__: string }).__grafana_build_path__ = base;

/**
 * Grafana fills `standardEditorsRegistry` with its option editors at startup, and the panel
 * options builders (`addSelect`, `addNumberInput`, ...) look their editor up there. The
 * Honeycomb panel builds the options of its annotation types when it first loads a scene,
 * so the lookup must succeed; the demo never shows the options pane, so the editors are
 * placeholders under the ids that @grafana/data's builders ask for.
 */
const EDITOR_IDS = [
    'boolean', 'color', 'dashboard-uid', 'field-name', 'multi-select', 'number', 'radio',
    'select', 'slider', 'strings', 'text', 'timezone', 'unit',
];
standardEditorsRegistry.setInit(() =>
    EDITOR_IDS.map((id) => ({ id, name: id, editor: () => null }) as unknown as StandardEditorsRegistryItem),
);
