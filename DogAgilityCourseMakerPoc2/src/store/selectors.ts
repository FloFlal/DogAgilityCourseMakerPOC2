import { createSelector } from './createSelector';
import type { DrawingState } from './storeTypes';
import type { Obstacle } from '../types/obstacleTypes';
import type { AnchorNodes } from '../types/anchorTypes';
import type { TrajectorySegment, Waypoint } from '../types/trajectoryTypes';
import type { BackgroundImage } from '../types/backgroundImageTypes';
import type { ImportError } from '../schemas/courseSchema';
import { getAnchorNodes } from '../services/anchorNodes';
import { buildTrajectorySegments } from '../services/trajectoryGeometry';
import { estimateCourseLength } from '../services/courseLength';

/**
 * Store selectors: to be used with `useDrawingStore(selector)`.
 * Derived selectors are memoized via createSelector to avoid
 * unnecessary re-renders and recomputations.
 */

// Base selectors (flat property: no memoization needed)
/** Returns the list of course obstacles. */
export const selectObstacles = (state: DrawingState): Obstacle[] => state.obstacles;
/** Returns the identifier of the selected obstacle, or null when none. */
export const selectSelectedId = (state: DrawingState): string | null => state.selectedId;
/** Returns the grid cell size, in whole meters (US-033). */
export const selectCellSizeMeters = (state: DrawingState): number => state.cellSizeMeters;
/** Returns the field width, in meters (US-033). */
export const selectFieldWidthMeters = (state: DrawingState): number => state.fieldWidthMeters;
/** Returns the field length, in meters (US-033). */
export const selectFieldLengthMeters = (state: DrawingState): number => state.fieldLengthMeters;
/** Returns the current color applied to new obstacles. */
/** Global primary obstacle color (US-036). */
export const selectPrimaryColor = (state: DrawingState): string => state.primaryColor;
/** Global secondary obstacle color (US-036). */
export const selectSecondaryColor = (state: DrawingState): string => state.secondaryColor;
/** Returns the current obstacle type selected in the toolbar. */
export const selectCurrentShapeType = (state: DrawingState): DrawingState['currentShapeType'] =>
    state.currentShapeType;
/** Returns the last course import error (structured i18n code), or null. */
export const selectImportError = (state: DrawingState): ImportError | null => state.importError;

// Derived data: the obstacle matching the current selection
/**
 * Memoized selector: the obstacle matching the current selection.
 * @param state - the store state
 * @returns the selected obstacle, or undefined when nothing is selected
 */
export const selectSelectedObstacle = createSelector(
    selectObstacles,
    selectSelectedId,
    (obstacles, selectedId): Obstacle | undefined =>
        selectedId === null ? undefined : obstacles.find((obstacle) => obstacle.id === selectedId),
);

// Derived data: the obstacle matching the given identifier
/**
 * Builds a selector returning the obstacle with the given identifier.
 * @param id - the requested identifier
 * @returns a selector returning the matching obstacle, or undefined
 */
export function selectObstacleById(
    id: string,
): (state: DrawingState) => Obstacle | undefined {
    return (state: DrawingState): Obstacle | undefined =>
        state.obstacles.find((obstacle) => obstacle.id === id);
}

// Derived data: the number of course obstacles
/** Returns the number of course obstacles. */
export const selectObstacleCount = (state: DrawingState): number => state.obstacles.length;

// Derived data: whether an obstacle is selected
/**
 * Memoized selector: whether an obstacle is selected.
 * @param state - the store state
 * @returns true if an obstacle is selected
 */
export const selectHasSelection = createSelector(
    selectSelectedId,
    (selectedId): boolean => selectedId !== null,
);

// Derived data: the trajectory anchor nodes of every obstacle (US-042)
/**
 * Memoized selector: the trajectory anchor nodes of every obstacle, keyed
 * by obstacle identifier (world canvas px, entry/exit semantics US-042).
 * Recomputed only when the obstacles array reference changes.
 * @param state - the store state
 * @returns a map of obstacle id -> anchor nodes
 */
export const selectObstacleAnchorNodes = createSelector(
    selectObstacles,
    (obstacles): Map<string, AnchorNodes> => {
        const nodes = new Map<string, AnchorNodes>();

        for (const obstacle of obstacles) {
            nodes.set(obstacle.id, getAnchorNodes(obstacle));
        }

        return nodes;
    },
);

// Derived data: the numbered waypoints of the course (US-043)
/** Returns the ordered waypoint list (index 0 = number 1). */
export const selectWaypoints = (state: DrawingState): Waypoint[] => state.waypoints;
/** Returns the identifier of the selected waypoint (number), or null. */
export const selectSelectedWaypointId = (state: DrawingState): string | null => state.selectedWaypointId;
/** Returns the number of placed waypoints. */
export const selectWaypointCount = (state: DrawingState): number => state.waypoints.length;

// Derived data: the imported background images (US-052)
/** Returns the imported background image list (render order = array order). */
export const selectBackgroundImages = (state: DrawingState): BackgroundImage[] => state.backgroundImages;
/** Returns the identifier of the selected background image, or null. */
export const selectSelectedBackgroundImageId = (state: DrawingState): string | null =>
    state.selectedBackgroundImageId;
/** Returns the number of imported background images. */
export const selectBackgroundImageCount = (state: DrawingState): number => state.backgroundImages.length;

/**
 * Memoized selector: the derived Bezier trajectory segments between
 * consecutive waypoints (number N to number N + 1), in world px. Fully
 * derived data: never stored, recomputed only when the obstacles or the
 * waypoints change.
 * @param state - the store state
 * @returns the trajectory segments, in course order
 */
export const selectTrajectorySegments = createSelector(
    selectWaypoints,
    selectObstacles,
    (waypoints, obstacles): TrajectorySegment[] => buildTrajectorySegments(waypoints, obstacles),
);

/**
 * Memoized selector: the estimated course length in meters (US-044):
 * traversal lengths (FCI dimensions) of every numbered obstacle plus the
 * approximated length of every derived Bezier trajectory. Fully derived
 * data: recomputed only when the obstacles or the waypoints (positions,
 * control points) change, so the status bar updates live.
 * @param state - the store state
 * @returns the estimated course length in meters (unrounded)
 */
export const selectEstimatedCourseLength = createSelector(
    selectWaypoints,
    selectObstacles,
    (waypoints, obstacles): number => estimateCourseLength(waypoints, obstacles),
);
