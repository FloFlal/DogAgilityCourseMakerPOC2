import { describe, expect, it } from 'vitest';
import { getAnchorNodes, getLocalTraversalExtents, isDirectionalType } from '../../services/anchorNodes';
import {
    A_FRAME_VISIBLE_LENGTH,
    DOG_WALK_DEFAULTS,
    DOG_WALK_VISIBLE_LENGTH,
    JUMP_DEFAULTS,
    OBSTACLE_RATIO,
    SEESAW_VISIBLE_LENGTH,
} from '../../constants/canvasDefaults';
import type { Obstacle, TunnelPoint } from '../../types/obstacleTypes';


const makeObstacle = (overrides: Partial<Obstacle> = {}): Obstacle => ({
    id: 'o1',
    type: 'jump',
    x: 500,
    y: 400,
    width: 16,
    height: 92,
    fill: '#1155FF',
    rotation: 0,
    ...overrides,
});

describe('isDirectionalType', () => {
    it('marks seesaw, longJump and oxer as directional', () => {
        expect(isDirectionalType('seesaw')).toBe(true);
        expect(isDirectionalType('longJump')).toBe(true);
        expect(isDirectionalType('oxer')).toBe(true);
    });

    it('marks every other type as bidirectional', () => {
        expect(isDirectionalType('jump')).toBe(false);
        expect(isDirectionalType('tire')).toBe(false);
        expect(isDirectionalType('weavePols')).toBe(false);
        expect(isDirectionalType('semiWeavePols')).toBe(false);
        expect(isDirectionalType('dogWalk')).toBe(false);
        expect(isDirectionalType('aFrame')).toBe(false);
        expect(isDirectionalType('tunnel6m')).toBe(false);
        expect(isDirectionalType('tunnel3m')).toBe(false);
    });
});

describe('getAnchorNodes - obstacles with travel axis on local X', () => {
    it('places the jump nodes on both faces of the bar (US-048)', () => {
        const nodes = getAnchorNodes(makeObstacle());

        expect(nodes.directional).toBe(false);
        // 5 cm bar thickness / 2 = 2.5 cm on each side of the bar -> 1 px.
        expect(nodes.entry).toEqual({ x: 500 - (JUMP_DEFAULTS.barThickness / 2 / OBSTACLE_RATIO), y: 400 });
        expect(nodes.exit).toEqual({ x: 500 + (JUMP_DEFAULTS.barThickness / 2 / OBSTACLE_RATIO), y: 400 });
    });

    it('places the oxer nodes on the outer face of each bar (US-048)', () => {
        const nodes = getAnchorNodes(makeObstacle({ type: 'oxer' }));

        expect(nodes.directional).toBe(true);
        // (60 spread + 5 bar thickness) cm / 2 / 2.5 = 13 px on each side.
        expect(nodes.entry).toEqual({ x: 500 - 13, y: 400 });
        expect(nodes.exit).toEqual({ x: 500 + 13, y: 400 });
    });

    it('places the longJump nodes at both ends of the total board depth', () => {
        const nodes = getAnchorNodes(makeObstacle({ type: 'longJump' }));

        expect(nodes.directional).toBe(true);
        // 120 cm / 2.5 / 2 = 24 px on each side.
        expect(nodes.entry).toEqual({ x: 500 - 24, y: 400 });
        expect(nodes.exit).toEqual({ x: 500 + 24, y: 400 });
    });

    it('places the tire nodes on each side of the tyre circle (US-048)', () => {
        const nodes = getAnchorNodes(makeObstacle({ type: 'tire' }));

        expect(nodes.directional).toBe(false);
        // (60 inner diameter / 2 + 10 rim) cm / 2.5 = 16 px on each side.
        expect(nodes.entry).toEqual({ x: 500 - 16, y: 400 });
        expect(nodes.exit).toEqual({ x: 500 + 16, y: 400 });
    });

    it('places the seesaw nodes on the visible (slope-projected) plank extremities', () => {
        const nodes = getAnchorNodes(makeObstacle({ type: 'seesaw' }));

        expect(nodes.directional).toBe(true);
        const halfPx = SEESAW_VISIBLE_LENGTH / 2 / OBSTACLE_RATIO;
        expect(nodes.entry.x).toBeCloseTo(500 - halfPx, 6);
        expect(nodes.exit.x).toBeCloseTo(500 + halfPx, 6);
        expect(nodes.entry.y).toBe(400);
        expect(nodes.exit.y).toBe(400);
    });

    it('places the dogWalk nodes at the outer ends of the ramps', () => {
        const nodes = getAnchorNodes(makeObstacle({ type: 'dogWalk' }));

        expect(nodes.directional).toBe(false);
        const halfPx = (DOG_WALK_DEFAULTS.elementLength / 2 + DOG_WALK_VISIBLE_LENGTH) / OBSTACLE_RATIO;
        expect(nodes.entry.x).toBeCloseTo(500 - halfPx, 6);
        expect(nodes.exit.x).toBeCloseTo(500 + halfPx, 6);
    });

    it('places the aFrame nodes at the outer ends of the two ramps', () => {
        const nodes = getAnchorNodes(makeObstacle({ type: 'aFrame' }));

        expect(nodes.directional).toBe(false);
        const halfPx = A_FRAME_VISIBLE_LENGTH / OBSTACLE_RATIO;
        expect(nodes.entry.x).toBeCloseTo(500 - halfPx, 6);
        expect(nodes.exit.x).toBeCloseTo(500 + halfPx, 6);
    });
});

