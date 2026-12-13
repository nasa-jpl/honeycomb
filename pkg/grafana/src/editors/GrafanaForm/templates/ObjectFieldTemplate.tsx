import { useMemo } from 'react';
import {
    type ObjectFieldTemplatePropertyType,
    type ObjectFieldTemplateProps,
    canExpand,
    getUiOptions,
} from '@rjsf/utils';
import { Box, Field, Stack } from '@grafana/ui';
import { FormLabel } from '../common/utils.js';
import { CategoryContext } from '../common/context.js';

/** The `ObjectFieldTemplate` is the template to use to render all the inner properties of an object along with the
 * title and description if available. If the object is expandable, then an `AddButton` is also rendered after all
 * the properties.
 *
 * @param props - The `ObjectFieldTemplateProps` for this component
 */
export default function ObjectFieldTemplate(
    props: ObjectFieldTemplateProps
) {
    const {
        disabled,
        formData,
        fieldPathId,
        onAddProperty,
        properties,
        readonly,
        registry,
        schema,
        title,
        uiSchema,
    } = props;

    // Button templates are not overridden in the uiSchema
    const {
        ButtonTemplates: { AddButton },
    } = registry.templates;

    const uiOptions = getUiOptions(uiSchema, registry.globalUiOptions);
    const description = (uiOptions.description ?? props.schema.description ?? schema.description);

    const category = useMemo(() => [title], [title]);

    // Don't dump an empty title bar
    if (!title && !description && !canExpand(schema, uiSchema, formData)) {
        return properties.map((prop: ObjectFieldTemplatePropertyType) => prop.content);
    }

    return (
        <Field id={fieldPathId.$id}
            label={
                <Stack direction="row" justifyContent="space-between" gap={1}>
                    <FormLabel
                        schema={schema}
                        uiSchema={uiSchema}
                        registry={registry}
                        title={title}
                    />
                    {canExpand(schema, uiSchema, formData) && <AddButton
                        key={0}
                        onClick={onAddProperty}
                        disabled={disabled || readonly}
                        uiSchema={uiSchema}
                        registry={registry}
                    />}
                </Stack>
            }
        >
            <CategoryContext.Provider value={category}>
                <Box paddingTop={properties.length > 0 ? 2 : 0}>
                    {properties.map((prop: ObjectFieldTemplatePropertyType) => prop.content)}
                </Box>
            </CategoryContext.Provider>
        </Field>
    );
}
