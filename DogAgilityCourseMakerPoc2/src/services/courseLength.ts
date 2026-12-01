import {
    METERS_TO_PX,
    TUNNEL_LENGTHS_BY_TYPE,
    isTunnelType,
} from '../constants/canvasDefaults';
import { getLocalTraversalExtents } from './anchorNodes';
import { buildTrajectorySegments } from './trajectoryGeometry';
import type { Obstacle } from '../types/obstacleTypes';
import type { Waypoint } from '../types/trajectoryTypes';

/**
 * Course length estimation (US-044): pure helpers computing the estimated
 * course length from the rendered trajectory geometry (Bezier curves
 * approximated by polyline sampling) combined with the regulated (FCI)
 * traversal length of each numbered obstacle. All computations are pure
 * and framework-free so they can be unit-tested without Konva.
 *
 * Units: trajectories are derived in world canvas px where 1 m =
 * METERS_TO_PX px; obstacle lengths come from the anchor geometry
 * (local cm, 100 cm = 1 m) or, for tunnels, from the regulated tube
 * length directly (the FCI length is measured along the fabric, whatever
 * the curve).
 */

/** Number of polyline samples per cubic Bezier evaluation. */
const BEZIER_SAMPLES = 24;

/**
 * Estimated length of one trajectory segment, in meters (US-049): the
 * rendered Bezier geometry converted from canvas px to meters.
 * @param points - the Konva bezier points [p0x, p0y, p1x, p1y, p2x, p2y, p3x, p3y]
 * @returns the approximated segment length, in meters (unrounded)
 */
export function estimateSegmentLengthMeters(points: number[]): number {
    return estimateBezierLength(points) / METERS_TO_PX;
}

/**
 * Formats a segment length for the on-canvas label (US-049): exactly one
 * digit after the decimal separator (always shown, even when 0), followed
 * by the unit. The decimal separator follows the UI language (fr: comma,
 * en: dot).
 * @param lengthMeters - the segment length, in meters (unrounded)
 * @param language - the active UI language (BCP 47 tag)
 * @returns the formatted label, e.g. "4,8 m" (fr) or "4.8 m" (en)
 */
export function formatSegmentLengthMeters(lengthMeters: number, language: string): string {
    const formatted = new Intl.NumberFormat(language, {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
    }).format(lengthMeters);

    return `${formatted} m`;
}

/**
 * Approximates the length of a cubic Bezier segment by polyline sampling
 * of its rendered geometry.
 * @param points - the Konva bezier points [p0x, p0y, p1x, p1y, p2x, p2y, p3x, p3y]
 * @param sampleCount - the number of curve subdivisions (polyline segments)
 * @returns the approximated curve length, in canvas px
 */
export function estimateBezierLength(points: number[], sampleCount = BEZIER_SAMPLES): number {
    const [p0x, p0y, p1x, p1y, p2x, p2y, p3x, p3y] = points;
    let length = 0;
    let previousX = p0x;
    let previousY = p0y;

    for (let i = 1; i <= sampleCount; i++) {
        const t = i / sampleCount;
        const mt = 1 - t;
        const a = mt * mt * mt;
        const b = 3 * mt * mt * t;
        const c = 3 * mt * t * t;
        const d = t * t * t;
        const x = a * p0x + b * p1x + c * p2x + d * p3x;
        const y = a * p0y + b * p1y + c * p2y + d * p3y;

        length += Math.hypot(x - previousX, y - previousY);
        previousX = x;
        previousY = y;
    }

    return length;
}

/**
 * Estimated traversal length of an obstacle, in meters, from its
 * regulated (FCI) dimensions: the distance between its physical
 * traversal extremities for every type (deliberately independent from
 * the trajectory contact anchors, US-048), and the regulated tube length
 * for the tunnels (their
 * FCI length is measured along the fabric, independent of the curve).
 * @param obstacle - the obstacle placed on the canvas
 * @returns the traversal length in meters
 */
export function getObstacleTraversalLength(obstacle: Obstacle): number {
    if (isTunnelType(obstacle.type)) {
        return TUNNEL_LENGTHS_BY_TYPE[obstacle.type as keyof typeof TUNNEL_LENGTHS_BY_TYPE] / 100;
    }

    const anchors = getLocalTraversalExtents(obstacle);
    const distanceCm = Math.hypot(
        anchors.exit.x - anchors.entry.x,
        anchors.exit.y - anchors.entry.y,
    );

    return distanceCm / 100;
}

/**
 * Estimates the total course length, in meters: for every numbered
 * waypoint, the traversal length of its obstacle, plus the length of
 * every derived Bezier trajectory between consecutive waypoints (start
 * at number 1, arrival at the last number). Waypoints whose obstacle
 * disappeared are skipped. Rotation-invariant: obstacle lengths come
 * from the anchor geometry and Bezier points are world-space.
 * @param waypoints - the ordered waypoints (array index = number - 1)
 * @param obstacles - the placed obstacles
 * @returns the estimated course length in meters (unrounded)
 */
export function estimateCourseLength(waypoints: Waypoint[], obstacles: Obstacle[]): number {
    const byId = new Map(obstacles.map((obstacle) => [obstacle.id, obstacle]));
    let total = 0;

    for (const waypoint of waypoints) {
        const obstacle = byId.get(waypoint.obstacleId);

        if (obstacle) total += getObstacleTraversalLength(obstacle);
    }

    for (const segment of buildTrajectorySegments(waypoints, obstacles)) {
        total += estimateBezierLength(segment.points) / METERS_TO_PX;
    }

    return total;
}
