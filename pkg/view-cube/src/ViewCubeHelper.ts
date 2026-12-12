import * as THREE from 'three';
import { AxesGizmo } from './AxesGizmo.js';

/* eslint-disable */
const tempVec = new THREE.Vector3();

export enum OrientationLerpType {
    SLERP = 'slerp',
    LOOKAT = 'lookat',
    LERP = 'lerp'
}

export enum RollButtonType {
    ALWAYS_ON = 'always_on', // always available (careful, doesn't immediately work with OrbitControls)
    ALWAYS_OFF = 'always_off', // hide always
    SHOW_DISABLED = 'show_disabled', // show but as disabled
    ONLY_AT_FACES = 'only_at_faces', // show disabled when not at a face
    ONLY_AT_TOP_OR_BOTTOM_FACES = 'only_at_top_or_bottom_faces' // show disabled when not at top/bottom faces
}

const VIEW_CUBE_CANVAS_SIZE = 135;

// Clicking the axis the camera already looks down (within this angle) flips the view to the
// opposite side, like Blender, because that axis' bubble covers the bubble of its opposite.
const ALIGNED_ANGLE = THREE.MathUtils.degToRad(5);

/**
 * Class that renders the world axes, Blender style, for camera control manipulation.
 */
export default class ViewCubeHelper {
    // Original design led by Christiahn Roman <christiahn.roman@jpl.nasa.gov>
    // Original implementation led by Benjamin Nuernberger <benjamin.nuernberger@jpl.nasa.gov>
    // Made originally for ProtoSpace at JPL.

    // Note 1: if the view cube is positioned absolutely on top of another canvas
    // (whose dom element is called mainViewDomElement) and if that canvas needs
    // to receive mouse events as well, one can use the following to make
    // sure the mouse events are passed to that other canvas:
    //
    //   const viewCubeHelper = new ViewCubeHelper(...);
    //   viewCubeHelper.domElement.addEventListener('mouseup', e => {
    //     if (viewCubeHelper.hitFace) {
    //       // do nothing
    //     } else {
    //       mainViewDomElement.dispatchEvent(new MouseEvent(e.type, e));
    //     }
    //   }
    //
    // See also:
    // https://stackoverflow.com/questions/11974262/how-to-clone-or-re-dispatch-dom-events

    // Note 2: ViewCubeHelper currently lerps position and rotation of the camera.
    // This works for perspective cameras, but not for orthographic cameras. Handling
    // for orthographic cameras can be achieved via the callback functions onLerpStart(),
    // onLerping(), and onLerpFinished().

    /**
   * The camera to mirror the angle of and control the transformation of.
   * @member {Camera}
   */
    camera: THREE.Camera;

    /**
     * The dom element that the view cube is rendered to.
     * @member {Canvas}
     */
    domElement: HTMLElement;

    // callbacks
    /**
     * Called before initializing the lerp (before recording start/end poses)
     * supplies one boolean parameter: atTopOrBottomFace
     * @member {ViewCubeHelper~onLerpInitializeCallback}
     * @default null
     */
    onLerpInitialize?: (atTopOrBottomFace: boolean) => void;

    /**
     * Called after initializing the lerp (after recording start/end poses)
     * supplies no parameters
     * @member {ViewCubeHelper~voidCallback}
     * @default null
     */
    onLerpStart?: () => void;

    /**
     * Called each frame after we've done some lerping
     * supplies one parameter: the lerp factor (between 0 to 1)
     * @member {ViewCubeHelper~onLerpCallback}
     * @default null
     */
    onLerping?: (lerpFactor: number) => void;

    /**
     * Called after all lerping is finished
     * supplies no parameters
     * @member {ViewCubeHelper~voidCallback}
     * @default null
     */
    onLerpFinished?: () => void;

    /**
     * Function that can be used for applications to manually specify the orbit distance to use.
     * it's useful for if the camera is panning and we need to maintain a certain orbit distance
     * even though the actual distance to this.orbitCenter may be large/small due to panning.
     * @member {ViewCubeHelper~getOrbitDistanceCallback}
     * @default null
     */
    getOrbitDistance?: () => number;

    // application code can check this value to disable camera manipulation during lerps
    lerping: boolean = false;

    // by default, we orbit around the origin
    // TODO: organize this so that application code doesn't know about previousOrbitCenter
    orbitCenter: THREE.Vector3;
    private previousOrbitCenter: THREE.Vector3;

    // if true, we won't move the camera to this.defaultCameraDistance on each face click;
    // rather, we'll maintain the user's specified distance to the orbit center
    maintainDistanceToOrbitCenter: boolean = true;

    // if this.maintainDistanceToOrbitCenter === false, clicking on a face will
    // move the camera to this.defaultCameraDistance.
    // The default distance is really application dependent.
    defaultCameraDistance: number = 3.0;

    // if true, we'll never let lerping bring the camera below the default camera
    // distance to this.orbitCenter (given by this.defaultCameraDistance).
    enforceMinimumCameraDistance: boolean = true;

    // the type of lerping that should be applied to the camera's orientation
    // see notes in doLerp() for more details on lerp types
    orientationLerpType: OrientationLerpType = OrientationLerpType.LOOKAT;

    // set via setRollButtonType(), do not set directly
    rollButtonType: RollButtonType = RollButtonType.ONLY_AT_TOP_OR_BOTTOM_FACES;

    // these variables are for workarounds in the various orientation lerp types.
    private tempUseSlerp = false;
    private tempLerpUp = false;
    private tempDirectlyLerpPosition = false;

    // Some camera controls (e.g., OrbitControls) maintain a certain up
    // vector, whereas others (e.g., TrackballControls) actually modify
    // the up vector during interaction. this.resetCameraUpOnLerpFinished
    // can be used to facilitate whichever type of up-vector modification
    // is necessary.
    // set to true for OrbitControls
    // set to false for TrackballControls
    resetCameraUpOnLerpFinished = true;

    // UX optimization: in some instances, for ORIENTATION_LERP_TYPE.LOOKAT,
    // if we lerp the up-vector, there'll be some small swaying of the up
    // direction (e.g., the up-axis, if showing axes). Thus, we choose to only
    // temporarily lerp up in certain situations. However, it's easier to
    // always lerp-up for other camera controls (e.g., TrackballControls).
    // See also this.tempLerpUp.
    // set to false for OrbitControls
    // set to true for TrackballControls
    alwaysLerpUp = false;

