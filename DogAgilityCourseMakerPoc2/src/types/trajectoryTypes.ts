import type { AnchorRole } from './anchorTypes';

/**
 * Waypoint types (US-043): the numbered waypoints marking the course and
 * the derived Bezier trajectory segments.
 *
 * A waypoint is the square number the user places on the course. It is
 * always attached to one obstacle and one of its anchor nodes (US-042):
 * the dashed line links the number to that node, and the trajectory
 * between two consecutive waypoints runs from the attached node of the
 * first one to the attached node of the second one.
 *
 * Follow-the-obstacle model: the waypoint stores its position RELATIVE to
 * the obstacle center, in the obstacle LOCAL px frame (post-ratio,
 * un-rotated). Its world position is therefore derived from the attached
 * obstacle at render time: moving the obstacle moves the number, rotating
 * the obstacle rotates the number around the obstacle center, and the
 * number keeps its position relative to the obstacle.
 */

/** A numbered waypoint attached to an obstacle anchor node. */
export interface Waypoint {
  id: string;
  /** Identifier of the attached obstacle. */
  obstacleId: string;
  /** Which anchor node of the obstacle the waypoint is attached to. */
  node: AnchorRole;
  /** Offset from the obstacle center, in obstacle local px (un-rotated). */
  relX: number;
  relY: number;
  /**
   * Control-point offset from the ATTACHED NODE, in obstacle local px
   * (un-rotated). When absent, the default control point is used: it
   * extends from the node in the outward perpendicular direction
   * (see trajectoryGeometry.ts). Stored per waypoint: each attachment
   * node owns one control point, so a trajectory between two consecutive
   * waypoints is the cubic Bezier joining their nodes through their
   * control points.
   */
  ctrlRelX?: number;
  ctrlRelY?: number;
}

/**
 * A derived trajectory segment between two consecutive waypoints (number N
 * to number N + 1): a cubic Bezier starting at the attached node of the
 * first waypoint, ending at the attached node of the second one, shaped by
 * the two control points.
 */
export interface TrajectorySegment {
  /** Waypoint id the segment starts from (number N). */
  fromWaypointId: string;
  /** Waypoint id the segment ends at (number N + 1). */
  toWaypointId: string;
  /** Cubic Bezier points [P0x, P0y, P1x, P1y, P2x, P2y, P3x, P3y], world px. */
  points: number[];
}
