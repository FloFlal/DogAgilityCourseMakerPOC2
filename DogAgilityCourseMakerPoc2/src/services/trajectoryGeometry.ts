import {
    OBSTACLE_RATIO,
    TRAJECTORY_CONTROL_LENGTH_PX,
    TUNNEL_LENGTHS_BY_TYPE,
    isTunnelType,
} from '../constants/canvasDefaults';
import { getAnchorNodes, getLocalAnchors } from './anchorNodes';
import { createStraightChain } from './tunnelChain';
import type { Obstacle } from '../types/obstacleTypes';
import type { TrajectorySegment, Waypoint } from '../types/trajectoryTypes';

/**
 * Trajectory geometry (US-043): pure helpers deriving the world-space
 * rendering data of the numbered waypoints and of the automatic Bezier
 * trajectories. All computations are pure and framework-free so they can
 * be unit-tested without Konva.
 *
 * Model (see trajectoryTypes.ts): a waypoint stores its position relative
 * to the attached obstacle center, in the obstacle local px frame
 * (un-rotated), so its world position is derived from the obstacle: the
 * number follows obstacle moves and rotates with it. Each waypoint owns an
 * incoming control point at its attached node and an outgoing control point
 * at the opposite node. Both offsets use the same local frame; when absent,
 * the default control point extends outward from its node. Legacy outgoing
 * offsets fall back to the incoming offset.
 */

/** Rotates a local offset by the obstacle rotation (Konva clockwise convention). */
function rotateFromObstacle(offset: { x: number; y: number }, obstacle: Obstacle): { x: number; y: number } {
    const rad = (obstacle.rotation * Math.PI) / 180;

    return {
        x: offset.x * Math.cos(rad) - offset.y * Math.sin(rad),
        y: offset.x * Math.sin(rad) + offset.y * Math.cos(rad),
    };
}

/** Inverse rotation (world offset -> obstacle local frame). */
function rotateToObstacle(offset: { x: number; y: number }, obstacle: Obstacle): { x: number; y: number } {
    const rad = (-obstacle.rotation * Math.PI) / 180;

    return {
        x: offset.x * Math.cos(rad) - offset.y * Math.sin(rad),
        y: offset.x * Math.sin(rad) + offset.y * Math.cos(rad),
    };
}

/**
 * Computes the world position of a waypoint from its attached obstacle.
 * @param waypoint - the waypoint
 * @param obstacle - the attached obstacle
 * @returns the world position (canvas px) of the number square center
 */
export function getWaypointWorldPosition(waypoint: Waypoint, obstacle: Obstacle): { x: number; y: number } {
    const rotated = rotateFromObstacle({ x: waypoint.relX, y: waypoint.relY }, obstacle);

    return { x: obstacle.x + rotated.x, y: obstacle.y + rotated.y };
}

/**
 * Result of a nearest-node attachment search: the obstacle owning the
 * nearest node, which node it is, and the waypoint offset to store
 * (relative to that obstacle center, local px frame).
 */
export interface Attachment {
  obstacleId: string;
  node: 'entry' | 'exit';
  relX: number;
  relY: number;
}

/**
 * Finds the anchor node closest to a world position, across every placed
 * obstacle (both nodes of each obstacle: for bidirectional types the two
 * nodes are interchangeable, and for directional ones the user places the
 * number where the dog passes, so the nearest node is the right one).
 * @param x - world x (canvas px), typically the pointer position
 * @param y - world y (canvas px)
 * @param obstacles - the placed obstacles
 * @returns the attachment (obstacle, node, stored offset), or null when
 *          there is no obstacle to attach to
 */
export function findNearestAttachment(
    x: number,
    y: number,
    obstacles: Obstacle[],
): Attachment | null {
    let best: { obstacle: Obstacle; node: 'entry' | 'exit'; distance: number } | null = null;

    for (const obstacle of obstacles) {
        const anchors = getAnchorNodes(obstacle);

        for (const role of ['entry', 'exit'] as const) {
            const node = anchors[role];
            const distance = Math.hypot(node.x - x, node.y - y);

            if (best === null || distance < best.distance) {
                best = { obstacle, node: role, distance };
            }
        }
    }

    if (best === null) return null;

    const local = rotateToObstacle({ x: x - best.obstacle.x, y: y - best.obstacle.y }, best.obstacle);

    return { obstacleId: best.obstacle.id, node: best.node, relX: local.x, relY: local.y };
}

