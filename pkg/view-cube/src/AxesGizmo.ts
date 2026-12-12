import { Quaternion, Vector2, Vector3 } from 'three';

type RGB = readonly [number, number, number];

const BLACK: RGB = [0, 0, 0];
const WHITE: RGB = [255, 255, 255];

// Negative bubbles are filled with their axis color blended into this dark base. The fill is
// opaque so a negative bubble facing the viewer covers the bubble and lines behind it.
const NEGATIVE_BASE: RGB = [24, 26, 29];
const NEGATIVE_FILL = 0.35;

// Axis colors from Blender's default theme.
const AXES: ReadonlyArray<readonly [string, RGB, Vector3]> = [
    ['X', [255, 51, 82], new Vector3(1, 0, 0)],
    ['Y', [139, 220, 0], new Vector3(0, 1, 0)],
    ['Z', [40, 144, 255], new Vector3(0, 0, 1)],
];

// Proportions follow Blender's navigation gizmo: each bubble's radius is a fifth of the gizmo
// radius and its center sits at the remaining four fifths, so the bubbles touch the edge of
// the hover backdrop.
const BUBBLE_SIZE = 0.2;
const LINE_WIDTH = 2;
const RING_WIDTH = 1.5;
const BACKDROP_COLOR = 'rgba(255, 255, 255, 0.15)';
const LABEL_COLOR = 'rgba(0, 0, 0, 0.85)';
const NEGATIVE_LABEL_COLOR = 'rgba(255, 255, 255, 0.9)';

// A negative bubble pointing at the viewer within this angle is labeled, since it names the
// view, e.g. "-X" when looking down the X axis from its negative side.
const FACING_DEPTH = Math.cos(10 * Math.PI / 180);
const FONT_FAMILY = "'Inter', 'Roboto', Arial, Helvetica, sans-serif";

