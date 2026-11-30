import type { StateCreator } from 'zustand';
import { findNearestAttachment, getDefaultControlOffset } from '../../services/trajectoryGeometry';
import type { DrawingState } from '../storeTypes';
import type { Waypoint } from '../../types/trajectoryTypes';

/**
 * Trajectory slice (US-043): numbered waypoints of the course.
 *
 * A waypoint is the square number the user places with the number
 * placement tool (currentShapeType === 'waypoint'). It is always attached
 * to the anchor node nearest to its position (both nodes of every obstacle
 * are candidates, US-042); moving the number recomputes the attachment,
 * which allows changing the attached obstacle or node. The array order is
 * the course order: the number of a waypoint is its index + 1, so
 * deleting a waypoint renumbers the following ones implicitly. The
 * trajectory segments are fully derived (see trajectoryGeometry.ts) and
 * are never stored.
 *
 * Waypoints follow their obstacle automatically: the stored offset is
 * relative to the obstacle center in its local px frame, so moving or
 * rotating the obstacle moves / rotates the attached numbers without any
 * store update.
 */

/** Trajectory slice state: the course waypoints and their actions. */
export interface TrajectorySlice {
    /** The numbered waypoints, in course order (index 0 = number 1). */
    waypoints: Waypoint[];
    /** Identifier of the selected waypoint, or null. */
    selectedWaypointId: string | null;

    addWaypoint: (x: number, y: number) => void;
    moveWaypoint: (id: string, x: number, y: number) => void;
    deleteWaypoint: (id: string) => void;
    deleteAllWaypoints: () => void;
    setWaypointControlOffset: (id: string, ctrlRelX: number, ctrlRelY: number) => void;
    setWaypointOutputControlOffset: (id: string, outCtrlRelX: number, outCtrlRelY: number) => void;
    setSelectedWaypointId: (id: string | null) => void;
    /** Replaces the whole waypoint list (course import). */
    setWaypoints: (waypoints: Waypoint[]) => void;
}

/**
 * Creates the trajectory slice: numbered waypoints, attachment to the
 * nearest anchor node, renumbering (implicit by array order) and
 * Incoming and outgoing Bezier control-point editing.
 * @param set - Zustand state setter
 * @param get - Zustand state getter
 * @returns the trajectory slice properties
 */
export const createTrajectorySlice: StateCreator<DrawingState, [], [], TrajectorySlice> = (set, get) => ({
    waypoints: [],
    selectedWaypointId: null,

    addWaypoint: (x: number, y: number): void => {
        // A number only makes sense attached to an obstacle: no obstacle,
        // no waypoint (the click is ignored).
        const attachment = findNearestAttachment(x, y, get().obstacles);

        if (attachment === null) return;

        set((state) => ({
            waypoints: [
                ...state.waypoints,
                {
                    id: crypto.randomUUID(),
                    obstacleId: attachment.obstacleId,
                    node: attachment.node,
                    relX: attachment.relX,
                    relY: attachment.relY,
                },
            ],
        }));
    },

    moveWaypoint: (id: string, x: number, y: number): void => {
        // The attachment to the nearest node is recomputed on every move:
        // the number can switch obstacle or node while staying fluid under
        // the pointer (its world position always matches the pointer).
        const attachment = findNearestAttachment(x, y, get().obstacles);

        if (attachment === null) return;

        set((state) => ({
            waypoints: state.waypoints.map((waypoint) =>
                waypoint.id === id
                    ? {
                          ...waypoint,
                          obstacleId: attachment.obstacleId,
                          node: attachment.node,
                          relX: attachment.relX,
                          relY: attachment.relY,
                      }
                    : waypoint,
            ),
        }));
    },

    deleteWaypoint: (id: string): void => {
        set((state) => ({
            // Array order = course order: filtering the list renumbers the
            // following waypoints implicitly (delete 7 -> 8 becomes 7, ...).
            waypoints: state.waypoints.filter((waypoint) => waypoint.id !== id),
            selectedWaypointId: state.selectedWaypointId === id ? null : state.selectedWaypointId,
        }));
    },

    deleteAllWaypoints: (): void => {
        set({ waypoints: [], selectedWaypointId: null });
    },

    setWaypointControlOffset: (id: string, ctrlRelX: number, ctrlRelY: number): void => {
        const waypoint = get().waypoints.find((candidate) => candidate.id === id);
        const obstacle = waypoint
            ? get().obstacles.find((candidate) => candidate.id === waypoint.obstacleId)
            : undefined;
        const outputControlOffset = waypoint
            && obstacle
            && (waypoint.outCtrlRelX === undefined || waypoint.outCtrlRelY === undefined)
            ? waypoint.ctrlRelX !== undefined && waypoint.ctrlRelY !== undefined
                ? { x: waypoint.ctrlRelX, y: waypoint.ctrlRelY }
                : getDefaultControlOffset(
                      waypoint,
                      obstacle,
                      waypoint.node === 'entry' ? 'exit' : 'entry',
                  )
            : undefined;

        set((state) => ({
            waypoints: state.waypoints.map((waypoint) =>
                waypoint.id === id
                    ? {
                          ...waypoint,
                          ctrlRelX,
                          ctrlRelY,
                          ...(outputControlOffset
                              ? {
                                    outCtrlRelX: outputControlOffset.x,
                                    outCtrlRelY: outputControlOffset.y,
                                }
                              : {}),
                      }
                    : waypoint,
            ),
        }));
    },

    setWaypointOutputControlOffset: (id: string, outCtrlRelX: number, outCtrlRelY: number): void => {
        set((state) => ({
            waypoints: state.waypoints.map((waypoint) =>
                waypoint.id === id ? { ...waypoint, outCtrlRelX, outCtrlRelY } : waypoint,
            ),
        }));
    },

    setSelectedWaypointId: (id: string | null): void => {
        set({
            selectedWaypointId: id,
            // Mutual exclusion: selecting a number deselects the obstacle.
            selectedId: null,
        });
    },

    setWaypoints: (waypoints: Waypoint[]): void => {
        set({ waypoints, selectedWaypointId: null });
    },
});