    // for ViewCubeHelper.ORIENTATION_LERP_TYPE.LERP, we'll temporarily switch
    // to using slerps if the change in up-direction exceeds this.tempSlerpDegreeThreshold.
    //this.tempSlerpDegreeThreshold = 90; // use 29.0 if you want to slerp between bevel edges

    // how long the lerp should last
    lerpTime = 200.0; // 0.2 seconds

    // true if the user clicked on a face and subsequently only zoomed in/out or rolled the camera
    atFace = false;

    atTopOrBottomFace = false; // same as atFace but just for top or bottom faces
    onlyLerpingRoll = false; // true if we're only lerping camera roll (via the roll button)

    debug = false;

    private gizmo: AxesGizmo;
    private gizmoNeedsRender = true;
    private axesQuaternion = new THREE.Quaternion();
    private targetQuaternion = new THREE.Quaternion();
    private animationFrame = 0;

    private lerpCameraUp: THREE.Vector3;
    private lerpCameraBackward: THREE.Vector3;
    private lerpMatrixWorld: THREE.Matrix4;
    lerpCenter: THREE.Vector3;
    private lerpQuaternion: THREE.Quaternion;

    // set while lerping to the opposite side of the orbit center, see onClickFace()
    private flipping = false;
    private flipRotation = new THREE.Quaternion();
    private flipStartOffset = new THREE.Vector3();
    private flipCorrection = new THREE.Vector3();

    private viewCubeMouseDownPos?: THREE.Vector2;

    // true if the last left click landed on an axis bubble
    hitFace!: boolean;

    private startLerpDistance: number = 0;
    private cameraStartPosition!: THREE.Vector3;
    private cameraStartQuaternion!: THREE.Quaternion;
    private cameraStartUp!: THREE.Vector3;
    private cameraStartBackward!: THREE.Vector3;
    private cameraEndPosition!: THREE.Vector3;
    private cameraEndQuaternion!: THREE.Quaternion;
    private cameraEndUp!: THREE.Vector3;
    private cameraEndBackward!: THREE.Vector3;

    private lerpingToTopOrBottomFace: boolean = false;
    private finishedLerpOnThisFrame: boolean = false;
    private cameraStartLerpTime?: number;

    private rollButtonRect!: SVGRectElement;
    private svg!: SVGSVGElement;
    private path1!: SVGPathElement;
    private path2!: SVGPathElement;

    private rollButtonDisabled?: boolean;

    private tooltip!: HTMLElement;
    private svgEnabledAndHoveredOver!: boolean;
    private svgMouseEnterWhileLerping!: boolean;

    private svgMouseDownPos: THREE.Vector2 = new THREE.Vector2(0, 0);
    private readonly rollDisabledMsg = {
        [RollButtonType.ALWAYS_ON]: '',
        [RollButtonType.ALWAYS_OFF]: 'Disabled',
        [RollButtonType.SHOW_DISABLED]: 'Disabled',
        [RollButtonType.ONLY_AT_FACES]: 'Click on an axis to enable 90º roll button',
        [RollButtonType.ONLY_AT_TOP_OR_BOTTOM_FACES]: 'Click on the up or down axis to enable 90º roll button',
    };

    /**
     * @param {Camera} camera
     */
    constructor(camera: THREE.Camera) {
        this.camera = camera;

        this.orbitCenter = new THREE.Vector3();
        this.previousOrbitCenter = new THREE.Vector3();

        this.domElement = document.createElement('div');
        this.domElement.style.display = "inherit";

        this.gizmo = new AxesGizmo(VIEW_CUBE_CANVAS_SIZE);
        this.domElement.appendChild(this.gizmo.domElement);

        this.setupRollButton();

        // fields for render loop
        this.lerpCameraUp = new THREE.Vector3();
        this.lerpCameraBackward = new THREE.Vector3();
        //this.lerpCameraRight = new THREE.Vector3();
        this.lerpMatrixWorld = new THREE.Matrix4();
        this.lerpCenter = new THREE.Vector3();
        this.lerpQuaternion = new THREE.Quaternion();

        this.setupMouseEvents();
        this.setupRenderLoop();
    }

