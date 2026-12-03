import { describe, expect, it, beforeEach } from 'vitest';
import { useDrawingStore } from '../../store/useDrawingStore';
import { FIELD_DEAD_ZONE_PX, METERS_TO_PX } from '../../constants/canvasDefaults';
import type { BackgroundImage } from '../../types/backgroundImageTypes';
import type { Obstacle } from '../../types/obstacleTypes';

/** Field rectangle of the store, in px (defaults read from the field slice). */
const fieldWidthPx = (): number => useDrawingStore.getState().fieldWidthMeters * METERS_TO_PX;
const fieldHeightPx = (): number => useDrawingStore.getState().fieldLengthMeters * METERS_TO_PX;

const makeObstacle = (id: string): Obstacle => ({
    id,
    type: 'jump',
    x: 400,
    y: 300,
    width: 16,
    height: 92,
    fill: '#1155FF',
    rotation: 0,
});

const makeImage = (id: string, overrides: Partial<BackgroundImage> = {}): BackgroundImage => ({
    id,
    src: `data:image/png;base64,${id}`,
    name: `${id}.png`,
    x: 200,
    y: 100,
    width: 300,
    height: 200,
    rotation: 0,
    opacity: 0.5,
    visible: true,
    ...overrides,
    // Keep `locked` always defined even when an override sets it.
    locked: overrides.locked ?? false,
});

describe('backgroundImageSlice (US-052)', () => {
    beforeEach(() => {
        useDrawingStore.setState({
            backgroundImages: [],
            selectedBackgroundImageId: null,
            obstacles: [],
            selectedId: null,
            currentShapeType: 'jump',
        });
    });

    it('adds an image centered on the field with the default opacity of 0.5 and visible', () => {
        useDrawingStore.getState().addBackgroundImage('data:image/png;base64,AAAA', 'course.png', 400, 200);

        const state = useDrawingStore.getState();
        const [image] = state.backgroundImages;

        expect(state.backgroundImages).toHaveLength(1);
        expect(image.name).toBe('course.png');
        expect(image.width).toBe(400);
        expect(image.height).toBe(200);
        // Centered on the field, inside the dead zone.
        expect(image.x).toBe(FIELD_DEAD_ZONE_PX + (fieldWidthPx() - 400) / 2);
        expect(image.y).toBe(FIELD_DEAD_ZONE_PX + (fieldHeightPx() - 200) / 2);
        expect(image.opacity).toBe(0.5);
        expect(image.visible).toBe(true);
    });

    it('updates any attribute of an image (position, rotation, size)', () => {
        useDrawingStore.setState({ backgroundImages: [makeImage('img-1')] });

        useDrawingStore.getState().updateBackgroundImage('img-1', {
            x: 10,
            y: 20,
            rotation: 45,
            width: 150,
            height: 100,
        });

        const image = useDrawingStore.getState().backgroundImages[0];

        expect(image.x).toBe(10);
        expect(image.y).toBe(20);
        expect(image.rotation).toBe(45);
        expect(image.width).toBe(150);
        expect(image.height).toBe(100);
    });

    it('deletes an image and clears its selection', () => {
        useDrawingStore.setState({
            backgroundImages: [makeImage('img-1'), makeImage('img-2')],
            selectedBackgroundImageId: 'img-1',
        });

        useDrawingStore.getState().deleteBackgroundImage('img-1');

        const state = useDrawingStore.getState();

        expect(state.backgroundImages.map((image) => image.id)).toEqual(['img-2']);
        expect(state.selectedBackgroundImageId).toBeNull();
    });

    it('toggles the per-image visibility', () => {
        useDrawingStore.setState({ backgroundImages: [makeImage('img-1')] });

        useDrawingStore.getState().toggleBackgroundImageVisibility('img-1');
        expect(useDrawingStore.getState().backgroundImages[0].visible).toBe(false);

        useDrawingStore.getState().toggleBackgroundImageVisibility('img-1');
        expect(useDrawingStore.getState().backgroundImages[0].visible).toBe(true);
    });

    it('sets the per-image opacity without touching the others', () => {
        useDrawingStore.setState({ backgroundImages: [makeImage('img-1'), makeImage('img-2')] });

        useDrawingStore.getState().setBackgroundImageOpacity('img-1', 0.8);

        const [first, second] = useDrawingStore.getState().backgroundImages;

        expect(first.opacity).toBe(0.8);
        expect(second.opacity).toBe(0.5);
    });

    it('selecting an image deselects the obstacle and disarms the tool', () => {
        useDrawingStore.setState({ obstacles: [makeObstacle('obs-1')], selectedId: 'obs-1', currentShapeType: 'jump' });

        useDrawingStore.getState().setSelectedBackgroundImageId('img-1');

        const state = useDrawingStore.getState();

        expect(state.selectedBackgroundImageId).toBe('img-1');
        expect(state.selectedId).toBeNull();
        expect(state.currentShapeType).toBeNull();
    });

    it('selecting an obstacle deselects the selected image', () => {
        useDrawingStore.setState({
            obstacles: [makeObstacle('obs-1')],
            selectedBackgroundImageId: 'img-1',
        });

        useDrawingStore.getState().setSelectedId('obs-1');

        expect(useDrawingStore.getState().selectedBackgroundImageId).toBeNull();
    });

    it('arming a tool deselects the selected image', () => {
        useDrawingStore.setState({ selectedBackgroundImageId: 'img-1' });

        useDrawingStore.getState().setCurrentShapeType('oxer');

        expect(useDrawingStore.getState().selectedBackgroundImageId).toBeNull();
    });

    it('deselecting an image keeps the obstacle selection untouched', () => {
        useDrawingStore.setState({
            backgroundImages: [makeImage('img-1')],
            selectedBackgroundImageId: 'img-1',
            selectedId: 'obs-1',
        });

        useDrawingStore.getState().setSelectedBackgroundImageId(null);

        const state = useDrawingStore.getState();

        expect(state.selectedBackgroundImageId).toBeNull();
        expect(state.selectedId).toBe('obs-1');
    });

    it('locks an image and clears its selection so the transformer detaches (US-053)', () => {
        useDrawingStore.setState({
            backgroundImages: [makeImage('img-1')],
            selectedBackgroundImageId: 'img-1',
        });

        useDrawingStore.getState().toggleBackgroundImageLock('img-1');

        const state = useDrawingStore.getState();

        expect(state.backgroundImages[0].locked).toBe(true);
        expect(state.selectedBackgroundImageId).toBeNull();
    });

    it('unlocks a locked image without touching the current selection (US-053)', () => {
        useDrawingStore.setState({
            backgroundImages: [makeImage('img-1', { locked: true })],
            selectedBackgroundImageId: null,
        });

        useDrawingStore.getState().toggleBackgroundImageLock('img-1');

        const state = useDrawingStore.getState();

        expect(state.backgroundImages[0].locked).toBe(false);
        expect(state.selectedBackgroundImageId).toBeNull();
    });

    it('locking an image leaves another image selection untouched (US-053)', () => {
        useDrawingStore.setState({
            backgroundImages: [makeImage('img-1'), makeImage('img-2')],
            selectedBackgroundImageId: 'img-2',
        });

        useDrawingStore.getState().toggleBackgroundImageLock('img-1');

        const state = useDrawingStore.getState();

        expect(state.backgroundImages[0].locked).toBe(true);
        expect(state.backgroundImages[1].locked).toBe(false);
        expect(state.selectedBackgroundImageId).toBe('img-2');
    });
});