describe('getLocalTraversalExtents - physical extremities for the length estimation (US-044)', () => {
    it('keeps the jump extents at both ends of the hurdle depth, independent from the contact anchors', () => {
        const extents = getLocalTraversalExtents(makeObstacle());

        // 40 cm hurdle depth: 20 cm on each side -> 8 px.
        expect(extents.entry).toEqual({ x: -JUMP_DEFAULTS.hurdleDepth / 2, y: 0 });
        expect(extents.exit).toEqual({ x: JUMP_DEFAULTS.hurdleDepth / 2, y: 0 });
        expect(getAnchorNodes(makeObstacle()).entry.x).not.toBe(500 - (JUMP_DEFAULTS.hurdleDepth / 2 / OBSTACLE_RATIO));
    });

    it('keeps the oxer extents at both ends of the spread + hurdle depth', () => {
        const extents = getLocalTraversalExtents(makeObstacle({ type: 'oxer' }));

        // (60 spread + 40 depth) cm: 50 cm on each side.
        expect(extents.entry).toEqual({ x: -50, y: 0 });
        expect(extents.exit).toEqual({ x: 50, y: 0 });
    });

    it('keeps the tire extents at both sides of the frame', () => {
        const extents = getLocalTraversalExtents(makeObstacle({ type: 'tire' }));

        // 100 cm frame: 50 cm on each side.
        expect(extents.entry).toEqual({ x: -50, y: 0 });
        expect(extents.exit).toEqual({ x: 50, y: 0 });
    });
});

describe('getAnchorNodes - weave poles', () => {
    it('places the weave poles nodes at the middle of the end gates', () => {
        const nodes = getAnchorNodes(makeObstacle({ type: 'weavePols' }));

        expect(nodes.directional).toBe(false);
        // Gate middle: (12 - 1) * 60 / 2 - 60 / 2 = 300 cm from the center.
        expect(nodes.entry).toEqual({ x: 500, y: 400 - (300 / OBSTACLE_RATIO) });
        expect(nodes.exit).toEqual({ x: 500, y: 400 + (300 / OBSTACLE_RATIO) });
    });

    it('places the semi weave poles nodes at the middle of the end gates', () => {
        const nodes = getAnchorNodes(makeObstacle({ type: 'semiWeavePols' }));

        expect(nodes.directional).toBe(false);
        // Gate middle: (6 - 1) * 60 / 2 - 60 / 2 = 120 cm from the center.
        expect(nodes.entry).toEqual({ x: 500, y: 400 - (120 / OBSTACLE_RATIO) });
        expect(nodes.exit).toEqual({ x: 500, y: 400 + (120 / OBSTACLE_RATIO) });
    });
});

describe('getAnchorNodes - tunnels', () => {
    it('places the nodes on the extreme joints of the stored chain', () => {
        const points: TunnelPoint[] = [
            { x: 0, y: -300 },
            { x: 120, y: 0 },
            { x: 0, y: 300 },
        ];
        const nodes = getAnchorNodes(makeObstacle({ type: 'tunnel6m', points }));

        expect(nodes.directional).toBe(false);
        // Local cm / 2.5: -300 cm -> -120 px on y.
        expect(nodes.entry).toEqual({ x: 500, y: 400 - (300 / OBSTACLE_RATIO) });
        expect(nodes.exit).toEqual({ x: 500, y: 400 + (300 / OBSTACLE_RATIO) });
    });

    it('falls back to a straight chain derived from the regulated length', () => {
        const nodes = getAnchorNodes(makeObstacle({ type: 'tunnel5m' }));

        expect(nodes.directional).toBe(false);
        // 500 cm -> 10 segments of 50 cm, half = 250 cm -> 100 px on y.
        expect(nodes.entry).toEqual({ x: 500, y: 400 - (250 / OBSTACLE_RATIO) });
        expect(nodes.exit).toEqual({ x: 500, y: 400 + (250 / OBSTACLE_RATIO) });
    });
});

describe('getAnchorNodes - rotation', () => {
    it('rotates the nodes around the obstacle center (Konva clockwise convention)', () => {
        const nodes = getAnchorNodes(makeObstacle({ rotation: 90 }));

        // Local entry (-1 px, 0) rotated 90 deg clockwise goes to (0, -1 px).
        expect(nodes.entry).toEqual({ x: 500, y: 400 - (JUMP_DEFAULTS.barThickness / 2 / OBSTACLE_RATIO) });
        expect(nodes.exit).toEqual({ x: 500, y: 400 + (JUMP_DEFAULTS.barThickness / 2 / OBSTACLE_RATIO) });
    });

    it('keeps the nodes on the axis for a 180 deg rotation', () => {
        const nodes = getAnchorNodes(makeObstacle({ rotation: 180 }));

        expect(nodes.entry).toEqual({ x: 500 + (JUMP_DEFAULTS.barThickness / 2 / OBSTACLE_RATIO), y: 400 });
        expect(nodes.exit).toEqual({ x: 500 - (JUMP_DEFAULTS.barThickness / 2 / OBSTACLE_RATIO), y: 400 });
    });

    it('rotates the tunnel chain joints around the obstacle center', () => {
        const points: TunnelPoint[] = [
            { x: -250, y: 0 },
            { x: 250, y: 0 },
        ];
        const nodes = getAnchorNodes(makeObstacle({ type: 'tunnel5m', points, rotation: 90 }));

        // Local entry (-250 cm = -100 px, 0) rotated 90 deg cw -> (0, -100 px).
        expect(nodes.entry).toEqual({ x: 500, y: 400 - 100 });
        expect(nodes.exit).toEqual({ x: 500, y: 400 + 100 });
    });
});