/**
 * Computes the default control offset of a waypoint: it extends from the
 * attachment node in the outward direction, perpendicular to the obstacle
 * side (away from the obstacle center through the node; for tunnels, along
 * the extreme chain segment), over TRAJECTORY_CONTROL_LENGTH_PX.
 * @param waypoint - the waypoint (its attachment node is used)
 * @param obstacle - the attached obstacle
 * @returns the control offset in obstacle local px (un-rotated)
 */
export function getDefaultControlOffset(
    waypoint: Waypoint,
    obstacle: Obstacle,
    node: Waypoint['node'] = waypoint.node,
): { x: number; y: number } {
    // Outward unit direction, in obstacle local px.
    let direction: { x: number; y: number };

    if (isTunnelType(obstacle.type)) {
        // Curved tube: leave along the extreme chain segment, away from the
        // tunnel body (straight-chain fallback when the joints are missing).
        const joints = obstacle.points
            ?? createStraightChain(TUNNEL_LENGTHS_BY_TYPE[obstacle.type as keyof typeof TUNNEL_LENGTHS_BY_TYPE]);
        const tip = node === 'entry' ? joints[0] : joints[joints.length - 1];
        const inner = node === 'entry' ? joints[1] : joints[joints.length - 2];
        const dx = (tip.x - inner.x) / OBSTACLE_RATIO;
        const dy = (tip.y - inner.y) / OBSTACLE_RATIO;
        const length = Math.hypot(dx, dy);

        direction = length > 1e-6 ? { x: dx / length, y: dy / length } : { x: 0, y: node === 'entry' ? -1 : 1 };
    } else {
        // Straight obstacles: away from the obstacle center through the
        // node, i.e. the perpendicular of the obstacle side at the node.
        const localAnchors = getLocalAnchors(obstacle);
        const nodeCm = localAnchors[node];
        const nodePx = { x: nodeCm.x / OBSTACLE_RATIO, y: nodeCm.y / OBSTACLE_RATIO };
        const length = Math.hypot(nodePx.x, nodePx.y);

        direction = length > 1e-6 ? { x: nodePx.x / length, y: nodePx.y / length } : { x: 1, y: 0 };
    }

    return { x: direction.x * TRAJECTORY_CONTROL_LENGTH_PX, y: direction.y * TRAJECTORY_CONTROL_LENGTH_PX };
}

/**
 * Computes the world position of the control point owned by a waypoint
 * (offset from its attachment node, rotated with the obstacle).
 * @param waypoint - the waypoint owning the control point
 * @param obstacle - the attached obstacle
 * @returns the world position (canvas px) of the control point
 */
export function getControlWorldPosition(
    waypoint: Waypoint,
    obstacle: Obstacle,
    node: Waypoint['node'] = waypoint.node,
): { x: number; y: number } {
    const offset = waypoint.ctrlRelX !== undefined && waypoint.ctrlRelY !== undefined
        ? { x: waypoint.ctrlRelX, y: waypoint.ctrlRelY }
        : getDefaultControlOffset(waypoint, obstacle, node);
    const rotated = rotateFromObstacle(offset, obstacle);
    const anchor = getAnchorNodes(obstacle)[node];

    return { x: anchor.x + rotated.x, y: anchor.y + rotated.y };
}

/**
 * Computes the world position of the outgoing control point for a waypoint.
 * The outgoing curve leaves from the node opposite the waypoint attachment.
 * @param waypoint - the waypoint owning the control point
 * @param obstacle - the attached obstacle
 * @returns the world position of the outgoing control point
 */
export function getOutputControlWorldPosition(
    waypoint: Waypoint,
    obstacle: Obstacle,
): { x: number; y: number } {
    const node = waypoint.node === 'entry' ? 'exit' : 'entry';
    const offset = waypoint.outCtrlRelX !== undefined && waypoint.outCtrlRelY !== undefined
        ? { x: waypoint.outCtrlRelX, y: waypoint.outCtrlRelY }
        : waypoint.ctrlRelX !== undefined && waypoint.ctrlRelY !== undefined
          ? { x: waypoint.ctrlRelX, y: waypoint.ctrlRelY }
          : getDefaultControlOffset(waypoint, obstacle, node);
    const rotated = rotateFromObstacle(offset, obstacle);
    const anchor = getAnchorNodes(obstacle)[node];

    return { x: anchor.x + rotated.x, y: anchor.y + rotated.y };
}

