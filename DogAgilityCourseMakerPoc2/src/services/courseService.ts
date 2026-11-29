import { validateCourseData, IMPORT_ERROR_CODES } from '../schemas/courseSchema';
import type { ImportError } from '../schemas/courseSchema';
import type { Obstacle } from '../types/obstacleTypes';
import type { Waypoint } from '../types/trajectoryTypes';

/** Validated course data: the obstacles plus the numbered waypoints. */
export interface CourseData {
    obstacles: Obstacle[];
    waypoints: Waypoint[];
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
 * obstacles + numbered waypoints).
 * @param obstacles - the course obstacle list
 * @param waypoints - the numbered waypoints, in course order
 * @returns the JSON string ready to be saved or shared
 */
export function exportCourse(obstacles: Obstacle[], waypoints: Waypoint[]): string {
    return JSON.stringify({ obstacles, waypoints }, null, 2);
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

        return { success: true, data: { obstacles, waypoints } };
    }

    return { success: false, error: result.error ?? { code: IMPORT_ERROR_CODES.importFailed } };
}
