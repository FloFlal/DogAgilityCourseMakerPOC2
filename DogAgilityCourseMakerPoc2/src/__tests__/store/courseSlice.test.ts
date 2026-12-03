import { describe, expect, it, beforeEach } from 'vitest';
import { useDrawingStore } from '../../store/useDrawingStore';
import type { Obstacle } from '../../types/obstacleTypes';
import type { BackgroundImage } from '../../types/backgroundImageTypes';

const makeObstacle = (id: string, x: number): Obstacle => ({
    id,
    type: 'jump',
    x,
    y: 20,
    width: 25,
    height: 25,
    fill: '#3b82f6',
    rotation: 0,
});

const VALID_OBSTACLE = makeObstacle('11111111-1111-4111-8111-111111111111', 10);

const makeBackgroundImage = (id: string): BackgroundImage => ({
    id,
    src: 'data:image/png;base64,AAAA',
    name: 'ground.png',
    x: 10,
    y: 20,
    width: 300,
    height: 200,
    rotation: 0,
    opacity: 0.5,
    visible: true,
    locked: false,
});

const VALID_IMAGE = makeBackgroundImage('33333333-3333-4333-8333-333333333333');

describe('Slice parcours (import/export via le store)', () => {
    beforeEach(() => {
        useDrawingStore.setState({
            obstacles: [],
            backgroundImages: [],
            selectedId: null,
            selectedBackgroundImageId: null,
            importError: null,
        });
    });

    it('importe les obstacles et réinitialise la sélection', () => {
        useDrawingStore.setState({ selectedId: 'obstacle-courant' });

        const result = useDrawingStore.getState().importFromJson(JSON.stringify([VALID_OBSTACLE]));

        expect(result.success).toBe(true);
        const state = useDrawingStore.getState();
        expect(state.obstacles).toHaveLength(1);
        expect(state.obstacles[0].id).toBe(VALID_OBSTACLE.id);
        expect(state.selectedId).toBeNull();
        expect(state.importError).toBeNull();
    });

    it('imports background images and clears the background image selection (US-052)', () => {
        useDrawingStore.setState({ selectedBackgroundImageId: VALID_IMAGE.id });

        const result = useDrawingStore.getState().importFromJson(
            JSON.stringify({ obstacles: [VALID_OBSTACLE], backgroundImages: [VALID_IMAGE] }),
        );

        expect(result.success).toBe(true);
        const state = useDrawingStore.getState();
        expect(state.backgroundImages).toHaveLength(1);
        expect(state.backgroundImages[0].id).toBe(VALID_IMAGE.id);
        expect(state.selectedBackgroundImageId).toBeNull();
    });

    it('enregistre une erreur d\'import en cas de JSON invalide', () => {
        const result = useDrawingStore.getState().importFromJson('not json');

        expect(result.success).toBe(false);
        expect(result.error).toEqual({ code: 'import.errors.invalidJson' });
        const state = useDrawingStore.getState();
        expect(state.importError).toEqual({ code: 'import.errors.invalidJson' });
        expect(state.obstacles).toHaveLength(0);
    });

    it('exporte les obstacles courants en JSON (avec les numéros, US-043)', () => {
        useDrawingStore.setState({ obstacles: [VALID_OBSTACLE] });

        const json = useDrawingStore.getState().exportToJson();

        expect(JSON.parse(json).obstacles).toHaveLength(1);
        expect(JSON.parse(json).obstacles[0].id).toBe(VALID_OBSTACLE.id);
        expect(JSON.parse(json).waypoints).toEqual([]);
        expect(JSON.parse(json).backgroundImages).toEqual([]);
    });

    it('exports background images with the course (US-052)', () => {
        useDrawingStore.setState({ obstacles: [VALID_OBSTACLE], backgroundImages: [VALID_IMAGE] });

        const json = useDrawingStore.getState().exportToJson();

        const course = JSON.parse(json) as { backgroundImages: BackgroundImage[] };
        expect(course.backgroundImages).toHaveLength(1);
        expect(course.backgroundImages[0]).toEqual(VALID_IMAGE);
    });

    it('partitions the imported course with the tunnels first, relative order kept (US-039)', () => {
        const tunnel = (id: string): Obstacle => ({ ...makeObstacle(id, 1), type: 'tunnel4m' });
        const legacy = [
            makeObstacle('21111111-1111-4111-8111-111111111111', 10),
            tunnel('31111111-1111-4111-8111-111111111111'),
            makeObstacle('41111111-1111-4111-8111-111111111111', 30),
            tunnel('51111111-1111-4111-8111-111111111111'),
        ];

        const result = useDrawingStore.getState().importFromJson(JSON.stringify(legacy));

        expect(result.success).toBe(true);
        const types = useDrawingStore.getState().obstacles.map((shape) => shape.type);
        // Tunnels first (legacy relative order preserved), then the others.
        expect(types).toEqual(['tunnel4m', 'tunnel4m', 'jump', 'jump']);
    });

    it('efface l\'erreur d\'import courante', () => {
        useDrawingStore.setState({ importError: { code: 'import.errors.invalidJson' } });

        useDrawingStore.getState().clearImportError();

        expect(useDrawingStore.getState().importError).toBeNull();
    });

    it('supprime un obstacle non sélectionné sans perdre la sélection', () => {
        const first = makeObstacle('obstacle-1', 0);
        const second = makeObstacle('obstacle-2', 100);
        useDrawingStore.setState({ obstacles: [first, second], selectedId: 'obstacle-1' });

        useDrawingStore.getState().deleteShape('obstacle-2');

        const state = useDrawingStore.getState();
        expect(state.obstacles).toHaveLength(1);
        expect(state.selectedId).toBe('obstacle-1');
    });
});