/**
 * Converts a world control-point position into the stored local offset of
 * a waypoint (inverse of getControlWorldPosition): used while dragging a
 * control handle in the trajectory adjustment tool.
 * @param waypoint - the waypoint owning the control point
 * @param obstacle - the attached obstacle
 * @param x - world x of the dragged control point (canvas px)
 * @param y - world y of the dragged control point (canvas px)
 * @returns the control offset in obstacle local px (un-rotated)
 */
export function controlOffsetFromWorld(
    waypoint: Waypoint,
    obstacle: Obstacle,
    x: number,
    y: number,
): { x: number; y: number } {
    const node = getAnchorNodes(obstacle)[waypoint.node];

    return rotateToObstacle({ x: x - node.x, y: y - node.y }, obstacle);
}

/**
 * Converts a dragged outgoing control point into its obstacle-local offset.
 */
export function outputControlOffsetFromWorld(
    waypoint: Waypoint,
    obstacle: Obstacle,
    x: number,
    y: number,
): { x: number; y: number } {
    const node = waypoint.node === 'entry' ? 'exit' : 'entry';
    const anchor = getAnchorNodes(obstacle)[node];

    return rotateToObstacle({ x: x - anchor.x, y: y - anchor.y }, obstacle);
}

/**
 * Builds the derived trajectory segments between consecutive waypoints
 * (number N to number N + 1): a cubic Bezier from the node opposite the
 * first waypoint's attachment (the obstacle exit) to the second waypoint's
 * attached node (the obstacle entry), shaped by the two control points.
 * Only numbered obstacles produce segments (unnumbered obstacles are
 * skipped by design); waypoints whose obstacle disappeared are skipped too.
 * @param waypoints - the ordered waypoints (array index = number - 1)
 * @param obstacles - the placed obstacles
 * @returns the Bezier segments, in course order
 */
export function buildTrajectorySegments(waypoints: Waypoint[], obstacles: Obstacle[]): TrajectorySegment[] {
    const byId = new Map(obstacles.map((obstacle) => [obstacle.id, obstacle]));
    const segments: TrajectorySegment[] = [];

    for (let i = 0; i < waypoints.length - 1; i++) {
        const from = waypoints[i];
        const to = waypoints[i + 1];
        const fromObstacle = byId.get(from.obstacleId);
        const toObstacle = byId.get(to.obstacleId);

        if (!fromObstacle || !toObstacle) continue;

        const fromNode = from.node === 'entry' ? 'exit' : 'entry';
        const p0 = getAnchorNodes(fromObstacle)[fromNode];
        const p1 = getOutputControlWorldPosition(from, fromObstacle);
        const p2 = getControlWorldPosition(to, toObstacle);
        const p3 = getAnchorNodes(toObstacle)[to.node];

        segments.push({
            fromWaypointId: from.id,
            toWaypointId: to.id,
            points: [p0.x, p0.y, p1.x, p1.y, p2.x, p2.y, p3.x, p3.y],
        });
    }

    return segments;
}

/**
 * Middle of a cubic Bezier segment, in world canvas px (US-049): the
 * curve point at t = 0.5, i.e. (P0 + 3 P1 + 3 P2 + P3) / 8. Used to place
 * the segment length label on the curve itself.
 * @param points - the 8 Bezier coordinates [p0x, p0y, p1x, p1y, p2x, p2y, p3x, p3y]
 * @returns the curve midpoint, in world px
 */
export function getBezierMidpoint(points: number[]): { x: number; y: number } {
    const [p0x, p0y, p1x, p1y, p2x, p2y, p3x, p3y] = points;

    return {
        x: (p0x + 3 * p1x + 3 * p2x + p3x) / 8,
        y: (p0y + 3 * p1y + 3 * p2y + p3y) / 8,
    };
}
