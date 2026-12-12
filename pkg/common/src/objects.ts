/**
 * Flags that scene objects carry to opt out of (or back into) picking and outlining.
 * They live here, below every package that reads them, so that the viewer, the
 * interaction manager and the outline pass need no dependency on `core`.
 */
interface FlaggedObject {
    isPsuedoObject?: boolean;
    isClickable?: boolean;
}

/** Whether the object can be picked: real objects, and pseudo objects marked clickable. */
export function isClickableObject(object: object): boolean {
    const o = object as FlaggedObject;
    return !o.isPsuedoObject || Boolean(o.isClickable);
}

/** Whether the object is marked clickable explicitly (even when hidden). */
export function isExplicitlyClickable(object: object): boolean {
    return Boolean((object as FlaggedObject).isClickable);
}

/** Whether the object is a helper (stencils, stamps, light targets) that picking and outlines skip. */
export function isPsuedoObject(object: object): boolean {
    return Boolean((object as FlaggedObject).isPsuedoObject);
}
