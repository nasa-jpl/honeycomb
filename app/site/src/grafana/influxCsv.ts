import { FieldType, type DataFrame, type Labels } from '@grafana/data';

/**
 * Parses an InfluxDB annotated CSV export (the format of app/grafana/dev/data/drive.csv)
 * into the DataFrames Grafana's InfluxDB (Flux) data source returns for it: one frame per
 * series, a `Time` field and a `Value` field whose labels are the series' group columns.
 *
 * The Honeycomb panel matches fields by display name, which Grafana derives from these
 * labels (`{name="pose_position_X", source="rover"}`), so the demo dashboards' options work
 * on these frames unchanged.
 *
 * `keepLabels` limits the labels to the given columns, the way a Flux `keep()` does in the
 * dashboard queries; by default every string group column becomes a label.
 */
export function parseInfluxCsv(text: string, { keepLabels }: { keepLabels?: string[] } = {}): DataFrame[] {
    const series = new Map<string, { labels: Labels; times: number[]; values: number[] }>();

    let header: string[] | null = null;
    let group: boolean[] = [];
    for (const line of text.split(/\r?\n/)) {
        if (!line) {
            header = null;
            continue;
        }
        const cells = line.split(',');
        if (cells[0] === '#group') {
            group = cells.slice(1).map((c) => c === 'true');
            continue;
        }
        if (cells[0].startsWith('#')) {
            continue;
        }
        if (!header) {
            header = cells.slice(1);
            continue;
        }

        const row = cells.slice(1);
        const labels: Labels = {};
        for (let i = 0; i < header.length; i++) {
            const column = header[i];
            const isLabel = keepLabels
                ? keepLabels.includes(column)
                : group[i] && !column.startsWith('_') && column !== 'table' && column !== 'result';
            if (isLabel) {
                labels[column] = row[i];
            }
        }
        const key = JSON.stringify(Object.entries(labels).sort());
        let entry = series.get(key);
        if (!entry) {
            entry = { labels, times: [], values: [] };
            series.set(key, entry);
        }
        entry.times.push(Date.parse(row[header.indexOf('_time')]));
        entry.values.push(Number(row[header.indexOf('_value')]));
    }

    return [...series.values()].map(({ labels, times, values }) => ({
        refId: 'Kinematics',
        length: times.length,
        fields: [
            { name: 'Time', type: FieldType.time, config: {}, values: times },
            { name: 'Value', type: FieldType.number, config: {}, values, labels },
        ],
    }));
}

/**
 * A one-row frame of constants, as the Grafana TestData data source returns for a
 * `csv_content` query (the demo dashboards use one for the safe-zone radii). The header
 * row names the fields; the first column is the time.
 */
export function constantsFrame(csv: string, refId = 'A'): DataFrame {
    const [header, ...rows] = csv.trim().split(/\r?\n/).map((l) => l.split(','));
    return {
        refId,
        length: rows.length,
        fields: header.map((name, i) => ({
            name,
            type: i === 0 ? FieldType.time : FieldType.number,
            config: {},
            values: rows.map((r) => Number(r[i])),
        })),
    };
}

/** The [first, last] time across the frames' time fields, in ms since the epoch. */
export function timeExtent(frames: DataFrame[]): [number, number] {
    let min = Infinity;
    let max = -Infinity;
    for (const frame of frames) {
        for (const field of frame.fields) {
            if (field.type === FieldType.time && field.values.length > 1) {
                min = Math.min(min, field.values[0]);
                max = Math.max(max, field.values[field.values.length - 1]);
            }
        }
    }
    return [min, max];
}