    private setupMouseEvents() {
        const canvas = this.gizmo.domElement;
        const toCanvas = (e: MouseEvent) => {
            const rect = canvas.getBoundingClientRect();
            return new THREE.Vector2(e.clientX - rect.left, e.clientY - rect.top);
        };

        canvas.addEventListener('mousemove', e => {
            this.gizmo.pointer = toCanvas(e);
            this.gizmoNeedsRender = true;
        });

        canvas.addEventListener('mouseleave', () => {
            this.gizmo.pointer = null;
            this.gizmoNeedsRender = true;
        });

        canvas.addEventListener('mousedown', e => {
            this.viewCubeMouseDownPos = new THREE.Vector2(e.clientX, e.clientY);
        });

        canvas.addEventListener('mouseup', e => {
            this.hitFace = false;
            if (e.button !== 0) { // only allow left clicks
                return;
            }

            const moveTolerance = 0.0; // let users move a little bit...?
            const mouseMovedSinceDown = this.viewCubeMouseDownPos &&
                (Math.abs(this.viewCubeMouseDownPos.x - e.clientX) > moveTolerance ||
                    Math.abs(this.viewCubeMouseDownPos.y - e.clientY) > moveTolerance);

            if (mouseMovedSinceDown) {
                return;
            }

            const { x, y } = toCanvas(e);
            const bubble = this.gizmo.pick(x, y);
            if (bubble) {
                this.hitFace = true;

                // move the camera to look down the clicked axis
                const direction = bubble.worldDirection.clone();
                const cameraBackward = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 2);
                if (cameraBackward.angleTo(direction) < ALIGNED_ANGLE) {
                    direction.negate();
                }

                this.onClickFace(direction);
            }
        });
    }

    // overridable by application code if necessary;
    // if so, should probably override doLerp() as well.
    onClickFace(faceNormal: THREE.Vector3) {
        this.doLerpInitialize();

        const newCameraPosition = new THREE.Vector3();
        newCameraPosition.copy(faceNormal);
        if (this.maintainDistanceToOrbitCenter) {
            // using this.previousOrbitCenter will help in situations where the model moved
            this.startLerpDistance = this.getOrbitDistance ?
                this.getOrbitDistance() : this.camera.position.distanceTo(this.previousOrbitCenter);
            newCameraPosition.multiplyScalar(this.startLerpDistance);
        } else {
            newCameraPosition.multiplyScalar(this.defaultCameraDistance);
        }
        newCameraPosition.add(this.orbitCenter);

        // remember the start position & rotation for lerping
        this.cameraStartPosition = this.camera.position.clone();
        this.cameraStartQuaternion = this.camera.quaternion.clone();
        if (this.orientationLerpType !== OrientationLerpType.SLERP) {
            // See http://www.songho.ca/opengl/gl_transform.html#matrix
            this.cameraStartUp = new THREE.Vector3();
            this.cameraStartUp.setFromMatrixColumn(this.camera.matrixWorld, 1);
            this.cameraStartBackward = new THREE.Vector3();
            this.cameraStartBackward.setFromMatrixColumn(this.camera.matrixWorld, 2);
            //this.cameraStartRight = new THREE.Vector3();
            //this.cameraStartRight.setFromMatrixColumn(this.camera.matrixWorld, 0);
        }

        if (this.debug && this.alwaysLerpUp)
            console.log('alwaysLerpUp is true');

        // Usually the "up" direction is (0,1,0). However, for the top or bottom faces,
        // the default "up" of (0,1,0) doesn't make sense anymore since "up" for the top or bottom face
        // is orthogonal to (0,1,0). Therefore, we instead use the (positive or negative) X or Y direction
        // that is closest to the current camera "up" direction.
        // TODO: allow the user to define "up", rather than have (0,1,0) be the default "up".
        // TODO: have an option to keep the most recent "up" wrt. the cube.
        const up = new THREE.Vector3(0, 1, 0);
        const left = new THREE.Vector3(-1, 0, 0);
        const right = new THREE.Vector3(1, 0, 0);
        const forward = new THREE.Vector3(0, 0, 1);
        const backward = new THREE.Vector3(0, 0, -1);
        const down = new THREE.Vector3(0, -1, 0);
        const cameraUp = new THREE.Vector3();
        let bestNewUp = up.clone();
        const fiveDegreesInRad = 0.0872664626;
        if (faceNormal.angleTo(up) < fiveDegreesInRad || faceNormal.angleTo(down) < fiveDegreesInRad) {
            if (!this.alwaysLerpUp && this.orientationLerpType === OrientationLerpType.LOOKAT) {
                //this.tempUseSlerp = true;
                //if (this.debug) console.log('temporarily using slerp since clicked on top/bottom face and using lookat');
                this.tempLerpUp = true;
                if (this.debug) console.log('temporarily lerping up since clicked on top/bottom face and using lookat');
            }

            cameraUp.set(this.camera.matrixWorld.elements[4],
                this.camera.matrixWorld.elements[5],
                this.camera.matrixWorld.elements[6]);

            let smallestAngle = Math.PI;
            bestNewUp = left;
            if (cameraUp.angleTo(left) < smallestAngle) {
                smallestAngle = cameraUp.angleTo(left);
                bestNewUp = left;
            }
            if (cameraUp.angleTo(right) < smallestAngle) {
                smallestAngle = cameraUp.angleTo(right);
                bestNewUp = right;
            }
            if (cameraUp.angleTo(forward) < smallestAngle) {
                smallestAngle = cameraUp.angleTo(forward);
                bestNewUp = forward;
            }
            if (cameraUp.angleTo(backward) < smallestAngle) {
                //smallestAngle = cameraUp.angleTo(backward);
                bestNewUp = backward;
            }
            this.lerpingToTopOrBottomFace = true;
        } else {
            this.lerpingToTopOrBottomFace = false;
        }

        // check if the user panned away from the orbit center or the orbit center (model) moved
        const cameraBackward = new THREE.Vector3();
        cameraBackward.setFromMatrixColumn(this.camera.matrixWorld, 2);
        const orbitCenterToCamera = this.camera.position.clone().sub(this.previousOrbitCenter);
        const notLookingAtOrbitCenter = cameraBackward.angleTo(orbitCenterToCamera) > 0.0001745329; // 0.01 degrees

        if (!this.previousOrbitCenter.equals(this.orbitCenter) || notLookingAtOrbitCenter) {
            if (this.debug)
                console.log('temporarily using slerp since the orbit center was updated or camera panned away from orbit center');
            this.previousOrbitCenter.copy(this.orbitCenter);
            this.tempUseSlerp = true; // TODO: try lerping the orbitCenter instead?
            this.tempDirectlyLerpPosition = true;
        }

        if (!this.alwaysLerpUp && this.orientationLerpType === OrientationLerpType.LOOKAT) {
            // if there's camera roll, we'll using slerping or lerp up since it's smoother
            if (this.cameraRollExists()) {
                //this.tempUseSlerp = true;
                //if (this.debug) console.log('temporarily using slerp since camera roll exists and using lookat');
                this.tempLerpUp = true;
                if (this.debug) console.log('temporarily lerping up since camera roll exists and using lookat');
                // if we're close to the top/bottom faces, the "up" direction may change quickly,
                // so we'll also use slerping or lerp up
            } else {
                const eightyFiveDegreesRad = 1.4835298642;
                const ninetyFiveDegreesRad = 1.6580627894;
                if (eightyFiveDegreesRad < this.cameraStartUp.angleTo(up) && this.cameraStartUp.angleTo(down) < ninetyFiveDegreesRad) {
                    this.tempUseSlerp = true;
                    if (this.debug) console.log('temporarily using slerp since we\'re close to the top or bottom face and using lookat');
                    // lerping the "up" vector causes an instantaneous "180" jump when going from top/bottom faces
                    // to the bevel edge directly above that face; this jump occurs halfway between the lerp.
                    //this.tempLerpUp = true;
                    //if (this.debug) console.log('temporarily lerping up since we\'re close to the top or bottom face and using lookat');
                }
            }
        }

        // save end position & rotation
        this.cameraEndPosition = newCameraPosition.clone();

        const endMatrix = new THREE.Matrix4();
        endMatrix.lookAt(newCameraPosition, this.orbitCenter, bestNewUp);
        this.cameraEndQuaternion = new THREE.Quaternion();
        this.cameraEndQuaternion.setFromRotationMatrix(endMatrix);

        this.cameraEndUp = new THREE.Vector3(); // used during the lerping
        this.cameraEndUp.setFromMatrixColumn(endMatrix, 1);

        this.cameraEndBackward = new THREE.Vector3();
        this.cameraEndBackward.setFromMatrixColumn(endMatrix, 2);

        // When moving to the opposite side of the orbit center, lerping the position would pass
        // through the center and snap the view around halfway. Instead, orbit the camera rigidly
        // by the rotation from the start to the end orientation (a half turn about the screen's
        // vertical axis), which also spins the axes so the swap is visible.
        this.flipping = cameraBackward.angleTo(faceNormal) > Math.PI - ALIGNED_ANGLE;
        if (this.flipping) {
            this.flipRotation
                .copy(this.cameraEndQuaternion)
                .multiply(this.cameraStartQuaternion.clone().invert());
            this.flipStartOffset.copy(this.cameraStartPosition).sub(this.orbitCenter);

            // whatever the rotation does not cover (e.g. a change in orbit distance) is lerped
            this.flipCorrection
                .copy(this.flipStartOffset)
                .applyQuaternion(this.flipRotation)
                .add(this.orbitCenter)
                .negate()
                .add(this.cameraEndPosition);
        }

        //if (this.orientationLerpType === ViewCubeHelper.ORIENTATION_LERP_TYPE.LERP) {
        //this.cameraEndRight = new THREE.Vector3();
        //this.cameraEndRight.setFromMatrixColumn(endMatrix, 0);

        //const upDegreesChange = this.cameraEndUp.angleTo(this.cameraStartUp) * 180.0 / Math.PI;
        //if (this.debug) console.log('up direction will change by ' + upDegreesChange + ' degrees');
        //if (upDegreesChange > this.tempSlerpDegreeThreshold) {
        //  this.tempUseSlerp = true;

        //  if (this.debug)
        //    console.log('temporarily slerping since the up direction is changing by ' +
        //      upDegreesChange + ' > ' + this.tempSlerpDegreeThreshold + ' degrees');
        //}
        //}

        this.onlyLerpingRoll = false;
        if (this.debug) console.log('Starting lerp using this.orientationLerpType === ' + this.orientationLerpType);

        this.doLerpStart();
    }

    private setupRenderLoop() {
        const lastCameraPosition = new THREE.Vector3();
        const lastCameraQuaternion = new THREE.Quaternion();

        const renderedCameraQuaternion = new THREE.Quaternion();
        let renderedPixelRatio = 0;

        const renderLoop = () => {

            // do lerping if necessary
            this.doLerp();

            // redraw the axes only when the view, the pointer or the orientation changed
            if (this.gizmoNeedsRender ||
                !renderedCameraQuaternion.equals(this.camera.quaternion) ||
                renderedPixelRatio !== window.devicePixelRatio) {
                this.gizmo.render(this.camera.quaternion);
                this.gizmoNeedsRender = false;
                renderedCameraQuaternion.copy(this.camera.quaternion);
                renderedPixelRatio = window.devicePixelRatio;
            }

            const cameraPositionChanged = lastCameraPosition.distanceTo(this.camera.position) > 0.000001;
            const cameraRotationChanged = lastCameraQuaternion.angleTo(this.camera.quaternion) > 0.0001745329; // 0.01 degrees
            const cameraMoved = cameraPositionChanged || cameraRotationChanged;

            if (cameraMoved) {
                // if the camera moved, we may need to disable the roll button
                if (this.atFace && !this.finishedLerpOnThisFrame && !this.lerping) {
                    let noLongerAtFace = false;

                    if (cameraRotationChanged) {
                        noLongerAtFace = true;
                        if (this.debug) console.log('no longer at a face due to camera rotation...');
                    } else {
                        // check if we just zoomed out
                        const cameraBackward = new THREE.Vector3();
                        cameraBackward.setFromMatrixColumn(this.camera.matrixWorld, 2);
                        const posChangeDir = this.camera.position.clone().sub(lastCameraPosition).normalize();
                        if (posChangeDir.angleTo(cameraBackward) > 0.000001 &&
                            posChangeDir.multiplyScalar(-1).angleTo(cameraBackward) > 0.000001) {
                            noLongerAtFace = true;
                            if (this.debug) console.log('no longer at a face due to panning...');
                        } else if (this.debug) {
                            console.log('must have zoomed out, still "at face"...');
                        }
                    }

                    if (noLongerAtFace) {
                        this.atFace = false;
                        this.atTopOrBottomFace = false;

                        if (this.rollButtonType === RollButtonType.ONLY_AT_FACES ||
                            this.rollButtonType === RollButtonType.ONLY_AT_TOP_OR_BOTTOM_FACES) {
                            this.setRollButtonEnabled(false, this.rollDisabledMsg[this.rollButtonType]);
                        }
                    }
                }
            }

            lastCameraPosition.copy(this.camera.position);
            lastCameraQuaternion.copy(this.camera.quaternion);

            this.animationFrame = requestAnimationFrame(renderLoop);
        };
        renderLoop();
    }

    // overridable by application code if necessary;
    // if so, should probably override onClickFace() as well.
    doLerp() {
        this.finishedLerpOnThisFrame = false;
        if (!this.lerping) return;

        const t = window.performance.now();
        if (this.cameraStartLerpTime !== undefined && t - this.cameraStartLerpTime < this.lerpTime) {
            let lerpFactor = (t - this.cameraStartLerpTime) / this.lerpTime;
            lerpFactor = lerpFactor * lerpFactor * (3 - 2 * lerpFactor); // smoothstep

            if (this.flipping) {
                // see onClickFace(): rotate the camera about the orbit center
                this.lerpQuaternion.identity().slerp(this.flipRotation, lerpFactor);
                this.camera.quaternion.copy(this.lerpQuaternion).multiply(this.cameraStartQuaternion);
                this.camera.position
                    .copy(this.flipStartOffset)
                    .applyQuaternion(this.lerpQuaternion)
                    .add(this.orbitCenter)
                    .addScaledVector(this.flipCorrection, lerpFactor);
                this.camera.updateMatrixWorld();

                if (this.onLerping) this.onLerping(lerpFactor);
                return;
            }

            this.camera.position.lerpVectors(this.cameraStartPosition, this.cameraEndPosition, lerpFactor);
            // push camera to correct distance
            if (!this.tempDirectlyLerpPosition) {
                // TODO: the following might not work if this.orbitCenter got updated!
                if (this.maintainDistanceToOrbitCenter) {
                    this.camera.position.sub(this.orbitCenter);
                    this.camera.position.normalize();
                    this.camera.position.multiplyScalar(this.startLerpDistance);
                    this.camera.position.add(this.orbitCenter);
                } else if (this.enforceMinimumCameraDistance) {
                    if (this.camera.position.distanceTo(this.orbitCenter) < this.defaultCameraDistance) {
                        this.camera.position.sub(this.orbitCenter);
                        this.camera.position.normalize();
                        this.camera.position.multiplyScalar(this.defaultCameraDistance);
                        this.camera.position.add(this.orbitCenter);
                    }
                }
            }

            // There are several possible ways to interpolate the orientation of the camera
            // during a lerp. Each has its pros and cons. Here's the options that we've looked
            // at so far (defined in ORIENTATION_LERP_TYPE):
            // SLERP:  Uses THREE.Quaternion.slerp() to apply spherical linear interpolation directly
            //         on the camera's quaternion. The major downside of this approach is that the
            //         "look at" direction will not always point at this.orbitCenter and camera roll
            //         can be introduced during the lerping. As a result, during lerping,
            //         this.orbitCenter may appear to sway back and forth. If origin axes are
            //         present, the "up" axis can noticeably sway left and right when doing motion
            //         orthogonal to the "up" direction (e.g., clicking on the "FRONT" face, then
            //         going toward "RIGHT").
            //
            //         On the one hand, a possibly good reason to use slerp is that the camera
            //         orientation appears to never quickly "jump" in its orientation; instead,
            //         the motion seems to follow the lerpFactor fairly well, unlike the
            //         following two approaches (LOOKAT and LERP). On the other hand, it's arguable
            //         whether or not the quick jump in orientation is truly a negative attribute
            //         or not; perhaps a quick jump in orientation is less disorienting than a slow
            //         change over time where this.orbitCenter is no longer in the center of the
            //         screen and camera roll is also introduced.
            //
            //         This approach is probably the least complicated.
            //
            // LOOKAT: Mostly calls .lookAt() without any direct interpolation of the camera's
            //         orientation. This approach is good since this.orbitCenter is always in the
            //         center of the user's view and if the user never introduced camera roll,
            //         the lerping with this approach will never introduce camera roll either.
            //         However, in some cases a direct interpolation of the "up" or "look at"
            //         directions may be necessary to avoid a sudden jump in camera orientation;
            //         in particular:
            //         - when clicking on a top/bottom face, the final "up" direction is orthogonal
            //           to the global "up"; thus, if we do not lerp "up", a sudden jump in the
            //           camera's orientation may occur at the beginning of the lerp.
            //         - if at a top/bottom face, the starting "up" direction is orthogonal to
            //           the global "up"; thus, if we do not lerp "up", a sudden jump in the
            //           camera's orientation may occur at the beginning of the lerp.
            //         - if camera roll exists, we'll need to lerp the "up" direction to avoid a
            //           sudden jump due to .lookAt()'s using the default "up".
            //         So why not just lerp "up" all the time? Well, that's because sometimes
            //         lerping "up" actually introduces camera roll. For example, when clicking
            //         between a 45-degree bevel edge and corner, camera roll gets introduced
            //         during the lerp. The camera roll goes away by the end of the lerp, but
            //         seeing that camera roll during the lerp is not as smooth of a motion as
            //         one might like.
            //
            //         Another consequence of this approach is that occasionally there can be large
            //         changes in orientation over a short period of time; for example, if at the
            //         "TOP" face and clicking on the bevel edge directly above it (in screen space),
            //         the orientation will "jump" halfway between the lerp. It is arguable whether
            //         or not this approach is good or bad; a couple of alternatives could be to
            //         temporarily slerp the orientation, or to first lerp only the camera's roll
            //         and then subsequently do the normal lerp.
            //
            //         This approach with its workarounds is fairly complicated.
            //
            // LERP:   Directly lerps the "look at" and "up" directions of the camera's orientation.
            //         While this does allow this.orbitCenter to remain in the center of the screen,
            //         the lerping of "up" can cause some camera roll to be induced, thus making the
            //         camera motion feel not as smooth as LOOKAT or SLERP. In particular, if the
            //         origin axes are present, the "up" axis can noticeably sway due to the camera
            //         roll that is introduced by this approach.
            //
            //         Similarly to LOOKAT:
            //         Another consequence of this approach is that occasionally there can be large
            //         changes in orientation over a short period of time; for example, if at the
            //         "TOP" face and clicking on the bevel edge directly above it (in screen space),
            //         the orientation will "jump" halfway between the lerp. It is arguable whether
            //         or not this approach is good or bad; a couple of alternatives could be to
            //         temporarily slerp the orientation, or to first lerp only the camera's roll
            //         and then subsequently do the normal lerp.
            //
            //         This approach with its workarounds is fairly complicated.

            if (this.orientationLerpType === OrientationLerpType.SLERP || this.tempUseSlerp) {
                this.camera.quaternion.copy(this.cameraStartQuaternion);
                this.camera.quaternion.slerp(this.cameraEndQuaternion, lerpFactor);
                if (this.onLerping) this.onLerping(lerpFactor);
            } else if (this.orientationLerpType === OrientationLerpType.LOOKAT) {
                // lerping the "up" vector causes swaying of the blue z-axis when clicking between
                // a 45-degree bevel edge and corner.
                // lerping the "up" vector causes an instantaneous "180" jump when going from top/bottom faces
                // to the bevel edge directly above that face; this jump occurs halfway between the lerp.
                if (this.tempLerpUp || this.alwaysLerpUp) {
                    this.lerpCameraUp.lerpVectors(this.cameraStartUp, this.cameraEndUp, lerpFactor);
                    this.lerpCameraUp.normalize();
                    this.camera.up.copy(this.lerpCameraUp);
                }
                this.camera.lookAt(this.orbitCenter);
                if (this.onLerping) this.onLerping(lerpFactor);
            } else { // this.orientationLerpType === OrientationLerpType.LERP
                this.lerpCameraUp.lerpVectors(this.cameraStartUp, this.cameraEndUp, lerpFactor);
                this.lerpCameraUp.normalize();
                this.lerpCameraBackward.lerpVectors(this.cameraStartBackward, this.cameraEndBackward, lerpFactor);
                this.lerpCameraBackward.normalize();
                //this.lerpCameraRight.copy(this.lerpCameraUp).cross(this.lerpCameraBackward);
                //this.lerpCameraRight.normalize();
                //this.lerpCameraUp.copy(this.lerpCameraBackward).cross(this.lerpCameraRight);
                //this.lerpCameraUp.normalize();
                this.lerpCenter.copy(this.camera.position).sub(this.lerpCameraBackward);
                this.lerpMatrixWorld.lookAt(this.camera.position, this.lerpCenter, this.lerpCameraUp);
                this.lerpQuaternion.setFromRotationMatrix(this.lerpMatrixWorld);
                this.camera.quaternion.copy(this.lerpQuaternion);
            }

            // force camera to remain a fixed distance at the current.
            this.camera.updateMatrixWorld();
            const dist = this.camera.position.distanceTo(this.orbitCenter);
            this.camera.getWorldDirection(tempVec);
            this.camera.position.copy(this.orbitCenter).addScaledVector(tempVec, -dist);

            if (this.onLerping) this.onLerping(lerpFactor);
        } else {
            this.cameraStartLerpTime = undefined;
            this.lerping = false;
            this.tempUseSlerp = false;
            this.tempDirectlyLerpPosition = false;
            this.tempLerpUp = false;
            this.flipping = false;

            // Some camera controls (e.g., OrbitControls) maintain a certain up
            // vector, whereas others (e.g., TrackballControls) actually modify
            // the up vector during interaction. this.resetCameraUpOnLerpFinished
            // can be used to facilitate whichever type of up-vector modification
            // is necessary.
            if (this.resetCameraUpOnLerpFinished) {
                this.camera.up.set(0, 1, 0);
            } else {
                this.camera.up.copy(this.cameraEndUp);
            }

            this.camera.position.copy(this.cameraEndPosition);
            this.camera.quaternion.copy(this.cameraEndQuaternion);

            this.finishedLerpOnThisFrame = true;

            if (this.rollButtonType === RollButtonType.ALWAYS_ON ||
                this.rollButtonType === RollButtonType.ONLY_AT_FACES ||
                (this.rollButtonType === RollButtonType.ONLY_AT_TOP_OR_BOTTOM_FACES &&
                    (this.lerpingToTopOrBottomFace || this.atTopOrBottomFace))) {

                this.setRollButtonEnabled(true);

                if (this.svgEnabledAndHoveredOver || this.svgMouseEnterWhileLerping) {
                    // turn it back on
                    this.tooltip.style.display = 'block';
                    this.tooltip.style.visibility = 'visible';
                    this.tooltip.style.opacity = '1';
                    this.setRollButtonColors(true, true);
                }
            } else if (this.svgMouseEnterWhileLerping) {
                // turn it back on, disabled
                this.tooltip.style.display = 'block';
                this.tooltip.style.visibility = 'visible';
                this.tooltip.style.opacity = '1';
                this.setRollButtonColors(false, true);
            }

            if (this.lerpingToTopOrBottomFace) {
                this.atTopOrBottomFace = true;
                this.lerpingToTopOrBottomFace = false;
            }

            // offset the position of the camera by a small amount to account for cases where
            // the camera is looking directly down it's "up" vector which will cause jumps
            // when using look at (as OrbitControls uses).
            this.camera.updateMatrixWorld();
            tempVec.copy(this.camera.up).transformDirection(this.camera.matrixWorld);
            this.camera.position.addScaledVector(tempVec, -0.001);
            this.camera.lookAt(this.orbitCenter);
            this.camera.updateMatrixWorld();

            this.atFace = true;

            if (this.onLerpFinished) this.onLerpFinished();
        }
    }

    private setupRollButton() {
        /*
    <svg width="25" height="25" viewBox="0 0 25 25" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="0.876953" y="0.761719" width="24" height="24" rx="4" fill="#2E3538"/>
    <path d="M11.877 15.7617L16.354 19.9686L20.8311 15.7617" stroke="white" stroke-width="2" stroke-linecap="round"/>
    <path d="M16.377 18.7617V11.7617C16.377 8.44801 13.6907 5.76172 10.377 5.76172H5.87695" stroke="white" stroke-width="2" stroke-linecap="round"/>
    </svg>
        */
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute('id', 'view-cube-roll-button');
        svg.setAttribute('width', '25');
        svg.setAttribute('height', '25');
        svg.setAttribute('viewBox', '0 0 25 25');
        svg.setAttribute('fill', 'none');
        svg.style.position = 'absolute';
        svg.style.left = '125px';
        svg.style.top = '20px';

        const rect = document.createElementNS("http://www.w3.org/2000/svg", 'rect');
        rect.setAttribute('x', '0.876953');
        rect.setAttribute('y', '0.761719');
        rect.setAttribute('width', '24');
        rect.setAttribute('height', '24');
        rect.setAttribute('rx', '4');
        rect.setAttribute('fill', '#2E3538');
        svg.appendChild(rect);

        this.rollButtonRect = rect;

        const path1 = document.createElementNS("http://www.w3.org/2000/svg", 'path');
        path1.setAttribute('d', 'M11.877 15.7617L16.354 19.9686L20.8311 15.7617');
        path1.setAttribute('stroke', '#cccccc');
        path1.setAttribute('stroke-width', '2');
        path1.setAttribute('stroke-linecap', 'round');
        svg.appendChild(path1);

        this.path1 = path1;

        const path2 = document.createElementNS("http://www.w3.org/2000/svg", 'path');
        path2.setAttribute('d', 'M16.377 18.7617V11.7617C16.377 8.44801 13.6907 5.76172 10.377 5.76172H5.87695');
        path2.setAttribute('stroke', '#cccccc');
        path2.setAttribute('stroke-width', '2');
        path2.setAttribute('stroke-linecap', 'round');
        svg.appendChild(path2);

        this.path2 = path2;

        const tooltip = document.createElement('div');
        tooltip.style.display = 'none';
        tooltip.style.position = 'absolute';
        tooltip.style.left = '155px';
        tooltip.style.top = '21px';
        tooltip.style.fontSize = '12px';
        tooltip.style.width = '100px';
        tooltip.style.background = '#2E3538';
        tooltip.style.color = 'white';
        tooltip.style.textAlign = 'center';
        tooltip.style.letterSpacing = '0.02em';
        tooltip.style.padding = '12px 16px 12px 16px';
        tooltip.style.borderRadius = '4px';
        tooltip.style.visibility = 'hidden';
        tooltip.style.opacity = '0';
        tooltip.style.transition = 'visibility 0s, opacity 0.5s linear'; // TODO
        tooltip.style.pointerEvents = 'none';
        tooltip.style.userSelect = 'none';
        this.domElement.appendChild(tooltip);

        this.tooltip = tooltip;

        this.svgEnabledAndHoveredOver = false;
        this.svgMouseEnterWhileLerping = false;

        svg.addEventListener('mouseenter', e => {
            if (this.lerping) {
                this.svgMouseEnterWhileLerping = true;
                return; // don't show tooltip while lerping
            }

            tooltip.style.display = 'block';
            tooltip.style.visibility = 'visible';
            tooltip.style.opacity = '1';

            if (this.rollButtonDisabled) return;

            this.setRollButtonColors(true, true);
            this.svgEnabledAndHoveredOver = true;
        });

        svg.addEventListener('mouseleave', e => {
            if (this.rollButtonDisabled || this.lerping) {
                this.setRollButtonColors(false, false);
            } else {
                this.setRollButtonColors(true, false);
            }

            tooltip.style.display = 'none';
            tooltip.style.visibility = 'hidden';
            tooltip.style.opacity = '0';
            this.svgEnabledAndHoveredOver = false;
            this.svgMouseEnterWhileLerping = false;
        });

        this.svgMouseDownPos = new THREE.Vector2(0, 0);
        svg.addEventListener('mousedown', e => {
            if (this.rollButtonDisabled || this.lerping) return;

            this.svgMouseDownPos = new THREE.Vector2(e.pageX, e.pageY);
        });

        svg.addEventListener('mouseup', e => {
            // clicking doesn't work for:
            // - when it's disabled only allow left clicks
            // - we're lerping
            // - didn't use left-click
            if (this.rollButtonDisabled || this.lerping || e.button !== 0) return;

            const moveTolerance = 0.0; // let users move a little bit...?
            const mouseMovedSinceDown = this.svgMouseDownPos &&
                (Math.abs(this.svgMouseDownPos.x - e.pageX) > moveTolerance ||
                    Math.abs(this.svgMouseDownPos.y - e.pageY) > moveTolerance);

            if (mouseMovedSinceDown) return;

            this.doLerpInitialize();

            // remember the start position & rotation for lerping
            this.cameraStartPosition = this.camera.position.clone();
            this.cameraStartQuaternion = this.camera.quaternion.clone();
            if (this.orientationLerpType !== OrientationLerpType.SLERP) {
                // See http://www.songho.ca/opengl/gl_transform.html#matrix
                this.cameraStartUp = new THREE.Vector3();
                this.cameraStartUp.setFromMatrixColumn(this.camera.matrixWorld, 1);
                this.cameraStartBackward = new THREE.Vector3();
                this.cameraStartBackward.setFromMatrixColumn(this.camera.matrixWorld, 2);
            }

            if (this.maintainDistanceToOrbitCenter) {
                // using this.previousOrbitCenter will help in situations where the model moved
                this.startLerpDistance = this.getOrbitDistance ?
                    this.getOrbitDistance() : this.camera.position.distanceTo(this.previousOrbitCenter);
            }

            // save end position & rotation
            this.cameraEndPosition = this.cameraStartPosition.clone();

            // set camera end up to the current "left" vector
            this.cameraEndUp = new THREE.Vector3();
            this.cameraEndUp.setFromMatrixColumn(this.camera.matrixWorld, 0).multiplyScalar(-1);
            this.cameraEndBackward = new THREE.Vector3();
            this.cameraEndBackward.setFromMatrixColumn(this.camera.matrixWorld, 2);

            this.tempLerpUp = true;

            const endMatrix = new THREE.Matrix4();
            endMatrix.lookAt(this.cameraEndPosition, this.orbitCenter, this.cameraEndUp);
            this.cameraEndQuaternion = new THREE.Quaternion();
            this.cameraEndQuaternion.setFromRotationMatrix(endMatrix);

            this.flipping = false;
            this.onlyLerpingRoll = true;
            if (this.debug) console.log('Starting lerp from svg click using this.orientationLerpType === ' + this.orientationLerpType);

            this.doLerpStart();
        });

        this.svg = svg
        this.setRollButtonType();
        this.domElement.appendChild(svg);
    }

    doLerpInitialize() {
        if (this.onLerpInitialize) this.onLerpInitialize(this.atTopOrBottomFace);
    }

    doLerpStart() {
        // disable the roll button while lerping
        if (this.rollButtonType === RollButtonType.ONLY_AT_FACES ||
            this.rollButtonType === RollButtonType.ONLY_AT_TOP_OR_BOTTOM_FACES)
            this.setRollButtonEnabled(false, this.rollDisabledMsg[this.rollButtonType]);
        else
            this.setRollButtonEnabled(false);

        this.cameraStartLerpTime = window.performance.now();
        this.lerping = true;

        this.atFace = false;
        if (this.onlyLerpingRoll && this.atTopOrBottomFace) {
            // still at top or bottom face
            if (this.debug) console.log('rolling at top or bottom face...');
        } else {
            this.atTopOrBottomFace = false;
        }

        this.tooltip.style.display = 'none';

        if (this.onLerpStart) this.onLerpStart();
    }

    setRollButtonType(type?: RollButtonType, disabledMsg?: string) {
        if (type) this.rollButtonType = type;

        if (disabledMsg) this.rollDisabledMsg[this.rollButtonType] = disabledMsg;

        if (this.rollButtonType === RollButtonType.ALWAYS_ON)
            this.setRollButtonEnabled(true);
        else if (this.rollButtonType === RollButtonType.ONLY_AT_FACES) {
            if (!this.atFace)
                this.setRollButtonEnabled(false, this.rollDisabledMsg[this.rollButtonType]);
        }
        else if (this.rollButtonType === RollButtonType.ONLY_AT_TOP_OR_BOTTOM_FACES) {
            if (!this.atTopOrBottomFace)
                this.setRollButtonEnabled(false, this.rollDisabledMsg[this.rollButtonType]);
        }
        else
            this.setRollButtonEnabled(false, this.rollDisabledMsg[this.rollButtonType]);

        if (this.rollButtonType === RollButtonType.ALWAYS_OFF)
            this.svg.style.display = 'none';
        else
            this.svg.style.display = 'block';
    }

    setRollButtonEnabled(enabled: boolean, disabledMsg: string = 'Disabled') {
        if (this.debug) console.log('setRollButtonEnabled', enabled, disabledMsg);

        if (enabled) {
            this.tooltip.innerHTML = 'Roll view 90º';
            this.tooltip.style.width = '100px';
            this.setRollButtonColors(true, false);
        } else {
            this.tooltip.innerHTML = disabledMsg;
            this.tooltip.style.width = '250px';
            this.setRollButtonColors(false, false);
        }
        this.rollButtonDisabled = !enabled;
    }

    setRollButtonColors(enabled: boolean, hovered: boolean) {
        if (enabled) {
            if (hovered) {
                this.rollButtonRect.setAttribute('fill', '#494E50');
                this.path1.setAttribute('stroke', 'white');
                this.path2.setAttribute('stroke', 'white');
            } else {
                this.rollButtonRect.setAttribute('fill', '#2E3538');
                this.path1.setAttribute('stroke', '#cccccc');
                this.path2.setAttribute('stroke', '#cccccc');
            }
        } else {
            this.rollButtonRect.setAttribute('fill', '#192024'); // gray 88
            this.path1.setAttribute('stroke', '#868888');
            this.path2.setAttribute('stroke', '#868888');
        }
    }

    private cameraRollExists() {
        // camera roll exists if we cannot rotate around the current "right" axis/direction to align
        // the current "up" direction with the global "up" direction.
        const cameraUp = new THREE.Vector3();
        const cameraBackward = new THREE.Vector3();
        cameraUp.setFromMatrixColumn(this.camera.matrixWorld, 1);
        cameraBackward.setFromMatrixColumn(this.camera.matrixWorld, 2);

        const up = new THREE.Vector3(0, 1, 0);
        const angle = cameraUp.angleTo(up)
            * Math.sign(cameraBackward.dot(up));

        //if (this.debug) {
        //  console.log('current cameraUp:', cameraUp);
        //  console.log('current degree angle to global "up":', (angle * 180.0 / Math.PI));
        //}

        const newCamera = new THREE.Object3D();
        newCamera.setRotationFromMatrix(this.camera.matrixWorld);
        newCamera.updateMatrixWorld(true);

        const newCameraUp = new THREE.Vector3();
        newCameraUp.setFromMatrixColumn(newCamera.matrixWorld, 1);
        //if (this.debug) console.log('new cameraUp before:', newCameraUp);

        newCamera.rotateOnAxis(new THREE.Vector3(1, 0, 0), angle);
        newCamera.updateMatrixWorld(true);

        newCameraUp.setFromMatrixColumn(newCamera.matrixWorld, 1);
        const newAngle = newCameraUp.angleTo(up);
        const rollExists = newAngle > 0.00001;

        if (this.debug) {
            //console.log('new cameraUp after rotating along x-axis:', newCameraUp);
            //console.log('new degree angle to global "up":', (newAngle * 180.0 / Math.PI));
            console.log('Camera roll ' + (rollExists ? 'EXISTS' : 'does not exist'));
        }

        return rollExists;
    }

    /**
     * Set the orientation of the displayed XYZ axes relative to the world, e.g. the
     * orientation of a scene group whose frame the axes should show.
     * @param {(Quaternion|Euler)} quatOrEuler
     */
    setAxesOrientation(quatOrEuler: THREE.Quaternion | THREE.Euler) {
        if (quatOrEuler instanceof THREE.Quaternion) {
            this.axesQuaternion.copy(quatOrEuler);
        } else {
            this.axesQuaternion.setFromEuler(quatOrEuler);
        }
        this.updateGizmoOrientation();
    }

    /**
     * No longer has an effect: the faces of the old cube were replaced by the axes, which are
     * oriented with `setAxesOrientation` and `setTargetOrientation`.
     * @deprecated
     * @param {(Quaternion|Euler)} quatOrEuler
     */
    setFaceOrientation(quatOrEuler: THREE.Quaternion | THREE.Euler) {}

    /**
     * Sets the scene orientation to match a scene target that is not necessarily world
     * axis aligned. Applied on top of `setAxesOrientation`.
     * @param {(Quaternion|Euler)} quatOrEuler
     * @return {void}
     */
    setTargetOrientation(quatOrEuler: THREE.Quaternion | THREE.Euler): void {
        if (quatOrEuler instanceof THREE.Quaternion) {
            this.targetQuaternion.copy(quatOrEuler);
        } else {
            this.targetQuaternion.setFromEuler(quatOrEuler);
        }
        this.updateGizmoOrientation();
    }

    private updateGizmoOrientation() {
        this.gizmo.orientation.multiplyQuaternions(this.targetQuaternion, this.axesQuaternion);
        this.gizmoNeedsRender = true;
    }

    /**
     * Stops rendering the axes.
     * @returns {void}
     */
    dispose(): void {
        cancelAnimationFrame(this.animationFrame);
    }
}
