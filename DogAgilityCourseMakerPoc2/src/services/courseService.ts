import { validateCourseData, IMPORT_ERROR_CODES } from '../schemas/courseSchema';
import type { ImportError } from '../schemas/courseSchema';
import type { Obstacle } from '../types/obstacleTypes';
import type { Waypoint } from '../types/trajectoryTypes';
import type { BackgroundImage } from '../types/backgroundImageTypes';

/** Validated course data: obstacles, waypoints and background images. */
export interface CourseData {
    obstacles: Obstacle[];
    waypoints: Waypoint[];
    backgroundImages: BackgroundImage[];
}

/** Result of a course import: validated data or a structured error. */
export interface CourseImportResult {
    success: boolean;
    data?: CourseData;
    error?: ImportError;
}

/**
 * Course import/export service.
 * Pure logic, independent of the Zustand store and the UI. Errors are
 * structured i18n codes (translated by the UI), never user-facing strings.
 */

/**
 * Serializes a course into indented JSON (.dacm.json format, US-043:
 * obstacles + numbered waypoints; US-052: background images, file sources
 * inlined as data URLs, URL sources kept as-is).
 * @param obstacles - the course obstacle list
 * @param waypoints - the numbered waypoints, in course order
 * @param backgroundImages - the imported background images
 * @returns the JSON string ready to be saved or shared
 */
export function exportCourse(
    obstacles: Obstacle[],
    waypoints: Waypoint[],
    backgroundImages: BackgroundImage[] = [],
): string {
    return JSON.stringify({ obstacles, waypoints, backgroundImages }, null, 2);
}

/**
 * Validates and parses a course JSON. Both formats are accepted: the
 * current `{ obstacles, waypoints }` object and the legacy plain obstacle
 * array. Waypoints referencing an obstacle missing from the file are
 * dropped defensively (they could not render consistently).
 * @param jsonString - the JSON string to import
 * @returns the validated course data on success, otherwise a structured
 *          error (i18n code + optional detailed validation issues)
 */
export function importCourse(jsonString: string): CourseImportResult {
    const result = validateCourseData(jsonString);

    if (result.success && result.data) {
        const obstacles = result.data.obstacles as Obstacle[];
        const obstacleIds = new Set(obstacles.map((obstacle) => obstacle.id));
        const waypoints = (result.data.waypoints as Waypoint[]).filter((waypoint) =>
            obstacleIds.has(waypoint.obstacleId),
        );
        // Background images are standalone records (no obstacle reference):
        // they pass through as validated (US-052). `locked` is optional in
        // the schema (files saved before US-053) and defaults to false.
        const backgroundImages = (result.data.backgroundImages as Array<BackgroundImage & { locked?: boolean }>).map(
            (image) => ({ ...image, locked: image.locked ?? false }),
        );

        return { success: true, data: { obstacles, waypoints, backgroundImages } };
    }

    return { success: false, error: result.error ?? { code: IMPORT_ERROR_CODES.importFailed } };
}
