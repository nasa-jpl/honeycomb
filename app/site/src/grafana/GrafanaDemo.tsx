import { useEffect, useMemo, useRef, useState } from 'react';

import {
    EventBusSrv,
    LoadingState,
    makeTimeRange,
    dateTime,
    type DataFrame,
    type PanelData,
} from '@grafana/data';
import { PanelChrome, PanelContextProvider, RadioButtonGroup } from '@grafana/ui';

import {
    createHoneycombConfig,
    HoneycombPanel,
    type HoneycombPanelOptions,
} from '@gov.nasa.jpl.honeycomb/grafana';

import { constantsFrame, parseInfluxCsv, timeExtent } from './influxCsv';
import { TelemetryChart, type ChartSeries } from './TelemetryChart';

// The stock panel config, as jpl-honeycomb-panel (app/grafana/src/module.tsx) builds it,
// plus a starting camera that frames the whole rover (the panel's default, (2, 2, 2), sits
// inside the Curiosity model's mast). The offset is in the dashboards' frame, where -Z is
// up; setup runs before the panel applies that, so it is applied here first. The camera
// then follows the rover.
const config = createHoneycombConfig({
    setup: (viewer) => {
        viewer.world.setUpDirection('-Z');
        viewer.getCamera().position.set(-5, -3, -3.5).applyMatrix4(viewer.world.matrixWorld);
        viewer.controls.update();
        viewer.dirty = true;
    },
});

/** The two provisioned dashboards of app/grafana, by the label shown in the demo. */
const DASHBOARDS = [
    { value: 'geotiff', label: 'GeoTIFF terrain', file: 'dashboard-geotiff.json' },
    { value: 'log', label: 'Grid only', file: 'dashboard-log.json' },
] as const;
type DashboardId = (typeof DASHBOARDS)[number]['value'];

const POSITION_SERIES: ChartSeries[] = [
    { label: 'X', labels: { name: 'pose_position_X' }, colorVar: '--series-1' },
    { label: 'Y', labels: { name: 'pose_position_Y' }, colorVar: '--series-2' },
];

const DASHBOARD_ASSETS = './public/plugins/jpl-honeycomb-panel/demo-assets/';

interface Dashboard {
    options: HoneycombPanelOptions;
    constants: DataFrame;
}

/**
 * Reads a provisioned dashboard and returns its Honeycomb panel's options and the
 * TestData constants query. Asset paths in the dashboard point at Grafana's plugin
 * directory; here they resolve to the site's own copy of app/grafana/demo-assets.
 */
async function loadDashboard(base: string, file: string): Promise<Dashboard> {
    const json = await (await fetch(`${base}dashboards/${file}`)).json();
    const panel = json.panels.find((p: { type: string }) => p.type === 'jpl-honeycomb-panel');
    const text = JSON.stringify(panel.options).split(DASHBOARD_ASSETS).join(`${base}demo-assets/`);
    const csv = panel.targets.find((t: { scenarioId?: string }) => t.scenarioId === 'csv_content');
    return {
        options: JSON.parse(text),
        constants: constantsFrame(csv?.csvContent ?? 'Time\n0\n', csv?.refId ?? 'A'),
    };
}

function useSize<T extends HTMLElement>() {
    const ref = useRef<T>(null);
    const [size, setSize] = useState({ width: 0, height: 0 });
    useEffect(() => {
        const el = ref.current;
        if (!el) {
            return;
        }
        const observer = new ResizeObserver(([entry]) => {
            const { width, height } = entry.contentRect;
            setSize({ width: Math.floor(width), height: Math.floor(height) });
        });
        observer.observe(el);
        return () => observer.disconnect();
    }, []);
    return [ref, size] as const;
}

/**
 * The Honeycomb Grafana panel running outside Grafana: the same `HoneycombPanel` the
 * jpl-honeycomb-panel plugin renders, given the props Grafana would pass it for the
 * development dashboards in app/grafana/provisioning, with the drive that
 * app/grafana/dev loads into InfluxDB parsed into the frames the InfluxDB data source
 * returns. A chart on the same event bus follows the playback time, as Grafana's time
 * series panel does on those dashboards.
 */
