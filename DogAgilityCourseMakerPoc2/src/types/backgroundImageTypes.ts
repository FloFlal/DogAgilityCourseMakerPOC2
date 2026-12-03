/**
 * Background image types (US-052): user-imported images drawn behind the
 * course elements (above the grid, below the obstacles) for personalization
 * or for tracing an existing course layout.
 */

/** A user-imported background image. */
export interface BackgroundImage {
    id: string;
    /** Image source: data URL (file import) or http(s) URL. */
    src: string;
    /** Display name (file name or URL), shown in the sidebar list. */
    name: string;
    /** World position (px) of the top-left corner. */
    x: number;
    y: number;
    /** Display size (px). */
    width: number;
    height: number;
    /** Rotation in degrees. */
    rotation: number;
    /** Opacity from 0 (transparent) to 1 (opaque); defaults to 0.5. */
    opacity: number;
    /** Show/hide toggle (sidebar control). */
    visible: boolean;
    /** Locked images are not selectable/movable/resizable on the grid (US-053). */
    locked: boolean;
}
