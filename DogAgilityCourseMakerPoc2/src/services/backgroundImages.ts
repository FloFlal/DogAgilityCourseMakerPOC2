import { BACKGROUND_IMAGE_DEFAULT_OPACITY, FIELD_DEAD_ZONE_PX } from '../constants/canvasDefaults';
import type { BackgroundImage } from '../types/backgroundImageTypes';

/**
 * Background image services (US-052): pure helpers to size, place and
 * load user-imported images drawn behind the course.
 */

/**
 * Display size of a background image fitted inside the field (US-052):
 * the aspect ratio is kept, the image is only ever scaled DOWN so a small
 * picture stays at its natural size (the user can resize it afterwards).
 */
export function fitBackgroundImageSize(
    naturalWidth: number,
    naturalHeight: number,
    fieldWidthPx: number,
    fieldHeightPx: number,
): { width: number; height: number } {
    const scale = Math.min(1, fieldWidthPx / naturalWidth, fieldHeightPx / naturalHeight);

    return { width: naturalWidth * scale, height: naturalHeight * scale };
}

/**
 * Builds a background image record centered on the field (US-052): the
 * display size is fitted with `fitBackgroundImageSize`, opacity defaults
 * to 0.5 and the image starts visible and unlocked.
 */
export function createBackgroundImage(
    id: string,
    src: string,
    name: string,
    naturalWidth: number,
    naturalHeight: number,
    fieldWidthPx: number,
    fieldHeightPx: number,
): BackgroundImage {
    const { width, height } = fitBackgroundImageSize(naturalWidth, naturalHeight, fieldWidthPx, fieldHeightPx);

    return {
        id,
        src,
        name,
        x: FIELD_DEAD_ZONE_PX + (fieldWidthPx - width) / 2,
        y: FIELD_DEAD_ZONE_PX + (fieldHeightPx - height) / 2,
        width,
        height,
        rotation: 0,
        opacity: BACKGROUND_IMAGE_DEFAULT_OPACITY,
        visible: true,
        locked: false,
    };
}

/**
 * Loads an image and resolves with its natural dimensions (US-052).
 * `crossOrigin = 'anonymous'` keeps http(s) URLs from tainting the canvas.
 * Rejects when the source cannot be loaded (bad URL, network error).
 */
export function loadImageSize(src: string): Promise<{ width: number; height: number }> {
    return new Promise((resolve, reject) => {
        const image = new window.Image();

        image.crossOrigin = 'anonymous';
        image.onload = (): void => resolve({ width: image.naturalWidth, height: image.naturalHeight });
        image.onerror = (): void => reject(new Error(`Unable to load image: ${src}`));
        image.src = src;
    });
}
