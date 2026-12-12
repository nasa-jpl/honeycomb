import React from 'react';
import * as rjsf from "@rjsf/utils";

import { Field, Stack } from '@grafana/ui';
import { FormLabel } from '../common/utils.js';

export default function ArrayFieldTemplate({
    canAdd,
    disabled,
    uiSchema,
    items,
    onAddClick,
    readonly,
    registry,
    schema,
    title,
    fieldPathId,
}: rjsf.ArrayFieldTemplateProps) {
    // Button templates are not overridden in the uiSchema
    const {
        ButtonTemplates: { AddButton },
    } = registry.templates;

    return (
        <>
            <Field id={fieldPathId.$id} label={<FormLabel
                schema={schema}
                uiSchema={uiSchema}
                registry={registry}
                title={title}
            />}>
                <React.Fragment>
                    {items}
                </React.Fragment>
            </Field>
            <Field>
                <Stack direction="row" gap={1}>
                    {canAdd && <AddButton
                        key={0}
                        onClick={onAddClick}
                        disabled={disabled || readonly}
                        uiSchema={uiSchema}
                        registry={registry}
                    />}
                </Stack>
            </Field>
        </>
    );
}
