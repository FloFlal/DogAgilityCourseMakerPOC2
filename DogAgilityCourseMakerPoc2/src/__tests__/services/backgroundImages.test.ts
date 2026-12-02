import { describe, expect, it, vi, afterEach } from 'vitest';
import { createBackgroundImage, fitBackgroundImageSize, loadImageSize } from '../../services/backgroundImages';

/** Field rectangle used across the tests (US-052). */
const FIELD_WIDTH_PX = 800;
const FIELD_HEIGHT_PX = 400;

/** Controllable fake of the browser Image used by loadImageSize. */
class FakeImage {
    static instances: FakeImage[] = [];

    crossOrigin = '';
    src = '';
    onload: ((event: Event) => void) | null = null;
    onerror: ((event: Event) => void) | null = null;
    naturalWidth = 640;
    naturalHeight = 480;

    constructor() {
        FakeImage.instances.push(this);
    }
}

describe('backgroundImages (US-052)', () => {
    afterEach(() => {
        FakeImage.instances = [];
        vi.unstubAllGlobals();
    });

    describe('fitBackgroundImageSize', () => {
        it('keeps a small image at its natural size (never upscales)', () => {
            expect(fitBackgroundImageSize(300, 200, FIELD_WIDTH_PX, FIELD_HEIGHT_PX)).toEqual({
                width: 300,
                height: 200,
            });
        });

        it('scales a big image down to fit inside the field, keeping the aspect ratio', () => {
            const size = fitBackgroundImageSize(1600, 800, FIELD_WIDTH_PX, FIELD_HEIGHT_PX);

            expect(size.width).toBeCloseTo(800, 6);
            expect(size.height).toBeCloseTo(400, 6);
        });

        it('fits on the constrained dimension only', () => {
            // 1200 x 300 in an 800 x 400 field: width is the constraint.
            const size = fitBackgroundImageSize(1200, 300, FIELD_WIDTH_PX, FIELD_HEIGHT_PX);

            expect(size.width).toBeCloseTo(800, 6);
            expect(size.height).toBeCloseTo(200, 6);
        });
    });

    describe('createBackgroundImage', () => {
        it('centers the fitted image on the field with the default opacity and visible', () => {
            const image = createBackgroundImage(
                'img-1',
                'data:image/png;base64,AAAA',
                'course.png',
                400,
                200,
                FIELD_WIDTH_PX,
                FIELD_HEIGHT_PX,
            );

            expect(image.id).toBe('img-1');
            expect(image.src).toBe('data:image/png;base64,AAAA');
            expect(image.name).toBe('course.png');
            expect(image.width).toBe(400);
            expect(image.height).toBe(200);
            // Dead zone (60) + (800 - 400) / 2 = 260.
            expect(image.x).toBe(260);
            // Dead zone (60) + (400 - 200) / 2 = 160.
            expect(image.y).toBe(160);
            expect(image.rotation).toBe(0);
            expect(image.opacity).toBe(0.5);
            expect(image.visible).toBe(true);
        });
    });

    describe('loadImageSize', () => {
        it('resolves with the natural size once the image is loaded', async () => {
            vi.stubGlobal('Image', FakeImage);

            const promise = loadImageSize('data:image/png;base64,AAAA');

            FakeImage.instances[0].onload?.(new Event('load'));

            await expect(promise).resolves.toEqual({ width: 640, height: 480 });
        });

        it('rejects when the image fails to load', async () => {
            vi.stubGlobal('Image', FakeImage);

            const promise = loadImageSize('https://example.com/broken.png');

            FakeImage.instances[0].onerror?.(new Event('error'));

            await expect(promise).rejects.toThrow('Unable to load image');
        });

        it('sets crossOrigin to anonymous so remote URLs do not taint the canvas', () => {
            vi.stubGlobal('Image', FakeImage);

            loadImageSize('https://example.com/course.jpg');

            expect(FakeImage.instances[0].crossOrigin).toBe('anonymous');
        });
    });
});
