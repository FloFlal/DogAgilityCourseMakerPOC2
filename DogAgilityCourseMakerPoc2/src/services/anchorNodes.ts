import {
    A_FRAME_VISIBLE_LENGTH,
    DOG_WALK_DEFAULTS,
    DOG_WALK_VISIBLE_LENGTH,
    JUMP_DEFAULTS,
    LONG_JUMP_DEFAULTS,
    OBSTACLE_RATIO,
    OXER_DEFAULTS,
    SEESAW_VISIBLE_LENGTH,
    SEMI_WEAVE_POLES_DEFAULTS,
    TIRE_DEFAULTS,
    TUNNEL_LENGTHS_BY_TYPE,
    WALL_DEFAULTS,
    WEAVE_POLES_DEFAULTS,
    isTunnelType,
} from '../constants/canvasDefaults';
import { createStraightChain } from './tunnelChain';
import type { AnchorNodes } from '../types/anchorTypes';
import type { Obstacle, ObstacleType, TunnelPoint } from '../types/obstacleTypes';

/**
 * Trajectory anchor nodes (US-042): pure geometry helpers computing, for
 * every obstacle, the two world-space attachment points used by the
 * trajectory feature (US-043) to hook numbered waypoints and Bezier
 * curves. All computations are pure and framework-free so they can be
 * unit-tested without Konva.
 *
 * Semantics: each obstacle exposes two nodes located at its extremities,
 * centered on its width. Directional obstacles (seesaw, long jump, oxer)
 * impose a travel direction: `entry` is the node where the dog starts and
 * `exit` the one where it leaves. Every other type is bidirectional: the
 * two nodes are interchangeable and the caller (US-043) picks the one
 * closest to the incoming/outgoing trajectory; the `entry`/`exit` labels
 * are then meaningless.
 *
 * Local geometry convention (centimeters, pre-ratio, same as the obstacle
 * components): the anchors are placed per type ON the passage the dog
 * actually goes through, so trajectories touch the obstacle:
 * - jump: one node on each face of the bar (local x = ±barThickness / 2);
 * - oxer: one node on the outer face of each bar, entry plane first
 *   (±(spread + barThickness) / 2);
 * - tire: one node on each side of the tyre ring
 *   (±(innerDiameter / 2 + tireThickness));
 * - longJump / seesaw / dogWalk / aFrame: travel axis = local X, nodes at
 *   (±extent / 2, 0), where the inclined bodies (seesaw, dog walk, A-frame)
 *   use their visible (slope-projected) length;
 * - weave poles / semi weave poles: row along local Y, nodes at the middle
 *   of the end gates, i.e. midway between the two outermost poles of each
 *   end: (0, +-(halfLength - poleSpacing / 2));
 * - tunnels: nodes at the two extreme joints of the chain (obstacle
 *   `points`, or a straight vertical chain derived from the regulated
 *   length when absent).
 *
 * The course length estimation (US-044) is deliberately decoupled from
 * these contact anchors: it uses `getLocalTraversalExtents`, which keeps
 * the physical bounding extremities of each obstacle (US-048).
 *
 * World conversion: local centimeters are divided by OBSTACLE_RATIO (same
 * scale as the rendered obstacles), then rotated around the obstacle
 * center (x, y) by its `rotation` in degrees (Konva convention: positive
 * = clockwise in screen coordinates, y down).
 */

/** Obstacle types imposing a fixed travel direction (entry -> exit). */
const DIRECTIONAL_TYPES: ReadonlySet<ObstacleType> = new Set<ObstacleType>([
    'seesaw',
    'longJump',
    'oxer',
]);

/**
 * Whether the obstacle type imposes a travel direction.
 * @param type - the obstacle type to test
 * @returns true for seesaw, longJump and oxer
 */
export const isDirectionalType = (type: ObstacleType): boolean => DIRECTIONAL_TYPES.has(type);

/** Middle of the end gate of a weave-poles row (local cm, signed). */
const weaveGateOffset = (poleCount: number, poleSpacing: number): number =>
    ((poleCount - 1) * poleSpacing) / 2 - poleSpacing / 2;

/**
 * Local (cm, pre-ratio) physical extremities of an obstacle, centered on
 * (0, 0): the bounding ends of the obstacle on its travel axis. Used by
 * the course length estimation (US-044) and deliberately independent from
 * the trajectory contact anchors (`getLocalAnchors`, US-048), which sit
 * closer to the actual passage for jump, oxer and tire.
 * @param obstacle - the obstacle placed on the canvas
 * @returns the local entry and exit extremities, in cm
 */
