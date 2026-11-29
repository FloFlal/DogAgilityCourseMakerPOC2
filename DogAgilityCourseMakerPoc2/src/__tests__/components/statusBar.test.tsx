import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { StatusBar } from '../../components/statusBar';
import { useDrawingStore } from '../../store/useDrawingStore';
import type { Obstacle } from '../../types/obstacleTypes';
import type { Waypoint } from '../../types/trajectoryTypes';

const makeObstacle = (id: string, type: Obstacle['type'] = 'jump'): Obstacle => ({
    id,
    type,
    x: 120.6,
    y: 80.3,
    width: 40,
    height: 230,
    fill: '#3b82f6',
    rotation: 0,
});

describe('StatusBar (bandeau d\u2019informations, US-029)', () => {
    beforeEach(() => {
        useDrawingStore.setState({ obstacles: [], selectedId: null, importError: null, waypoints: [], selectedWaypointId: null });
    });

    it("affiche le nombre d'obstacles même sans sélection", () => {
        useDrawingStore.setState({ obstacles: [makeObstacle('a'), makeObstacle('b')] });

        render(<StatusBar />);

        expect(screen.getByTestId('status-count').textContent).toContain('2');
        expect(screen.queryByTestId('status-selected')).toBeNull();
    });

    it('affiche le type traduit et la position arrondie de la sélection', () => {
        useDrawingStore.setState({ obstacles: [makeObstacle('a')], selectedId: 'a' });

        render(<StatusBar />);

        const selected = screen.getByTestId('status-selected');

        // translated type (default language)
        expect(selected.textContent).toContain('Haie');
        // positions rounded to the integer
        expect(selected.textContent).toContain('121');
        expect(selected.textContent).toContain('80');
    });

    it('se met à jour en temps réel (ajout, sélection, suppression)', () => {
        render(<StatusBar />);

        expect(screen.getByTestId('status-count').textContent).toContain('0');

        act(() => {
            useDrawingStore.getState().addShape(10, 20);
        });

        expect(screen.getByTestId('status-count').textContent).toContain('1');

        const id = useDrawingStore.getState().obstacles[0].id;

        act(() => {
            useDrawingStore.getState().setSelectedId(id);
        });

        expect(screen.getByTestId('status-selected')).toBeTruthy();

        act(() => {
            useDrawingStore.getState().deleteShape(id);
        });

        // deleting also removes the selection from the banner
        expect(screen.queryByTestId('status-selected')).toBeNull();
        expect(screen.getByTestId('status-count').textContent).toContain('0');
    });

    it('displays the estimated course length in whole meters when numbers exist (US-044)', () => {
        // Two jumps colinear (same y): 0.4 + 0.4 + 4.585 = 5.385 m -> 5 m.
        const waypoint = (id: string, obstacleId: string, node: Waypoint['node'], relX: number): Waypoint => ({
            id,
            obstacleId,
            node,
            relX,
            relY: 0,
        });

        useDrawingStore.setState({
            obstacles: [makeObstacle('a'), { ...makeObstacle('b'), x: 320 }],
            waypoints: [waypoint('w1', 'a', 'entry', -8), waypoint('w2', 'b', 'entry', -8)],
        });

        render(<StatusBar />);

        expect(screen.getByTestId('status-length').textContent).toContain('Longueur du parcours');
        expect(screen.getByTestId('status-length').textContent).toContain('5');
    });

    it('hides the course length when no number is placed (US-044)', () => {
        useDrawingStore.setState({ obstacles: [makeObstacle('a')] });

        render(<StatusBar />);

        expect(screen.queryByTestId('status-length')).toBeNull();
    });
});
