import { describe, expect, it } from 'vitest';
import {
    buildTrajectorySegments,
    controlOffsetFromWorld,
    findNearestAttachment,
    getBezierMidpoint,
    getControlWorldPosition,
    getDefaultControlOffset,
    getOutputControlWorldPosition,
    getWaypointWorldPosition,
    outputControlOffsetFromWorld,
} from '../../services/trajectoryGeometry';
import { TRAJECTORY_CONTROL_LENGTH_PX } from '../../constants/canvasDefaults';
import type { Obstacle } from '../../types/obstacleTypes';
import type { Waypoint } from '../../types/trajectoryTypes';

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

const makeWaypoint = (overrides: Partial<Waypoint> = {}): Waypoint => ({
    id: 'w1',
    obstacleId: 'o1',
    node: 'entry',
    relX: 0,
    relY: 0,
    ...overrides,
});

describe('getWaypointWorldPosition', () => {
    it('returns the obstacle-relative offset without rotation', () => {
        const position = getWaypointWorldPosition(makeWaypoint({ relX: 100, relY: -60 }), makeObstacle());

        expect(position).toEqual({ x: 600, y: 340 });
    });

    it('rotates the offset with the obstacle (Konva clockwise convention)', () => {
        // Local (100, -60) rotated 90 deg clockwise -> (60, 100).
        const position = getWaypointWorldPosition(makeWaypoint({ relX: 100, relY: -60 }), makeObstacle({ rotation: 90 }));

        expect(position).toEqual({ x: 560, y: 500 });
    });
});

describe('findNearestAttachment', () => {
    const jumpA = makeObstacle({ id: 'a', x: 500, y: 400 });
    const jumpB = makeObstacle({ id: 'b', x: 700, y: 400 });

    it('attaches to the nearest node across all obstacles', () => {
        // A entry node sits at (499, 400).
        const attachment = findNearestAttachment(495, 400, [jumpA, jumpB]);

        expect(attachment?.obstacleId).toBe('a');
        expect(attachment?.node).toBe('entry');
        // Stored offset relative to the obstacle center: 495 - 500 = -5.
        expect(attachment?.relX).toBeCloseTo(-5, 6);
        expect(attachment?.relY).toBeCloseTo(0, 6);
    });

    it('can attach to the exit node of the same obstacle', () => {
        // A exit node sits at (501, 400), closer than B entry (699, 400).
        const attachment = findNearestAttachment(510, 400, [jumpA, jumpB]);

        expect(attachment?.obstacleId).toBe('a');
        expect(attachment?.node).toBe('exit');
        expect(attachment?.relX).toBeCloseTo(10, 6);
    });

    it('stores the offset in the obstacle local frame when rotated', () => {
        const rotated = makeObstacle({ id: 'r', x: 500, y: 400, rotation: 90 });
        // Exit node of a 90-deg rotated jump: local (1, 0) -> world (500, 401).
        const attachment = findNearestAttachment(500, 405, [rotated]);

        expect(attachment?.node).toBe('exit');
        // World offset (0, 5) un-rotated -> local (5, 0).
        expect(attachment?.relX).toBeCloseTo(5, 6);
        expect(attachment?.relY).toBeCloseTo(0, 6);
    });

    it('returns null without obstacles', () => {
        expect(findNearestAttachment(10, 10, [])).toBeNull();
    });
});

describe('getDefaultControlOffset', () => {
    it('extends from the node perpendicular to the obstacle (away from the center)', () => {
        // Jump entry node: local (-1, 0) px -> outward direction (-1, 0).
        const offset = getDefaultControlOffset(makeWaypoint({ node: 'entry' }), makeObstacle());

        expect(offset).toEqual({ x: -TRAJECTORY_CONTROL_LENGTH_PX, y: 0 });
    });

    it('extends outward on the exit side too', () => {
        const offset = getDefaultControlOffset(makeWaypoint({ node: 'exit' }), makeObstacle());

        expect(offset).toEqual({ x: TRAJECTORY_CONTROL_LENGTH_PX, y: 0 });
    });

    it('extends along the row axis for the weave poles end gates', () => {
        // Entry gate: local (0, -120) px -> outward direction (0, -1).
        const offset = getDefaultControlOffset(makeWaypoint({ node: 'entry' }), makeObstacle({ type: 'weavePols' }));

        expect(offset).toEqual({ x: 0, y: -TRAJECTORY_CONTROL_LENGTH_PX });
    });

    it('leaves the tunnel along the extreme chain segment', () => {
        const points = [
            { x: 0, y: -300 },
            { x: 120, y: 0 },
            { x: 0, y: 300 },
        ];
        // Exit tip (0, 300), inner joint (120, 0): direction in px
        // (-48, 120), normalized then scaled by the default length.
        const offset = getDefaultControlOffset(makeWaypoint({ node: 'exit' }), makeObstacle({ type: 'tunnel6m', points }));
        const norm = Math.hypot(-48, 120);

        expect(offset.x).toBeCloseTo((-48 / norm) * TRAJECTORY_CONTROL_LENGTH_PX, 6);
        expect(offset.y).toBeCloseTo((120 / norm) * TRAJECTORY_CONTROL_LENGTH_PX, 6);
    });

    it('falls back to the straight chain when the tunnel has no joints', () => {
        // 500 cm straight chain: entry tip (0, -250 cm), inner (0, -200 cm)
        // -> outward direction (0, -1).
        const offset = getDefaultControlOffset(makeWaypoint({ node: 'entry' }), makeObstacle({ type: 'tunnel5m' }));

        expect(offset).toEqual({ x: 0, y: -TRAJECTORY_CONTROL_LENGTH_PX });
    });
});

