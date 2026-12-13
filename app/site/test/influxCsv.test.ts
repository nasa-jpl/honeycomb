import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { constantsFrame, parseInfluxCsv, timeExtent } from '../src/grafana/influxCsv';

// The module only uses FieldType's values from @grafana/data, whose CommonJS build needs
// ESM-only d3 packages under Jest; the enum is all these tests need from it.
jest.mock('@grafana/data', () => ({ FieldType: { time: 'time', number: 'number' } }));
const FieldType = { time: 'time', number: 'number' };

/**
 * The display name Grafana gives a `Value` field with labels, when the labels differ only in
 * more than one key (getFieldDisplayName in @grafana/data): `{k1="v1", k2="v2"}`, keys sorted.
 * The Honeycomb panel finds the dashboard's fields by this name.
 */
function displayName(labels: Record<string, string>) {
    return `{${Object.keys(labels).sort().map((k) => `${k}="${labels[k]}"`).join(', ')}}`;
}

const DRIVE = readFileSync(join(__dirname, '../../grafana/dev/data/drive.csv'), 'utf8');
const DASHBOARD = JSON.parse(readFileSync(join(__dirname, '../../grafana/provisioning/dashboards/dashboard-geotiff.json'), 'utf8'));

describe('parseInfluxCsv', () => {
    const frames = parseInfluxCsv(DRIVE, { keepLabels: ['name', 'source'] });

    it('returns one frame per series with a time and a labelled value field', () => {
        expect(frames).toHaveLength(7);
        for (const frame of frames) {
            const [time, value] = frame.fields;
            expect(time.type).toBe(FieldType.time);
            expect(value.type).toBe(FieldType.number);
            expect(value.labels).toEqual({ name: expect.stringMatching(/^pose_/), source: 'rover' });
            expect(time.values).toHaveLength(3001);
            expect(frame.length).toBe(3001);
        }
    });

    it('parses times and values', () => {
        const x = frames.find((f) => f.fields[1].labels?.name === 'pose_position_X')!;
        expect(x.fields[0].values[0]).toBe(Date.parse('2025-07-02T21:34:29.616Z'));
        expect(x.fields[1].values[0]).toBeCloseTo(0.003333125163353621, 12);
    });

    it('makes every field the dashboard binds findable by its display name', () => {
        const fields = new Set<string>();
        JSON.stringify(DASHBOARD.panels[0].options, (key, value) => {
            if (key === 'field' && typeof value === 'string' && value.startsWith('{')) {
                fields.add(value);
            }
            return value;
        });
        expect(fields.size).toBeGreaterThan(0);

        const names = new Set(frames.map((frame) => displayName(frame.fields[1].labels!)));
        for (const name of fields) {
            expect([name, names.has(name)]).toEqual([name, true]);
        }
    });

    it('takes the group columns as labels when keepLabels is not given', () => {
        const [frame] = parseInfluxCsv(DRIVE);
        expect(Object.keys(frame.fields[1].labels!).sort()).toEqual(['component', 'id', 'name', 'source']);
    });

    it('returns the time extent of the frames', () => {
        expect(timeExtent(frames)).toEqual([
            Date.parse('2025-07-02T21:34:29.616Z'),
            Date.parse('2025-07-02T21:39:29.616Z'),
        ]);
    });
});

describe('constantsFrame', () => {
    it('parses a TestData csv_content query', () => {
        const frame = constantsFrame('Time,always_safe_rover_footprint_radius,robot_radius_m\n0,0.25,0.525\n');
        expect(frame.fields.map((f) => [f.name, f.type, f.values])).toEqual([
            ['Time', FieldType.time, [0]],
            ['always_safe_rover_footprint_radius', FieldType.number, [0.25]],
            ['robot_radius_m', FieldType.number, [0.525]],
        ]);
    });
});