export const getLocalTraversalExtents = (obstacle: Obstacle): { entry: TunnelPoint; exit: TunnelPoint } => {
    switch (obstacle.type) {
        case 'jump':
            return {
                entry: { x: -JUMP_DEFAULTS.hurdleDepth / 2, y: 0 },
                exit: { x: JUMP_DEFAULTS.hurdleDepth / 2, y: 0 },
            };
        case 'oxer':
            return {
                entry: { x: -(OXER_DEFAULTS.spread + OXER_DEFAULTS.hurdleDepth) / 2, y: 0 },
                exit: { x: (OXER_DEFAULTS.spread + OXER_DEFAULTS.hurdleDepth) / 2, y: 0 },
            };
        case 'tire':
            return {
                entry: { x: -TIRE_DEFAULTS.frameSize / 2, y: 0 },
                exit: { x: TIRE_DEFAULTS.frameSize / 2, y: 0 },
            };
        case 'wall':
            // The panel faces are the physical extremities on the jump axis.
            return {
                entry: { x: -WALL_DEFAULTS.depth / 2, y: 0 },
                exit: { x: WALL_DEFAULTS.depth / 2, y: 0 },
            };
        case 'longJump':
            return {
                entry: { x: -LONG_JUMP_DEFAULTS.totalDepth / 2, y: 0 },
                exit: { x: LONG_JUMP_DEFAULTS.totalDepth / 2, y: 0 },
            };
        case 'seesaw':
            return {
                entry: { x: -SEESAW_VISIBLE_LENGTH / 2, y: 0 },
                exit: { x: SEESAW_VISIBLE_LENGTH / 2, y: 0 },
            };
        case 'dogWalk':
            return {
                entry: { x: -(DOG_WALK_DEFAULTS.elementLength / 2 + DOG_WALK_VISIBLE_LENGTH), y: 0 },
                exit: { x: DOG_WALK_DEFAULTS.elementLength / 2 + DOG_WALK_VISIBLE_LENGTH, y: 0 },
            };
        case 'aFrame':
            return {
                entry: { x: -A_FRAME_VISIBLE_LENGTH, y: 0 },
                exit: { x: A_FRAME_VISIBLE_LENGTH, y: 0 },
            };
        case 'weavePols':
            return {
                entry: { x: 0, y: -weaveGateOffset(WEAVE_POLES_DEFAULTS.poleCount, WEAVE_POLES_DEFAULTS.poleSpacing) },
                exit: { x: 0, y: weaveGateOffset(WEAVE_POLES_DEFAULTS.poleCount, WEAVE_POLES_DEFAULTS.poleSpacing) },
            };
        case 'semiWeavePols':
            return {
                entry: {
                    x: 0,
                    y: -weaveGateOffset(SEMI_WEAVE_POLES_DEFAULTS.poleCount, SEMI_WEAVE_POLES_DEFAULTS.poleSpacing),
                },
                exit: {
                    x: 0,
                    y: weaveGateOffset(SEMI_WEAVE_POLES_DEFAULTS.poleCount, SEMI_WEAVE_POLES_DEFAULTS.poleSpacing),
                },
            };
        case 'tunnel6m':
        case 'tunnel5m':
        case 'tunnel4m':
        case 'tunnel3m': {
            const joints = isTunnelType(obstacle.type)
                ? (obstacle.points ?? createStraightChain(TUNNEL_LENGTHS_BY_TYPE[obstacle.type]))
                : createStraightChain(TUNNEL_LENGTHS_BY_TYPE.tunnel6m);

            return { entry: joints[0], exit: joints[joints.length - 1] };
        }
    }
};

/**
 * Local (cm, pre-ratio) trajectory contact anchors of an obstacle, centered
 * on (0, 0): the two points the incoming and outgoing trajectories must
 * touch (US-048). Jump, oxer and tire use dedicated contact points on the
 * actual passage (bar faces, tyre circle); every other type falls back to
 * the physical extremities (`getLocalTraversalExtents`).
 * @param obstacle - the obstacle placed on the canvas
 * @returns the local entry and exit contact points, in cm
 */
export const getLocalAnchors = (obstacle: Obstacle): { entry: TunnelPoint; exit: TunnelPoint } => {
    switch (obstacle.type) {
        case 'jump':
            // One node on each face of the bar drawn at local x = 0.
            return {
                entry: { x: -JUMP_DEFAULTS.barThickness / 2, y: 0 },
                exit: { x: JUMP_DEFAULTS.barThickness / 2, y: 0 },
            };
        case 'oxer':
            // One node on the outer face of each bar: entry plane at
            // -spread / 2, back plane at +spread / 2, bars barThickness thick.
            return {
                entry: { x: -(OXER_DEFAULTS.spread + OXER_DEFAULTS.barThickness) / 2, y: 0 },
                exit: { x: (OXER_DEFAULTS.spread + OXER_DEFAULTS.barThickness) / 2, y: 0 },
            };
        case 'tire':
            // One node on each side of the tyre ring: outer rim edge at
            // innerDiameter / 2 + tireThickness from the center.
            return {
                entry: { x: -(TIRE_DEFAULTS.innerDiameter / 2 + TIRE_DEFAULTS.tireThickness), y: 0 },
                exit: { x: TIRE_DEFAULTS.innerDiameter / 2 + TIRE_DEFAULTS.tireThickness, y: 0 },
            };
        default:
            return getLocalTraversalExtents(obstacle);
    }
};

/** Converts a local point (cm) to world canvas px, applying the obstacle rotation. */
const toWorld = (local: TunnelPoint, obstacle: Obstacle): { x: number; y: number } => {
    const rad = (obstacle.rotation * Math.PI) / 180;
    const lx = local.x / OBSTACLE_RATIO;
    const ly = local.y / OBSTACLE_RATIO;

    return {
        x: obstacle.x + lx * Math.cos(rad) - ly * Math.sin(rad),
        y: obstacle.y + lx * Math.sin(rad) + ly * Math.cos(rad),
    };
};

/**
 * Computes the two trajectory anchor nodes of an obstacle, in world canvas px.
 * @param obstacle - the obstacle placed on the canvas
 * @returns the entry/exit nodes (world px) and the directionality of the type
 */
export const getAnchorNodes = (obstacle: Obstacle): AnchorNodes => {
    const local = getLocalAnchors(obstacle);

    return {
        entry: toWorld(local.entry, obstacle),
        exit: toWorld(local.exit, obstacle),
        directional: isDirectionalType(obstacle.type),
    };
};
