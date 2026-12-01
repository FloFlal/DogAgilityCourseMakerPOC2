import { describe, expect, it, beforeEach } from 'vitest';
import { act } from '@testing-library/react';
import {
    estimateBezierLength,
    estimateCourseLength,
    estimateSegmentLengthMeters,
    formatSegmentLengthMeters,
    getObstacleTraversalLength,
} from '../../services/courseLength';
import { selectEstimatedCourseLength } from '../../store/selectors';
import { useDrawingStore } from '../../store/useDrawingStore';
import { SEESAW_VISIBLE_LENGTH } from '../../constants/canvasDefaults';
import type { Obstacle } from '../../types/obstacleTypes';
import type { Waypoint } from '../../types/trajectoryTypes';

const makeObstacle = (id: string, type: Obstacle['type'], x: number, y: number): Obstacle => ({
    id,
    type,
    x,
    y,
    width: 40,
    height: 230,
    fill: '#3b82f6',
    rotation: 0,
});

const makeWaypoint = (
    id: string,
    obstacleId: string,
    node: Waypoint['node'],
    relX: number,
    relY: number,
): Waypoint => ({ id, obstacleId, node, relX, relY });

describe('course length estimation (US-044)', () => {
    describe('estimateBezierLength', () => {
        it('returns the exact straight length for colinear control points', () => {
            // P0 -> P3 straight line, control points on the line.
            expect(estimateBezierLength([0, 0, 10, 0, 20, 0, 30, 0])).toBeCloseTo(30, 6);
            expect(estimateBezierLength([100, 100, 100, 150, 100, 200, 100, 250])).toBeCloseTo(150, 6);
        });

        it('returns a length between the chord and the control polyline for a bent curve', () => {
            const points = [0, 0, 0, 100, 100, 200, 100, 300];
            const chord = Math.hypot(100, 300);
            const polyline = 100 + Math.hypot(100, 100) + 100;
            const length = estimateBezierLength(points);

            expect(length).toBeGreaterThan(chord);
            expect(length).toBeLessThan(polyline);
        });

        it('supports a custom sample count', () => {
            const points = [0, 0, 0, 100, 100, 200, 100, 300];

            // More samples converge to the same value: stable within 1 px.
            expect(Math.abs(estimateBezierLength(points, 8) - estimateBezierLength(points, 64))).toBeLessThan(1);
        });
    });

    describe('segment length label (US-049)', () => {
        it('estimates one segment length in meters from its Bezier points', () => {
            // Straight 30 px segment: 30 / 40 px per meter = 0.75 m.
            expect(estimateSegmentLengthMeters([0, 0, 10, 0, 20, 0, 30, 0])).toBeCloseTo(0.75, 6);
        });

        it('formats the label with exactly one decimal in the UI language', () => {
            // 0.75 m always shows one decimal, rounded half away from zero.
            expect(formatSegmentLengthMeters(0.75, 'fr')).toBe('0,8 m');
            expect(formatSegmentLengthMeters(0.75, 'en')).toBe('0.8 m');
        });

        it('keeps the trailing zero when the length is a whole number', () => {
            expect(formatSegmentLengthMeters(5, 'en')).toBe('5.0 m');
            expect(formatSegmentLengthMeters(5, 'fr')).toBe('5,0 m');
        });
    });

    describe('getObstacleTraversalLength', () => {
        it('uses the FCI distance between the physical extremities of a jump', () => {
            // Jump extents at +-hurdleDepth / 2 = +-20 cm -> 40 cm = 0.4 m.
            expect(getObstacleTraversalLength(makeObstacle('a', 'jump', 300, 200))).toBeCloseTo(0.4, 6);
        });

        it('uses the FCI distance between the physical extremities of an oxer', () => {
            // Oxer extents at +-(spread + hurdleDepth) / 2 = +-50 cm -> 1 m.
            expect(getObstacleTraversalLength(makeObstacle('a', 'oxer', 300, 200))).toBeCloseTo(1, 6);
        });

        it('uses the regulated tube length for tunnels, whatever the curve', () => {
            expect(getObstacleTraversalLength(makeObstacle('a', 'tunnel3m', 300, 200))).toBe(3);
            expect(getObstacleTraversalLength(makeObstacle('a', 'tunnel6m', 300, 200))).toBe(6);
        });

        it('uses the slope-projected visible length for the seesaw', () => {
            // Seesaw extents at +-SEESAW_VISIBLE_LENGTH / 2 -> 350 cm = 3.5 m.
            expect(SEESAW_VISIBLE_LENGTH).toBe(350);
            expect(getObstacleTraversalLength(makeObstacle('a', 'seesaw', 300, 200))).toBeCloseTo(3.5, 6);
        });

        it('is rotation-invariant', () => {
            const rotated = { ...makeObstacle('a', 'jump', 300, 200), rotation: 45 };

            expect(getObstacleTraversalLength(rotated)).toBeCloseTo(0.4, 6);
        });
    });

    describe('estimateCourseLength', () => {
        it('returns 0 without waypoints', () => {
            expect(estimateCourseLength([], [makeObstacle('a', 'jump', 300, 200)])).toBe(0);
        });

        it('counts the traversal length of a single numbered obstacle', () => {
            const obstacles = [makeObstacle('a', 'jump', 300, 200)];
            const waypoints = [makeWaypoint('w1', 'a', 'exit', 1, 0)];

            expect(estimateCourseLength(waypoints, obstacles)).toBeCloseTo(0.4, 6);
        });

        it('sums obstacle lengths and the straight trajectory between two colinear jumps', () => {
            // Jumps 200 px apart: exit node (301, 200), entry node (499, 200),
            // default control points colinear -> trajectory = 198 px = 4.95 m.
            const obstacles = [makeObstacle('a', 'jump', 300, 200), makeObstacle('b', 'jump', 500, 200)];
            const waypoints = [
                makeWaypoint('w1', 'a', 'entry', -1, 0),
                makeWaypoint('w2', 'b', 'entry', -1, 0),
            ];

            expect(estimateCourseLength(waypoints, obstacles)).toBeCloseTo(5.75, 6);
        });

        it('increases when a control point bends the curve', () => {
            const obstacles = [makeObstacle('a', 'jump', 300, 200), makeObstacle('b', 'jump', 500, 200)];
            const straight = [makeWaypoint('w1', 'a', 'entry', -1, 0), makeWaypoint('w2', 'b', 'entry', -1, 0)];
            const bent = [
                { ...makeWaypoint('w1', 'a', 'entry', -1, 0), ctrlRelX: 40, ctrlRelY: 100 },
                makeWaypoint('w2', 'b', 'entry', -1, 0),
            ];

            expect(estimateCourseLength(bent, obstacles)).toBeGreaterThan(estimateCourseLength(straight, obstacles));
        });

        it('skips waypoints whose obstacle disappeared', () => {
            const obstacles = [makeObstacle('b', 'jump', 500, 200)];
            const waypoints = [makeWaypoint('w0', 'ghost', 'exit', 1, 0), makeWaypoint('w2', 'b', 'entry', -1, 0)];

            expect(estimateCourseLength(waypoints, obstacles)).toBeCloseTo(0.4, 6);
        });

        it('grows when an obstacle moves away (live recompute)', () => {
            const obstacles = [makeObstacle('a', 'jump', 300, 200), makeObstacle('b', 'jump', 500, 200)];
            const waypoints = [
                makeWaypoint('w1', 'a', 'entry', -1, 0),
                makeWaypoint('w2', 'b', 'entry', -1, 0),
            ];
            const before = estimateCourseLength(waypoints, obstacles);
            const moved = [obstacles[0], { ...obstacles[1], x: 700 }];

            expect(estimateCourseLength(waypoints, moved)).toBeGreaterThan(before);
        });
    });

    describe('selectEstimatedCourseLength (memoized selector)', () => {
        beforeEach(() => {
            useDrawingStore.setState({ obstacles: [], waypoints: [], selectedWaypointId: null });
        });

        it('recomputes live when an obstacle moves', () => {
            const obstacles = [makeObstacle('a', 'jump', 300, 200), makeObstacle('b', 'jump', 500, 200)];
            const waypoints = [
                makeWaypoint('w1', 'a', 'exit', 1, 0),
                makeWaypoint('w2', 'b', 'entry', -1, 0),
            ];

            useDrawingStore.setState({ obstacles, waypoints });
            const before = selectEstimatedCourseLength(useDrawingStore.getState());

            act(() => {
                useDrawingStore.getState().updateShape('b', { x: 700, y: 200 });
            });

            const after = selectEstimatedCourseLength(useDrawingStore.getState());

            expect(after).toBeGreaterThan(before);
        });
    });
});