export function GrafanaDemo({ base }: { base: string }) {
    const [dashboardId, setDashboardId] = useState<DashboardId>('geotiff');
    const [dashboards, setDashboards] = useState<Partial<Record<DashboardId, Dashboard>>>({});
    const [kinematics, setKinematics] = useState<DataFrame[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const eventBus = useMemo(() => new EventBusSrv(), []);
    const panelContext = useMemo(() => ({ eventsScope: 'global', eventBus }), [eventBus]);
    const [panelRef, panelSize] = useSize<HTMLDivElement>();
    const [chartRef, chartSize] = useSize<HTMLDivElement>();

    useEffect(() => {
        fetch(`${base}data/drive.csv`)
            .then((r) => r.text())
            // The dashboard query keeps the name and source columns: those become the labels.
            .then((text) => setKinematics(parseInfluxCsv(text, { keepLabels: ['name', 'source'] })))
            .catch((e) => setError(`Could not load the drive data: ${e}`));
    }, [base]);

    // Both dashboards up front: switching must not pass through a state without data, or the
    // panel would unmount (its viewer is not disposed on unmount) and playback restart.
    useEffect(() => {
        Promise.all(DASHBOARDS.map(async ({ value, file }) => [value, await loadDashboard(base, file)] as const))
            .then((entries) => setDashboards(Object.fromEntries(entries)))
            .catch((e) => setError(`Could not load the dashboards: ${e}`));
    }, [base]);

    const dashboard = dashboards[dashboardId];
    const [options, setOptions] = useState<HoneycombPanelOptions | null>(null);
    useEffect(() => setOptions(dashboard?.options ?? null), [dashboard]);

    // The dashboard's time range is the drive's extent, as the provisioned dashboards set it.
    const timeRange = useMemo(() => {
        if (!kinematics) {
            return null;
        }
        const [from, to] = timeExtent(kinematics);
        return makeTimeRange(dateTime(from), dateTime(to));
    }, [kinematics]);

    const data = useMemo<PanelData | null>(() => {
        if (!kinematics || !dashboard || !timeRange) {
            return null;
        }
        return {
            state: LoadingState.Done,
            series: [...kinematics, dashboard.constants],
            timeRange,
        };
    }, [kinematics, dashboard, timeRange]);

    const chartFrames = useMemo(() => kinematics ?? [], [kinematics]);

    if (error) {
        return <div className="demo-error" role="alert">{error}</div>;
    }

    return (
        <PanelContextProvider value={panelContext}>
            <div className="demo-toolbar">
                <RadioButtonGroup
                    aria-label="Dashboard"
                    options={DASHBOARDS.map(({ value, label }) => ({ value, label }))}
                    value={dashboardId}
                    onChange={setDashboardId}
                />
                <span className="demo-hint">
                    Drag to orbit, right-drag to pan, scroll to zoom. The layers menu and the
                    playback speed are in the player bar.
                </span>
            </div>
            <div className="demo-grid">
                <div className="demo-cell demo-cell-3d" ref={panelRef}>
                    {panelSize.width > 0 && (
                        <PanelChrome title="Honeycomb (jpl-honeycomb-panel)" width={panelSize.width} height={panelSize.height}>
                            {(width, height) =>
                                data && options ? (
                                    // Not keyed by dashboard: switching passes new options, as
                                    // editing a dashboard does, and the scene loader adds or
                                    // removes the terrain.
                                    <HoneycombPanel
                                        config={config}
                                        id={1}
                                        title="Honeycomb"
                                        data={data}
                                        timeRange={data.timeRange}
                                        timeZone="utc"
                                        options={options}
                                        onOptionsChange={setOptions}
                                        fieldConfig={{ defaults: {}, overrides: [] }}
                                        onFieldConfigChange={() => {}}
                                        transparent={false}
                                        width={width}
                                        height={height}
                                        renderCounter={0}
                                        eventBus={eventBus}
                                        replaceVariables={(s) => s}
                                        onChangeTimeRange={() => {}}
                                    />
                                ) : (
                                    <div className="demo-loading">Loading drive data…</div>
                                )
                            }
                        </PanelChrome>
                    )}
                </div>
                <div className="demo-cell demo-cell-chart" ref={chartRef}>
                    {chartSize.width > 0 && (
                        <PanelChrome title="Rover position (time series)" width={chartSize.width} height={chartSize.height}>
                            {(width, height) => (
                                <div className="chart-wrap">
                                    <div className="chart-legend" aria-label="Legend">
                                        {POSITION_SERIES.map((s) => (
                                            <span key={s.label}>
                                                <span className="swatch" style={{ background: `var(${s.colorVar})` }} />
                                                {s.label}
                                            </span>
                                        ))}
                                    </div>
                                    <TelemetryChart
                                        frames={chartFrames}
                                        series={POSITION_SERIES}
                                        width={width}
                                        height={Math.max(height - 28, 80)}
                                        eventBus={eventBus}
                                        unit="m"
                                    />
                                </div>
                            )}
                        </PanelChrome>
                    )}
                </div>
            </div>
        </PanelContextProvider>
    );
}