function mix(a: RGB, b: RGB, t: number): RGB {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function css([r, g, b]: RGB, alpha = 1): string {
    return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${alpha})`;
}

/**
 * One end of an axis, drawn as a bubble.
 */
export interface AxisBubble {
    /** Label of the axis end, e.g. "X" or "-X". */
    readonly label: string;
    /** True for the positive end of the axis, which is drawn with a line and a label. */
    readonly positive: boolean;
    readonly color: RGB;
    /** Unit direction of the axis end in the gizmo frame. */
    readonly direction: Vector3;
    /** `direction` rotated into world space by the gizmo orientation. Set by `render`. */
    readonly worldDirection: Vector3;
    /** Position of the bubble center in CSS pixels from the top left of the canvas. Set by `render`. */
    x: number;
    y: number;
    /** View-space depth of the direction: 1 points at the viewer, -1 points away. Set by `render`. */
    depth: number;
}

/**
 * Draws the XYZ axes into a 2D canvas in the style of Blender's navigation gizmo: the positive
 * axes are lines ending in labeled bubbles, the negative axes are outlined bubbles, and a
 * backdrop and a highlight on the bubble under the pointer appear on hover.
 */
export class AxesGizmo {
    readonly domElement: HTMLCanvasElement;

    /** Width and height of the canvas in CSS pixels. */
    readonly size: number;

    /** Radius of the gizmo (and hover backdrop) in CSS pixels. */
    readonly radius: number;

    /** Rotation from the gizmo frame into world space. */
    readonly orientation = new Quaternion();

    /** Pointer position in CSS pixels relative to the canvas, or null if it is not over the canvas. */
    pointer: Vector2 | null = null;

    /** The bubbles, sorted back to front by the last `render`. */
    readonly bubbles: AxisBubble[] = [];

    /** The bubble under the pointer as of the last `render`. */
    hovered: AxisBubble | null = null;

    private readonly context: CanvasRenderingContext2D | null;
    private readonly viewInverse = new Quaternion();
    private readonly viewDirection = new Vector3();

    constructor(size: number) {
        this.size = size;
        this.radius = size * 0.4;

        const canvas = document.createElement('canvas');
        canvas.style.display = 'block';
        canvas.style.width = `${size}px`;
        canvas.style.height = `${size}px`;
        this.domElement = canvas;
        this.context = canvas.getContext('2d');

        for (const [label, color, direction] of AXES) {
            this.bubbles.push(
                { label, positive: true, color, direction, worldDirection: new Vector3(), x: 0, y: 0, depth: 0 },
                {
                    label: `-${label}`, positive: false, color, direction: direction.clone().negate(),
                    worldDirection: new Vector3(), x: 0, y: 0, depth: 0,
                },
            );
        }
    }

    /**
     * Returns the bubble nearest the viewer that contains the given point in CSS pixels
     * relative to the canvas, as laid out by the last `render`.
     */
    pick(x: number, y: number): AxisBubble | null {
        const r = this.radius * BUBBLE_SIZE;
        for (let i = this.bubbles.length - 1; i >= 0; i--) {
            const bubble = this.bubbles[i];
            if ((bubble.x - x) ** 2 + (bubble.y - y) ** 2 <= r * r) {
                return bubble;
            }
        }
        return null;
    }

    /**
     * Lays the axes out as seen by a camera with the given world rotation and draws them.
     */
    render(cameraQuaternion: Quaternion) {
        const center = this.size / 2;
        const axisLength = this.radius * (1 - BUBBLE_SIZE);
        const bubbleRadius = this.radius * BUBBLE_SIZE;

        this.viewInverse.copy(cameraQuaternion).invert();
        for (const bubble of this.bubbles) {
            bubble.worldDirection.copy(bubble.direction).applyQuaternion(this.orientation);
            this.viewDirection.copy(bubble.worldDirection).applyQuaternion(this.viewInverse);
            bubble.x = center + this.viewDirection.x * axisLength;
            bubble.y = center - this.viewDirection.y * axisLength;
            bubble.depth = this.viewDirection.z;
        }
        this.bubbles.sort((a, b) => a.depth - b.depth);

        const { pointer } = this;
        this.hovered = pointer ? this.pick(pointer.x, pointer.y) : null;
        this.domElement.style.cursor = this.hovered ? 'pointer' : '';

        const ctx = this.context;
        if (!ctx) {
            return;
        }

        const canvas = this.domElement;
        const pixelRatio = window.devicePixelRatio || 1;
        const pixels = Math.round(this.size * pixelRatio);
        if (canvas.width !== pixels || canvas.height !== pixels) {
            canvas.width = pixels;
            canvas.height = pixels;
        }
        ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
        ctx.clearRect(0, 0, this.size, this.size);

        if (pointer && (pointer.x - center) ** 2 + (pointer.y - center) ** 2 <= this.radius ** 2) {
            ctx.beginPath();
            ctx.arc(center, center, this.radius, 0, 2 * Math.PI);
            ctx.fillStyle = BACKDROP_COLOR;
            ctx.fill();
        }

        ctx.lineCap = 'round';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // back to front, so nearer bubbles cover farther ones
        for (const bubble of this.bubbles) {
            const highlighted = bubble === this.hovered;

            // darken the axes that point away from the viewer
            let color = mix(bubble.color, BLACK, 0.4 * (1 - bubble.depth) / 2);
            if (highlighted) {
                color = mix(color, WHITE, 0.45);
            }

            if (bubble.positive) {
                ctx.beginPath();
                ctx.moveTo(center, center);
                ctx.lineTo(bubble.x, bubble.y);
                ctx.lineWidth = LINE_WIDTH;
                ctx.strokeStyle = css(color);
                ctx.stroke();

                ctx.beginPath();
                ctx.arc(bubble.x, bubble.y, bubbleRadius, 0, 2 * Math.PI);
                ctx.fillStyle = css(color);
                ctx.fill();
            } else {
                ctx.beginPath();
                ctx.arc(bubble.x, bubble.y, bubbleRadius - RING_WIDTH / 2, 0, 2 * Math.PI);
                ctx.fillStyle = css(highlighted ? color : mix(NEGATIVE_BASE, color, NEGATIVE_FILL));
                ctx.fill();
                ctx.lineWidth = RING_WIDTH;
                ctx.strokeStyle = css(color);
                ctx.stroke();
            }

            // like Blender, label the negative axes only on hover, or when looking down them
            if (bubble.positive || highlighted || bubble.depth > FACING_DEPTH) {
                const fontSize = Math.round(bubbleRadius * (bubble.positive ? 1.1 : 0.95));
                ctx.font = `bold ${fontSize}px ${FONT_FAMILY}`;
                ctx.fillStyle = bubble.positive || highlighted ? LABEL_COLOR : NEGATIVE_LABEL_COLOR;
                ctx.fillText(bubble.label, bubble.x, bubble.y + 0.5);
            }
        }
    }
}