describe('getControlWorldPosition / controlOffsetFromWorld', () => {
    it('converts the stored local offset into a world position', () => {
        // Node entry world (499, 400) + offset (10, 20).
        const position = getControlWorldPosition(makeWaypoint({ node: 'entry', ctrlRelX: 10, ctrlRelY: 20 }), makeObstacle());

        expect(position).toEqual({ x: 509, y: 420 });
    });

    it('rotates the offset with the obstacle', () => {
        // Local (10, 20) rotated 90 deg cw -> (-20, 10); node world (500, 399).
        const position = getControlWorldPosition(makeWaypoint({ node: 'entry', ctrlRelX: 10, ctrlRelY: 20 }), makeObstacle({ rotation: 90 }));

        expect(position).toEqual({ x: 480, y: 409 });
    });

    it('falls back to the default perpendicular offset when undefined', () => {
        const position = getControlWorldPosition(makeWaypoint({ node: 'entry' }), makeObstacle());
        const entryNode = { x: 500 - 1, y: 400 };

        expect(position).toEqual({ x: entryNode.x - TRAJECTORY_CONTROL_LENGTH_PX, y: entryNode.y });
    });

    it('round-trips: a dragged world position stores back the same offset', () => {
        const waypoint = makeWaypoint({ node: 'entry', ctrlRelX: 10, ctrlRelY: 20 });
        const world = getControlWorldPosition(waypoint, makeObstacle({ rotation: 90 }));
        const offset = controlOffsetFromWorld(waypoint, makeObstacle({ rotation: 90 }), world.x, world.y);

        expect(offset.x).toBeCloseTo(10, 6);
        expect(offset.y).toBeCloseTo(20, 6);
    });
});

describe('outgoing trajectory control point', () => {
    it('uses its own offset independently of the attached-node control', () => {
        const waypoint = makeWaypoint({
            node: 'entry',
            ctrlRelX: 10,
            ctrlRelY: 20,
            outCtrlRelX: 30,
            outCtrlRelY: -15,
        });
        const obstacle = makeObstacle();
        const position = getOutputControlWorldPosition(waypoint, obstacle);
        const offset = outputControlOffsetFromWorld(waypoint, obstacle, position.x, position.y);

        // The output node is the obstacle exit at (501, 400).
        expect(position).toEqual({ x: 531, y: 385 });
        expect(offset.x).toBeCloseTo(30, 6);
        expect(offset.y).toBeCloseTo(-15, 6);
        expect(getControlWorldPosition(waypoint, obstacle)).toEqual({ x: 509, y: 420 });
    });

    it('reuses legacy control offsets when an output offset is absent', () => {
        const waypoint = makeWaypoint({ node: 'entry', ctrlRelX: 10, ctrlRelY: 20 });

        expect(getOutputControlWorldPosition(waypoint, makeObstacle())).toEqual({ x: 511, y: 420 });
    });
});

describe('getBezierMidpoint', () => {
    it('returns the curve point at t = 0.5', () => {
        // (501 + 3 * 541 + 3 * 659 + 699) / 8 = 600.
        expect(getBezierMidpoint([501, 400, 541, 400, 659, 400, 699, 400])).toEqual({ x: 600, y: 400 });
    });

    it('follows the control points away from the chord', () => {
        // Straight chord from (0, 0) to (100, 0), controls pulled to y = 100:
        // midpoint x = 50, y = (0 + 300 + 300 + 0) / 8 = 75.
        expect(getBezierMidpoint([0, 0, 0, 100, 100, 100, 100, 0])).toEqual({ x: 50, y: 75 });
    });
});

