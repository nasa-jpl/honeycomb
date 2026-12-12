import { Euler, Quaternion } from 'three';
import { AxesGizmo } from '../src/AxesGizmo';

describe('AxesGizmo', () => {
    beforeEach(() => {
        // jsdom has no canvas implementation; layout and picking do not need one
        jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    const find = (gizmo: AxesGizmo, label: string) => gizmo.bubbles.find(b => b.label === label)!;

    it('lays the axes out as seen by the camera', () => {
        const gizmo = new AxesGizmo(100);
        // identity: camera looks down -Z with +Y up
        gizmo.render(new Quaternion());

        const x = find(gizmo, 'X');
        const y = find(gizmo, 'Y');
        const z = find(gizmo, 'Z');
        expect(x.x).toBeGreaterThan(50);
        expect(x.y).toBeCloseTo(50);
        expect(y.x).toBeCloseTo(50);
        expect(y.y).toBeLessThan(50);
        expect(z.x).toBeCloseTo(50);
        expect(z.y).toBeCloseTo(50);
        expect(z.depth).toBeCloseTo(1);
        expect(find(gizmo, '-Z').depth).toBeCloseTo(-1);

        // sorted back to front
        const depths = gizmo.bubbles.map(b => b.depth);
        expect(depths).toEqual([...depths].sort((a, b) => a - b));
    });

    it('picks the bubble nearest the viewer', () => {
        const gizmo = new AxesGizmo(100);
        gizmo.render(new Quaternion());

        // +Z and -Z overlap at the center; +Z faces the camera
        expect(gizmo.pick(50, 50)?.label).toBe('Z');
        const x = find(gizmo, 'X');
        expect(gizmo.pick(x.x, x.y)?.label).toBe('X');
        expect(gizmo.pick(0, 0)).toBeNull();
    });

    it('applies the orientation to the drawn and clicked directions', () => {
        const gizmo = new AxesGizmo(100);
        // a Z-up world, as set by World.setUpDirection('+Z')
        gizmo.orientation.setFromEuler(new Euler(-Math.PI / 2, 0, 0));
        gizmo.render(new Quaternion());

        const z = find(gizmo, 'Z');
        expect(z.y).toBeLessThan(50);
        expect(z.worldDirection.y).toBeCloseTo(1);
    });
});
