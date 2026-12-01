import { describe, expect, it, beforeEach, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { TrajectoriesLayer } from '../../components/canvas/trajectoriesLayer';
import { useDrawingStore } from '../../store/useDrawingStore';
import type { Obstacle } from '../../types/obstacleTypes';
import type { Waypoint } from '../../types/trajectoryTypes';

vi.mock('react-konva', async () => await import('./../mocks/reactKonva'));

const UUID_A = '11111111-1111-4111-8111-111111111111';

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
    relX: -50,
    relY: 0,
    ...overrides,
});

const renderLayer = (): ReturnType<typeof render> => render(<TrajectoriesLayer />);

const getLinesByPoints = (container: HTMLElement, prefix: string): Element[] =>
    Array.from(container.querySelectorAll('[data-testid="konva-line"]')).filter((line) =>
        (line.getAttribute('data-points') ?? '').startsWith(prefix),
    );

describe('TrajectoriesLayer (US-043)', () => {
    beforeEach(() => {
        useDrawingStore.setState({
            obstacles: [makeObstacle(UUID_A, 500)],
            waypoints: [],
            selectedWaypointId: null,
            selectedId: null,
            currentShapeType: null,
        });
    });

    it('renders the number square with its number at the derived world position', () => {
        useDrawingStore.setState({ waypoints: [makeWaypoint('w1', { relX: -50 })] });

        const { container, getByTestId } = renderLayer();

        // World position: 500 - 50 = 450, y 400.
        const group = container.querySelector('[data-id="w1"]');

        expect(group?.getAttribute('data-x')).toBe('450');
        expect(group?.getAttribute('data-y')).toBe('400');

        const square = getByTestId('konva-rect');

        expect(square.getAttribute('data-fill')).toBe('#111827');
        expect(square.getAttribute('data-width')).toBe('30');

        // Waypoint index 0 renders as number 1.
        expect(getByTestId('konva-text').getAttribute('data-text')).toBe('1');
    });

    it('renders the dashed line between the number and its attachment node', () => {
        useDrawingStore.setState({ waypoints: [makeWaypoint('w1', { node: 'entry', relX: -50 })] });

        const { container } = renderLayer();

        // A entry node sits at (499, 400); the number at (450, 400).
        const links = getLinesByPoints(container, '[450,400,499,400]');

        expect(links).toHaveLength(1);
    });

    it('renders the automatic Bezier trajectory between consecutive numbers', () => {
        useDrawingStore.setState({
            obstacles: [makeObstacle(UUID_A, 500), makeObstacle('obstacle-b', 700)],
            waypoints: [
                makeWaypoint('w1', { node: 'entry', relX: -20 }),
                makeWaypoint('w2', { obstacleId: 'obstacle-b', node: 'entry', relX: -20 }),
            ],
        });

        const { container } = renderLayer();

        // The curve starts at A's exit and enters B at the node number 2 is attached to.
        const curves = getLinesByPoints(container, '[501,400,541,400,659,400,699,400]');

        expect(curves).toHaveLength(1);
    });

    it('renders a white length label at the middle of each trajectory (US-049)', () => {
        useDrawingStore.setState({
            obstacles: [makeObstacle(UUID_A, 500), makeObstacle('obstacle-b', 692)],
            waypoints: [
                makeWaypoint('w1', { node: 'entry', relX: -1 }),
                makeWaypoint('w2', { obstacleId: 'obstacle-b', node: 'entry', relX: -1 }),
            ],
        });

        const { container } = renderLayer();

        // Segment from A exit (501, 400) to B entry (691, 400): 190 px = 4.75 m,
        // displayed with one decimal in the trajectory color on a white square.
        const labels = Array.from(container.querySelectorAll('[data-testid="konva-text"]'))
            .filter((text) => text.getAttribute('data-text') === '4,8 m');

        expect(labels).toHaveLength(1);
        expect(labels[0].getAttribute('data-fill')).toBe('#0a0a0a');

        const squares = Array.from(container.querySelectorAll('[data-testid="konva-rect"]'))
            .filter((rect) => rect.getAttribute('data-fill') === '#FFFFFF');

        expect(squares).toHaveLength(1);
    });

    it('shows the anchor nodes and the control handles with the trajectory tool', () => {
        useDrawingStore.setState({
            waypoints: [makeWaypoint('w1', { node: 'entry', relX: -50, ctrlRelX: 10, ctrlRelY: 20 })],
            currentShapeType: 'trajectory',
        });

        const { container } = renderLayer();

        // Two anchor nodes for the single jump obstacle.
        const circles = Array.from(container.querySelectorAll('[data-testid="konva-circle"]'));
        const nodes = circles.filter((c) => c.getAttribute('data-x') === '499' || c.getAttribute('data-x') === '501');

        expect(nodes.length).toBe(2);

        // The control handle sits at the node + the stored offset:
        // entry node (499, 400) + (10, 20) = (509, 420).
        const handles = circles.filter((c) => c.getAttribute('data-x') === '509' && c.getAttribute('data-y') === '420');

        expect(handles).toHaveLength(1);
    });

    it('shows a separate draggable control handle at the trajectory output node', () => {
        useDrawingStore.setState({
            obstacles: [makeObstacle(UUID_A, 500), makeObstacle('obstacle-b', 700)],
            waypoints: [
                makeWaypoint('w1', {
                    node: 'entry',
                    outCtrlRelX: 25,
                    outCtrlRelY: -12,
                }),
                makeWaypoint('w2', { obstacleId: 'obstacle-b', node: 'entry' }),
            ],
            currentShapeType: 'trajectory',
        });

        const { container } = renderLayer();
        const outputHandle = Array.from(container.querySelectorAll('[data-testid="konva-circle"]')).find(
            (circle) => circle.getAttribute('data-x') === '526' && circle.getAttribute('data-y') === '388',
        );

        expect(outputHandle).toBeDefined();
    });

    it('does not show the control handles without the trajectory tool', () => {
        useDrawingStore.setState({ waypoints: [makeWaypoint('w1')] });

        const { container } = renderLayer();

        expect(container.querySelectorAll('[data-testid="konva-circle"]')).toHaveLength(0);
    });

    it('moves the number and recomputes the attachment on drag', () => {
        useDrawingStore.setState({ waypoints: [makeWaypoint('w1')], currentShapeType: 'waypoint' });

        const { getByTestId } = renderLayer();

        // The react-konva mock wraps onDragMove with a fixed target (7, 14).
        fireEvent.drag(getByTestId('konva-group'));

        const waypoint = useDrawingStore.getState().waypoints[0];

        // World position (7, 14) -> offset from the obstacle center
        // (500, 400): (-493, -386).
        expect(waypoint.relX).toBe(-493);
        expect(waypoint.relY).toBe(-386);
    });

    it('selects the number on click', () => {
        useDrawingStore.setState({ waypoints: [makeWaypoint('w1')], currentShapeType: 'waypoint' });

        const { getByTestId } = renderLayer();

        fireEvent.click(getByTestId('konva-group'));

        expect(useDrawingStore.getState().selectedWaypointId).toBe('w1');
    });
});
