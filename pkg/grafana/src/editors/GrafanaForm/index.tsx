import { withTheme, type ThemeProps } from '@rjsf/core';

import { CheckboxWidget } from './widgets/CheckboxWidget.js';
import { SelectWidget } from './widgets/SelectWidget.js';
import { TextareaWidget } from './widgets/TextareaWidget.js';

// import ArrayField from './fields/ArrayField';
// import ArraySchemaField from './fields/ArraySchemaField';
// import DescriptionField from './templates/DescriptionField';
// import GridField from './fields/GridField';
// import ObjectField from './fields/ObjectField';

import ArrayFieldItemTemplate from './templates/ArrayFieldItemTemplate.js';
import ArrayFieldTemplate from './templates/ArrayFieldTemplate.js';
import BaseInputTemplate from './templates/BaseInputTemplate.js';
import ObjectFieldTemplate from './templates/ObjectFieldTemplate.js';
import FieldTemplate from './templates/FieldTemplate.js';
import EmptyComponent from './EmptyComponent.js';

import { AddButton, MoveDownButton, MoveUpButton, RemoveButton } from './templates/ButtonTemplates.js';

// import "./index.scss";

export const VSCodeTheme: ThemeProps = {
    widgets: {
        CheckboxWidget,
        SelectWidget,
        TextareaWidget,
        // TextWidget,
    },
    templates: {
        FieldTemplate,
        ArrayFieldItemTemplate,
        ArrayFieldTemplate,
        ObjectFieldTemplate,
        BaseInputTemplate,
        ErrorListTemplate: EmptyComponent,

        ButtonTemplates: {
            AddButton,
            MoveDownButton,
            MoveUpButton,
            RemoveButton,
            SubmitButton: EmptyComponent
        }
    }
};

const GrafanaForm = withTheme(VSCodeTheme);
export default GrafanaForm;
