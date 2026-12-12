import * as rjsf from "@rjsf/utils";
import { Field, Stack } from '@grafana/ui';

export default function ArrayFieldItemTemplate({
    children,
    buttonsProps,
    registry,
    uiSchema,
}: rjsf.ArrayFieldItemTemplateProps) {
    const { hasMoveUp, hasMoveDown, hasRemove, onMoveUpItem, onMoveDownItem, onRemoveItem } = buttonsProps;
    const {
        ButtonTemplates: {
            MoveUpButton,
            MoveDownButton,
            RemoveButton,
        }
    } = registry.templates;

    return (
        <Field label={<Stack direction="row" gap={1}>
            <div style={{ flex: 1 }} />
            {hasMoveUp && <MoveUpButton onClick={onMoveUpItem} registry={registry} uiSchema={uiSchema} />}
            {hasMoveDown && <MoveDownButton onClick={onMoveDownItem} registry={registry} uiSchema={uiSchema} />}
            {hasRemove && <RemoveButton onClick={onRemoveItem} registry={registry} uiSchema={uiSchema} />}
        </Stack>}>
            <>{children}</>
        </Field>
    );
}
