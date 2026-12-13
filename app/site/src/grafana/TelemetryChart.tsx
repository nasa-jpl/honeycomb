import { useEffect, useRef } from 'react';
import uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';

import { DataHoverEvent, type DataFrame, type EventBus } from '@grafana/data';

export interface ChartSeries {
    /** Display name in the legend and tooltip. */
    label: string;
    /** Matches the frame whose Value field has these labels. */
    labels: Record<string, string>;
    /** CSS custom property holding the series color. */
    colorVar: string;
}

interface Props {
    frames: DataFrame[];
    series: ChartSeries[];
    width: number;
    height: number;
    eventBus: EventBus;
    unit: string;
}

function valuesOf(frames: DataFrame[], labels: Record<string, string>) {
    for (const frame of frames) {
        const value = frame.fields[1];
        const fieldLabels = value?.labels ?? {};
        if (Object.entries(labels).every(([k, v]) => fieldLabels[k] === v)) {
            return { times: frame.fields[0].values as number[], values: value.values as number[] };
        }
    }
    return null;
}

function cssVar(el: Element, name: string) {
    return getComputedStyle(el).getPropertyValue(name).trim();
}

/** HH:mm:ss in local time, as the panel's player bar shows it. */
function clock(seconds: number, withSeconds = true) {
    const d = new Date(seconds * 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(d.getHours())}:${pad(d.getMinutes())}${withSeconds ? `:${pad(d.getSeconds())}` : ''}`;
}

/**
 * A line chart of a few drive channels, following the Honeycomb panel's playback time the
 * way a Grafana time series panel does: both share the dashboard's event bus, the panel
 * publishes a DataHoverEvent with the current time and the chart draws its cursor there.
 */
export function TelemetryChart({ frames, series, width, height, eventBus, unit }: Props) {
    const root = useRef<HTMLDivElement>(null);
    const plot = useRef<uPlot | null>(null);

    useEffect(() => {
        const el = root.current;
        if (!el) {
            return;
        }

        const columns = series.map((s) => valuesOf(frames, s.labels));
        const base = columns.find(Boolean);
        if (!base) {
            return;
        }
        const data: uPlot.AlignedData = [
            base.times.map((t) => t / 1000),
            ...columns.map((c) => c?.values ?? []),
        ];

        const grid = cssVar(el, '--chart-grid');
        const axis = { stroke: cssVar(el, '--text-secondary'), grid: { stroke: grid, width: 1 }, ticks: { stroke: grid, width: 1 } };
        const tooltip = document.createElement('div');
        tooltip.className = 'chart-tooltip';

        const opts: uPlot.Options = {
            width,
            height,
            padding: [12, 8, 0, 0],
            legend: { show: false },
            cursor: {
                drag: { x: false, y: false },
                points: { size: 8, width: 2, stroke: cssVar(el, '--surface-1') },
                y: false,
            },
            scales: { x: { time: true } },
            axes: [
                { ...axis, space: 70, values: (_u, ticks) => ticks.map((v) => clock(v, false)) },
                { ...axis, size: 60, values: (_u, ticks) => ticks.map((v) => `${v} ${unit}`) },
            ],
            series: [
                {},
                ...series.map((s) => ({
                    label: s.label,
                    stroke: cssVar(el, s.colorVar),
                    width: 2,
                    points: { show: false },
                })),
            ],
            hooks: {
                init: [(u) => u.over.appendChild(tooltip)],
                setCursor: [
                    (u) => {
                        const i = u.cursor.idx;
                        if (i == null || u.cursor.left == null || u.cursor.left < 0) {
                            tooltip.style.display = 'none';
                            return;
                        }
                        tooltip.replaceChildren();
                        const head = document.createElement('div');
                        head.className = 'chart-tooltip-time';
                        head.textContent = clock(u.data[0][i] as number);
                        tooltip.appendChild(head);
                        series.forEach((s, k) => {
                            const row = document.createElement('div');
                            row.className = 'chart-tooltip-row';
                            const swatch = document.createElement('span');
                            swatch.className = 'swatch';
                            swatch.style.background = `var(${s.colorVar})`;
                            const name = document.createElement('span');
                            name.textContent = s.label;
                            const value = document.createElement('b');
                            const v = u.data[k + 1][i];
                            value.textContent = v == null ? '-' : `${(v as number).toFixed(2)} ${unit}`;
                            row.append(swatch, name, value);
                            tooltip.appendChild(row);
                        });
                        const left = u.cursor.left;
                        const flip = left > u.over.clientWidth / 2;
                        tooltip.style.display = 'block';
                        tooltip.style.left = flip ? '' : `${left + 12}px`;
                        tooltip.style.right = flip ? `${u.over.clientWidth - left + 12}px` : '';
                    },
                ],
            },
        };

        plot.current = new uPlot(opts, data, el);
        return () => {
            plot.current?.destroy();
            plot.current = null;
        };
        // Recreate on data or size changes only; colors are read once from CSS.
    }, [frames, series, width, height, unit]);

    // Follow the panel's playback time, as a Grafana time series panel does with a shared
    // crosshair. Hovering the chart itself takes precedence.
    useEffect(() => {
        const sub = eventBus.getStream(DataHoverEvent).subscribe((event) => {
            const u = plot.current;
            const time = event.payload.point?.time;
            if (!u || typeof time !== 'number' || u.over.matches(':hover')) {
                return;
            }
            const left = u.valToPos(time / 1000, 'x');
            if (left >= 0 && left <= u.over.clientWidth) {
                u.setCursor({ left, top: u.over.clientHeight / 2 }, false);
            }
        });
        return () => sub.unsubscribe();
    }, [eventBus]);

    return <div ref={root} className="telemetry-chart" />;
}