describe('buildTrajectorySegments', () => {
    it('builds a cubic Bezier between the nodes of consecutive waypoints', () => {
        const jumpA = makeObstacle({ id: 'a', x: 500, y: 400 });
        const jumpB = makeObstacle({ id: 'b', x: 700, y: 400 });
        // Each number marks its obstacle entry; the segment starts at A's opposite node.
        const waypoints = [
            makeWaypoint({ id: 'w1', obstacleId: 'a', node: 'entry', relX: -20, relY: 0 }),
            makeWaypoint({ id: 'w2', obstacleId: 'b', node: 'entry', relX: -20, relY: 0 }),
        ];

        const segments = buildTrajectorySegments(waypoints, [jumpA, jumpB]);

        expect(segments).toHaveLength(1);
        // P0 = A exit (501, 400); P1 = default ctrl (40 px outward) = (541, 400);
        // P2 = default ctrl of B entry (40 px outward = -x) = (659, 400);
        // P3 = B entry (699, 400).
        expect(segments[0].points).toEqual([501, 400, 541, 400, 659, 400, 699, 400]);
        expect(segments[0].fromWaypointId).toBe('w1');
        expect(segments[0].toWaypointId).toBe('w2');
    });

    it('starts at the node opposite the first number and ends at the next number node', () => {
        const jumpA = makeObstacle({ id: 'a', x: 500, y: 400 });
        const jumpB = makeObstacle({ id: 'b', x: 700, y: 400 });
        const waypoints = [
            makeWaypoint({ id: 'w1', obstacleId: 'a', node: 'exit', relX: 20 }),
            makeWaypoint({ id: 'w2', obstacleId: 'b', node: 'exit', relX: 20 }),
        ];

        const [segment] = buildTrajectorySegments(waypoints, [jumpA, jumpB]);

        // Number 1 is on A's exit, so the segment leaves A via its entry.
        // Number 2 is on B's exit, so the segment enters B at that same node.
        expect(segment.points).toEqual([499, 400, 459, 400, 741, 400, 701, 400]);
    });

    it('uses the outgoing waypoint control for the trajectory output node', () => {
        const jumpA = makeObstacle({ id: 'a', x: 500, y: 400 });
        const jumpB = makeObstacle({ id: 'b', x: 700, y: 400 });
        const waypoints = [
            makeWaypoint({ id: 'w1', obstacleId: 'a', node: 'entry', ctrlRelX: -10, ctrlRelY: 15, outCtrlRelX: 25, outCtrlRelY: -12 }),
            makeWaypoint({ id: 'w2', obstacleId: 'b', node: 'entry', relX: -20 }),
        ];

        const [segment] = buildTrajectorySegments(waypoints, [jumpA, jumpB]);

        // Outgoing control is offset from A exit (501, 400); incoming remains
        // the independent default offset from B entry.
        expect(segment.points).toEqual([501, 400, 526, 388, 659, 400, 699, 400]);
    });

    it('produces one segment between each consecutive pair (N to N + 1)', () => {
        const jumpA = makeObstacle({ id: 'a', x: 500, y: 400 });
        const waypoints = [
            makeWaypoint({ id: 'w1', obstacleId: 'a', node: 'exit', relX: 20 }),
            makeWaypoint({ id: 'w2', obstacleId: 'a', node: 'entry', relX: -20 }),
            makeWaypoint({ id: 'w3', obstacleId: 'a', node: 'exit', relX: 20, relY: 10 }),
        ];

        expect(buildTrajectorySegments(waypoints, [jumpA])).toHaveLength(2);
    });

    it('skips waypoints whose obstacle disappeared', () => {
        const jumpA = makeObstacle({ id: 'a', x: 500, y: 400 });
        const waypoints = [
            makeWaypoint({ id: 'w1', obstacleId: 'a', node: 'exit' }),
            makeWaypoint({ id: 'w2', obstacleId: 'ghost', node: 'entry' }),
        ];

        expect(buildTrajectorySegments(waypoints, [jumpA])).toHaveLength(0);
    });

    it('produces no segment with fewer than two waypoints', () => {
        const jumpA = makeObstacle({ id: 'a', x: 500, y: 400 });

        expect(buildTrajectorySegments([], [jumpA])).toHaveLength(0);
        expect(buildTrajectorySegments([makeWaypoint()], [jumpA])).toHaveLength(0);
    });
});
