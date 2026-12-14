import { createContext, useContext, type ReactNode } from 'react';
import { PanelOptionsEditorBuilder } from '@grafana/data';
import { AnnotationRegistryItem, Registry } from '@gov.nasa.jpl.honeycomb/ui';
import type { LoadingManager } from '@gov.nasa.jpl.honeycomb/core';

import type { GrafanaHoneycombViewer } from './components/App.js';
import type { GrafanaHoneycombContextState } from './components/Context.js';
import type { WorldOptionDefaults } from './editors/WorldOptions.js';

import { coordinateFrameRegistration, coordinateFrameRegistrationOptions } from './honeycomb/annotations/CoordinateFrame.js';
import { costMapRegistration, costMapRegistrationOptions } from './honeycomb/annotations/CostMap.js';
import { debugRegistration, debugRegistrationOptions } from './honeycomb/annotations/Debug.js';
import { enavRegistration, enavRegistrationOptions } from './honeycomb/annotations/Enav.js';
import { heightMapRegistration, heightMapRegistrationOptions } from './honeycomb/annotations/HeightMap.js';
import { markerRegistration, markerRegistrationOptions } from './honeycomb/annotations/Marker.js';

/** The annotation types a Honeycomb panel offers, each with its options builder. */
export type AnnotationRegistry = Registry<AnnotationRegistryItem<any>, PanelOptionsEditorBuilder<any>>;

/** An annotation type: its registration and the function that adds its panel options. */
export type AnnotationRegistration = [AnnotationRegistryItem<any>, (builder: PanelOptionsEditorBuilder<any>) => void];

/** The annotation types Honeycomb ships (marker, cost map, height map, debug, ENav, coordinate frame). */
export function builtinAnnotations(): AnnotationRegistration[] {
    return [
        [markerRegistration, markerRegistrationOptions],
        [costMapRegistration, costMapRegistrationOptions],
        [heightMapRegistration, heightMapRegistrationOptions],
        [debugRegistration, debugRegistrationOptions],
        [enavRegistration, enavRegistrationOptions],
        [coordinateFrameRegistration, coordinateFrameRegistrationOptions],
    ];
}

/**
 * A registry of annotation types: the built-in ones (unless `builtins` is false) plus
 * `extra`, registered lazily on first use.
 */
export function createAnnotationRegistry(extra: AnnotationRegistration[] = [], { builtins = true } = {}): AnnotationRegistry {
    return new Registry<AnnotationRegistryItem<any>, PanelOptionsEditorBuilder<any>>(
        PanelOptionsEditorBuilder,
        () => [...(builtins ? builtinAnnotations() : []), ...extra],
    );
}

/**
 * Everything that varies between panels built on Honeycomb. One object is shared by the
 * panel component (`<HoneycombPanel config={...} />`) and the option editors
 * (`addHoneycombOptions(builder, config)`), so both see the same annotation types.
 */
export interface HoneycombConfig {
    /** The annotation types the scene editor offers and the panel can draw. */
    annotations: AnnotationRegistry;

    /**
     * Called once per panel instance after the viewer and the built-in drivers and animators
     * exist: add drivers, animators or scene objects here. The returned function, if any,
     * runs when the panel unmounts.
     */
    setup?: (viewer: GrafanaHoneycombViewer, context: HoneycombSetupContext) => void | (() => void);

    /** Rendered inside the viewer's React tree, so it can use `useHoneycomb()` and `useGrafanaHoneycomb()`. */
    children?: ReactNode;

    /**
     * Defaults of the world options for new panels, e.g. `{ up: '+Z' }` for a scene whose
     * frame is +Z up. Unset keys keep Honeycomb's defaults (`up: '-Z'`).
     */
    worldDefaults?: Partial<WorldOptionDefaults>;
}

export interface HoneycombSetupContext extends GrafanaHoneycombContextState {
    manager: LoadingManager;
}

/** A config with the built-in annotation types. */
export function createHoneycombConfig(partial: Partial<HoneycombConfig> = {}): HoneycombConfig {
    return { ...partial, annotations: partial.annotations ?? createAnnotationRegistry() };
}

export const HoneycombConfigContext = createContext<HoneycombConfig | undefined>(undefined);

/** The config of the enclosing HoneycombPanel. */
export function useHoneycombConfig(): HoneycombConfig {
    const config = useContext(HoneycombConfigContext);
    if (!config) {
        throw new Error('useHoneycombConfig: no HoneycombPanel config in scope');
    }
    return config;
}

/** The config the option editors were registered with (passed as the editor's `settings`). */
export interface HoneycombEditorSettings {
    honeycomb: HoneycombConfig;
}
