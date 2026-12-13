// Must be first: sets up what the panel expects Grafana to have set up.
import { base } from './grafanaRuntime';

import { createRoot } from 'react-dom/client';
import { PortalContainer } from '@grafana/ui';

import { GrafanaDemo } from './GrafanaDemo';
import './grafana.css';

createRoot(document.getElementById('demo')!).render(
    <>
        <GrafanaDemo base={base} />
        {/* Where @grafana/ui renders menus and tooltips, as in Grafana. */}
        <PortalContainer />
    </>,
);
