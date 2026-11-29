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
 * components): the anchors are placed per type on the travel axis at the
 * obstacle bounding extremities:
 * - jump / oxer / longJump / tire / seesaw / dogWalk / aFrame: travel axis
 *   = local X, nodes at (+-extent / 2, 0), where the inclined bodies
 *   (seesaw, dog walk, A-frame) use their visible (slope-projected) length;
 * - weave poles / semi weave poles: row along local Y, nodes at the middle
 *   of the end gates, i.e. midway between the two outermost poles of each
 *   end: (0, +-(halfLength - poleSpacing / 2));
 * - tunnels: nodes at the two extreme joints of the chain (obstacle
 *   `points`, or a straight vertical chain derived from the regulated
 *   length when absent).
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
 * Local (cm, pre-ratio) entry and exit points of an obstacle, centered on
 * (0, 0). Exported for the trajectory geometry (US-043): the default
 * control points extend from the nodes along the obstacle local frame.
 * @param obstacle - the obstacle placed on the canvas
 * @returns the local entry and exit points, in cm
 */
export const getLocalAnchors = (obstacle: Obstacle): { entry: TunnelPoint; exit: TunnelPoint } => {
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
        case 'longJump':
            return {
                entry: { x: -LONG_JUMP_DEFAULTS.totalDepth / 2, y: 0 },
                exit: { x: LONG_JUMP_DEFAULTS.totalDepth / 2, y: 0 },
            };
        case 'tire':
            return {
                entry: { x: -TIRE_DEFAULTS.frameSize / 2, y: 0 },
                exit: { x: TIRE_DEFAULTS.frameSize / 2, y: 0 },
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
