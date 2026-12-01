import { describe, expect, it, beforeEach } from 'vitest';
import { act } from '@testing-library/react';
import { useDrawingStore } from '../../store/useDrawingStore';
import { getOutputControlWorldPosition } from '../../services/trajectoryGeometry';
import type { Obstacle } from '../../types/obstacleTypes';
import type { Waypoint } from '../../types/trajectoryTypes';

const UUID_A = '11111111-1111-4111-8111-111111111111';
const UUID_B = '22222222-2222-4222-8222-222222222222';

const makeObstacle = (id: string, x: number): Obstacle => ({
    id,
    type: 'jump',
    x,
    y: 400,
    width: 16,
    height: 92,
    fill: '#1155FF',
    rotation: 0,
});

const makeWaypoint = (id: string, overrides: Partial<Waypoint> = {}): Waypoint => ({
    id,
    obstacleId: UUID_A,
    node: 'entry',
    relX: 0,
    relY: 0,
    ...overrides,
});

describe('trajectorySlice (US-043)', () => {
    beforeEach(() => {
        useDrawingStore.setState({
            obstacles: [makeObstacle(UUID_A, 500), makeObstacle(UUID_B, 700)],
            waypoints: [],
            selectedWaypointId: null,
            selectedId: null,
        });
    });

    describe('addWaypoint', () => {
        it('places a number attached to the nearest anchor node', () => {
            act(() => {
                useDrawingStore.getState().addWaypoint(480, 400);
            });

            const waypoints = useDrawingStore.getState().waypoints;

            expect(waypoints).toHaveLength(1);
            expect(waypoints[0].obstacleId).toBe(UUID_A);
            // A entry node sits at (499, 400), 19 px away; B entry (699) is farther.
            expect(waypoints[0].node).toBe('entry');
            // Offset stored relative to the obstacle center: 480 - 500 = -20 px.
            expect(waypoints[0].relX).toBe(-20);
            expect(waypoints[0].relY).toBe(0);
        });

        it('numbers the waypoints in placement order (array order)', () => {
            act(() => {
                useDrawingStore.getState().addWaypoint(480, 400);
                useDrawingStore.getState().addWaypoint(720, 400);
            });

            const waypoints = useDrawingStore.getState().waypoints;

            expect(waypoints).toHaveLength(2);
            expect(typeof waypoints[0].id).toBe('string');
            // The second number is attached to obstacle B (its exit node is closer).
            expect(waypoints[1].obstacleId).toBe(UUID_B);
            expect(waypoints[1].node).toBe('exit');
        });

        it('ignores the click when no obstacle can receive the number', () => {
            useDrawingStore.setState({ obstacles: [] });

            act(() => {
                useDrawingStore.getState().addWaypoint(100, 100);
            });

            expect(useDrawingStore.getState().waypoints).toHaveLength(0);
        });
    });

    describe('moveWaypoint', () => {
        it('recomputes the attachment to the nearest node, possibly another obstacle', () => {
            useDrawingStore.setState({ waypoints: [makeWaypoint('w1', { relX: -20 })] });

            act(() => {
                // Dropped near B entry (699, 400): switches obstacle.
                useDrawingStore.getState().moveWaypoint('w1', 690, 400);
            });

            const waypoint = useDrawingStore.getState().waypoints[0];

            expect(waypoint.obstacleId).toBe(UUID_B);
            expect(waypoint.node).toBe('entry');
            // 690 - 700 = -10 px from the B center.
            expect(waypoint.relX).toBe(-10);
            expect(waypoint.relY).toBe(0);
        });

        it('keeps the course order (the number position in the list is stable)', () => {
            useDrawingStore.setState({
                waypoints: [makeWaypoint('w1', { relX: -20 }), makeWaypoint('w2', { relX: 20, node: 'exit' })],
            });

            act(() => {
                useDrawingStore.getState().moveWaypoint('w2', 505, 400);
            });

            const waypoints = useDrawingStore.getState().waypoints;

            expect(waypoints.map((w) => w.id)).toEqual(['w1', 'w2']);
        });
    });

    describe('deletions', () => {
        it('deletes one waypoint (the others renumber implicitly by array order)', () => {
            useDrawingStore.setState({
                waypoints: [makeWaypoint('w1'), makeWaypoint('w2'), makeWaypoint('w3')],
                selectedWaypointId: 'w2',
            });

            act(() => {
                useDrawingStore.getState().deleteWaypoint('w2');
            });

            const state = useDrawingStore.getState();

            expect(state.waypoints.map((w) => w.id)).toEqual(['w1', 'w3']);
            expect(state.selectedWaypointId).toBeNull();
        });

        it('deletes every waypoint at once', () => {
            useDrawingStore.setState({
                waypoints: [makeWaypoint('w1'), makeWaypoint('w2')],
                selectedWaypointId: 'w1',
            });

            act(() => {
                useDrawingStore.getState().deleteAllWaypoints();
            });

            const state = useDrawingStore.getState();

            expect(state.waypoints).toHaveLength(0);
            expect(state.selectedWaypointId).toBeNull();
        });

        it('deletes the waypoints attached to a deleted obstacle (drawingSlice)', () => {
            useDrawingStore.setState({
                waypoints: [makeWaypoint('w1'), makeWaypoint('w2', { obstacleId: UUID_B })],
            });

            act(() => {
                useDrawingStore.getState().deleteShape(UUID_A);
            });

            const waypoints = useDrawingStore.getState().waypoints;

            expect(waypoints).toHaveLength(1);
            expect(waypoints[0].obstacleId).toBe(UUID_B);
        });
    });

    describe('control point and selection', () => {
        it('stores the Bezier control offset of a waypoint', () => {
            useDrawingStore.setState({ waypoints: [makeWaypoint('w1')] });

            act(() => {
                useDrawingStore.getState().setWaypointControlOffset('w1', 33, -44);
            });

            const waypoint = useDrawingStore.getState().waypoints[0];

            expect(waypoint.ctrlRelX).toBe(33);
            expect(waypoint.ctrlRelY).toBe(-44);
        });

        it('keeps the outgoing control point in place when first editing the incoming control', () => {
            const waypoint = makeWaypoint('w1');
            const obstacle = makeObstacle(UUID_A, 500);
            const initialOutputPosition = getOutputControlWorldPosition(waypoint, obstacle);
            useDrawingStore.setState({ waypoints: [waypoint] });

            act(() => {
                useDrawingStore.getState().setWaypointControlOffset('w1', 33, -44);
            });

            const updatedWaypoint = useDrawingStore.getState().waypoints[0];
            const updatedOutputPosition = getOutputControlWorldPosition(updatedWaypoint, obstacle);

            expect(updatedOutputPosition).toEqual(initialOutputPosition);
            expect(updatedWaypoint.ctrlRelX).toBe(33);
            expect(updatedWaypoint.ctrlRelY).toBe(-44);
        });

        it('stores the outgoing Bezier control offset independently', () => {
            useDrawingStore.setState({ waypoints: [makeWaypoint('w1')] });

            act(() => {
                useDrawingStore.getState().setWaypointOutputControlOffset('w1', 18, -27);
            });

            const waypoint = useDrawingStore.getState().waypoints[0];

            expect(waypoint.outCtrlRelX).toBe(18);
            expect(waypoint.outCtrlRelY).toBe(-27);
            expect(waypoint.ctrlRelX).toBeUndefined();
        });

        it('selects a number and deselects the obstacle (mutual exclusion)', () => {
            useDrawingStore.setState({ selectedId: UUID_A });

            act(() => {
                useDrawingStore.getState().setSelectedWaypointId('w1');
            });

            expect(useDrawingStore.getState().selectedWaypointId).toBe('w1');
            expect(useDrawingStore.getState().selectedId).toBeNull();
        });

        it('replaces the whole list on import and clears the selection', () => {
            useDrawingStore.setState({ waypoints: [makeWaypoint('w1')], selectedWaypointId: 'w1' });

            act(() => {
                useDrawingStore.getState().setWaypoints([makeWaypoint('w9', { obstacleId: UUID_B })]);
            });

            const state = useDrawingStore.getState();

            expect(state.waypoints).toHaveLength(1);
            expect(state.waypoints[0].id).toBe('w9');
            expect(state.selectedWaypointId).toBeNull();
        });

        it('deselects the number when a tool is armed', () => {
            useDrawingStore.setState({ waypoints: [makeWaypoint('w1')], selectedWaypointId: 'w1' });

            act(() => {
                useDrawingStore.getState().setCurrentShapeType('jump');
            });

            expect(useDrawingStore.getState().selectedWaypointId).toBeNull();
        });
    });
});
