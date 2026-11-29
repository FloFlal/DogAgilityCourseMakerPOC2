import { describe, expect, it, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ObstaclesLayer } from '../../components/canvas/obstaclesLayer';
import { TransformerComponent } from '../../components/canvas/transformerComponent';
import { useDrawingStore } from '../../store/useDrawingStore';
import type { Obstacle } from '../../types/obstacleTypes';

vi.mock('react-konva', async () => await import('./../mocks/reactKonva'));

const makeObstacle = (id: string, type: Obstacle['type']): Obstacle => ({
    id,
    type,
    x: 0,
    y: 0,
    width: 25,
    height: 25,
    fill: '#3b82f6',
    rotation: 0,
});

const noop = (): void => undefined;

describe('ObstaclesLayer', () => {
    beforeEach(() => {
        useDrawingStore.setState({ obstacles: [], selectedId: null });
    });

    it('rend chaque type d\'obstacle avec son identifiant', () => {
        useDrawingStore.setState({
            obstacles: [
                makeObstacle('jump-1', 'jump'),
                makeObstacle('oxer-1', 'oxer'),
                makeObstacle('lj-1', 'longJump'),
                makeObstacle('tire-1', 'tire'),
                makeObstacle('seesaw-1', 'seesaw'),
                makeObstacle('walk-1', 'dogWalk'),
                makeObstacle('aframe-1', 'aFrame'),
                makeObstacle('weave-1', 'weavePols'),
                makeObstacle('semi-weave-1', 'semiWeavePols'),
                makeObstacle('tunnel-6m', 'tunnel6m'),
                makeObstacle('tunnel-3m', 'tunnel3m'),
            ],
        });

        const shapes = useDrawingStore.getState().obstacles;

        render(
            <ObstaclesLayer
                shapes={shapes}
                selectedId={null}
                onSelect={noop}
                onDragStart={noop}
                onDragEnd={noop}
                onTransformEnd={noop}
            />
        );

        const groups = screen.getAllByTestId('konva-group');

        expect(groups.map((g) => g.getAttribute('data-id'))).toEqual([
            'jump-1',
            'oxer-1',
            'lj-1',
            'tire-1',
            'seesaw-1',
            'walk-1',
            'aframe-1',
            'weave-1',
            'semi-weave-1',
            'tunnel-6m',
            'tunnel-3m',
        ]);
    });

    it('re-renders already-placed obstacles with the global store colors (US-036)', () => {
        useDrawingStore.setState({
            obstacles: [makeObstacle('tunnel-1', 'tunnel3m')],
            primaryColor: '#1155FF',
            secondaryColor: '#F59E0B',
        });

        const shapes = useDrawingStore.getState().obstacles;
        const { rerender } = render(
            <ObstaclesLayer
                shapes={shapes}
                selectedId={null}
                onSelect={noop}
                onDragStart={noop}
                onDragEnd={noop}
                onTransformEnd={noop}
            />
        );

        // Change the global primary color: the already-placed tunnel must
        // be re-rendered with the new color (no re-placement needed).
        useDrawingStore.getState().setPrimaryColor('#ff0000');
        rerender(
            <ObstaclesLayer
                shapes={useDrawingStore.getState().obstacles}
                selectedId={null}
                onSelect={noop}
                onDragStart={noop}
                onDragEnd={noop}
                onTransformEnd={noop}
            />
        );

        const fills = screen.getAllByTestId('konva-rect').map((r) => r.getAttribute('data-fill'));

        expect(fills).toContain('#ff0000');
        expect(fills).not.toContain('#1155FF');
    });

    it('ignore les types d\'obstacles non supportés', () => {
        // Les 13 types réglementaires sont désormais tous dessinés ; on vérifie
        // quand même la garde contre un type inconnu (données importées).
        useDrawingStore.setState({ obstacles: [makeObstacle('bogus-1', 'bogus' as Obstacle['type'])] });

        const shapes = useDrawingStore.getState().obstacles;

        render(
            <ObstaclesLayer
                shapes={shapes}
                selectedId={null}
                onSelect={noop}
                onDragStart={noop}
                onDragEnd={noop}
                onTransformEnd={noop}
            />
        );

        expect(screen.queryAllByTestId('konva-group')).toHaveLength(0);
    });
});

describe('TransformerComponent', () => {
    it('rend le transformer sans obstacle sélectionné', () => {
        render(<TransformerComponent selectedId={null} />);

        expect(screen.getByTestId('konva-transformer')).toBeTruthy();
    });
});
