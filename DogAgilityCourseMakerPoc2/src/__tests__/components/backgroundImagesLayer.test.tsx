import { describe, expect, it, beforeEach, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { BackgroundImagesLayer } from '../../components/canvas/backgroundImagesLayer';
import { useDrawingStore } from '../../store/useDrawingStore';
import type { BackgroundImage } from '../../types/backgroundImageTypes';

vi.mock('react-konva', async () => await import('./../mocks/reactKonva'));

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
    locked: false,
    ...overrides,
});

const renderLayer = (): ReturnType<typeof render> => render(<BackgroundImagesLayer />);

describe('BackgroundImagesLayer (US-052)', () => {
    beforeEach(() => {
        useDrawingStore.setState({
            backgroundImages: [],
            selectedBackgroundImageId: null,
            currentShapeType: null,
        });
    });

    it('renders one konva-image per imported image with its geometry and default opacity', () => {
        useDrawingStore.setState({
            backgroundImages: [makeImage('img-1'), makeImage('img-2', { opacity: 0.8, visible: false })],
        });

        const { container } = renderLayer();
        const nodes = container.querySelectorAll('[data-testid="konva-image"]');

        expect(nodes).toHaveLength(2);
        expect(nodes[0].getAttribute('data-id')).toBe('img-1');
        expect(nodes[0].getAttribute('data-x')).toBe('200');
        expect(nodes[0].getAttribute('data-y')).toBe('100');
        expect(nodes[0].getAttribute('data-width')).toBe('300');
        expect(nodes[0].getAttribute('data-height')).toBe('200');
        expect(nodes[0].getAttribute('data-opacity')).toBe('0.5');
        expect(nodes[0].getAttribute('data-visible')).toBe('true');
        expect(nodes[1].getAttribute('data-opacity')).toBe('0.8');
        expect(nodes[1].getAttribute('data-visible')).toBe('false');
    });

    it('listens only when no placement tool is armed (tracing passes clicks through)', () => {
        useDrawingStore.setState({ backgroundImages: [makeImage('img-1')] });

        const { container, rerender } = render(<BackgroundImagesLayer />);

        expect(container.querySelector('[data-testid="konva-layer"]')?.getAttribute('data-listening')).toBe('true');

        useDrawingStore.setState({ currentShapeType: 'jump' });
        rerender(<BackgroundImagesLayer />);

        expect(container.querySelector('[data-testid="konva-layer"]')?.getAttribute('data-listening')).toBe('false');
    });

    it('clicking an image selects it', () => {
        useDrawingStore.setState({ backgroundImages: [makeImage('img-1')] });

        const { container } = renderLayer();

        fireEvent.click(container.querySelector('[data-testid="konva-image"]') as Element);

        expect(useDrawingStore.getState().selectedBackgroundImageId).toBe('img-1');
    });

    it('dragging an image persists its new position', () => {
        useDrawingStore.setState({ backgroundImages: [makeImage('img-1')] });

        const { container } = renderLayer();

        // The mock drag-end event carries the fixed local target (7, 14) px.
        fireEvent.dragEnd(container.querySelector('[data-testid="konva-image"]') as Element);

        const image = useDrawingStore.getState().backgroundImages[0];

        expect(image.x).toBe(7);
        expect(image.y).toBe(14);
    });

    it('a locked image is not interactive: clicks pass through and it is not draggable (US-053)', () => {
        useDrawingStore.setState({ backgroundImages: [makeImage('img-1', { locked: true })] });

        const { container } = renderLayer();
        const node = container.querySelector('[data-testid="konva-image"]') as Element;

        expect(node.getAttribute('data-listening')).toBe('false');
        expect(node.getAttribute('data-draggable')).toBe('false');

        fireEvent.click(node);

        expect(useDrawingStore.getState().selectedBackgroundImageId).toBeNull();
    });

    it('an unlocked image stays draggable (US-053)', () => {
        useDrawingStore.setState({ backgroundImages: [makeImage('img-1')] });

        const { container } = renderLayer();
        const node = container.querySelector('[data-testid="konva-image"]') as Element;

        expect(node.getAttribute('data-listening')).toBe('true');
        expect(node.getAttribute('data-draggable')).toBe('true');
    });

    it('renders nothing (no clip group) when there is no image', () => {
        const { container } = renderLayer();

        expect(container.querySelectorAll('[data-testid="konva-group"]')).toHaveLength(0);
        expect(container.querySelectorAll('[data-testid="konva-image"]')).toHaveLength(0);
    });
});
