import { FC, useCallback } from "react";
import { PanelOptionsEditorBuilder } from "@grafana/data";

import { Annotation } from "@gov.nasa.jpl.honeycomb/core";
import { AnnotationComponentProps } from "@gov.nasa.jpl.honeycomb/ui";

import { OptionsBuilderEditor } from "../../editors/OptionsBuilderEditor.js";

/**
 * A widget that edits annotation options with a panel options builder. `build` runs on first
 * render, not at import: Grafana's standard editors (switches, sliders, colour pickers) are
 * registered only once Grafana is running.
 */
export function widgetFromBuilder<
    T extends Record<string, any>
>(build: (builder: PanelOptionsEditorBuilder<T>) => void): FC<AnnotationComponentProps<
    Annotation<any, T>
>> {
    let builder: PanelOptionsEditorBuilder<T> | undefined;
    return function BuilderWidget({ options, setOptions }) {
        if (!builder) {
            builder = new PanelOptionsEditorBuilder<T>();
            build(builder);
        }
        const onChange = useCallback((diff: Partial<T>) => {
            setOptions({
                ...options,
                ...diff
            });
        }, [setOptions, options]);

        return (
            <OptionsBuilderEditor
                builder={builder}
                value={options}
                onChange={onChange}
                parentOptions={null}
            />
        );
    };
}
