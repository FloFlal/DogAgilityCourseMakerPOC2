import React, { useEffect, useState } from 'react';
import { Group, Image as KonvaImage, Layer } from 'react-konva';
import { useDrawingStore } from '../../store/useDrawingStore';
import {
    selectBackgroundImages,
    selectCurrentShapeType,
    selectFieldLengthMeters,
    selectFieldWidthMeters,
} from '../../store/selectors';
import {
    FIELD_DEAD_ZONE_PX,
    METERS_TO_PX,
    MIN_BACKGROUND_IMAGE_SIZE,
} from '../../constants/canvasDefaults';
import type { KonvaDragEvent, KonvaMouseEvent, KonvaTapEvent } from '../../types/obstacleTypes';
import type { BackgroundImage } from '../../types/backgroundImageTypes';

/**
 * Background images layer (US-052): renders the user-imported images
 * behind the course elements (above the grid, below the obstacles).
 *
 * - the images are clipped to the field rectangle (the grid area):
 *   anything outside is hidden;
 * - each image keeps its own opacity (default 0.5), visibility toggle and
 *   lock toggle (a locked image is not selectable/movable/resizable);
 * - images are draggable and transformable (move, rotate, resize) through
 *   the shared transformer; the persisted geometry lives in the store;
 * - images are draggable and transformable (move, rotate, resize) through
 *   the shared transformer; the persisted geometry lives in the store;
 * - the layer only listens when NO placement tool is armed: while tracing
 *   (obstacle or number tool armed), clicks pass through the image to the
 *   canvas so the user can place elements on top of the picture.
 */

/** Loaded-image cache shared by every node (one load per distinct src). */
const imageCache = new Map<string, HTMLImageElement>();

/**
 * Loads an image once per src and returns it when ready (null while
 * loading). Cached images are read synchronously during render (module
 * constant, not a ref); only real loads go through async setState.
 */
function useHtmlImage(src: string): HTMLImageElement | null {
    const [loaded, setLoaded] = useState<{ src: string; img: HTMLImageElement } | null>(null);

    const cached = imageCache.get(src);
    const image = cached ?? (loaded?.src === src ? loaded.img : null);

    useEffect((): (() => void) => {
        if (imageCache.has(src)) return (): void => undefined;

        let cancelled = false;
        const img = new window.Image();

        img.onload = (): void => {
            imageCache.set(src, img);

            if (!cancelled) setLoaded({ src, img });
        };
        img.src = src;

        return (): void => {
            cancelled = true;
        };
    }, [src]);

    return image;
}

/** Props of a single background image node. */
interface BackgroundImageNodeProps {
    image: BackgroundImage;
    onSelect: (id: string) => void;
    onDragEnd: (id: string, x: number, y: number) => void;
    onTransformEnd: (id: string, x: number, y: number, rotation: number, width: number, height: number) => void;
}

/** One background image: load its src, render and persist its geometry. */
const BackgroundImageNode: React.FC<BackgroundImageNodeProps> = ({
    image,
    onSelect,
    onDragEnd,
    onTransformEnd,
}) => {
    const loaded = useHtmlImage(image.src);
    /** Transform-end event of the shared transformer (scale → size). */
    type TransformEvent = Parameters<NonNullable<React.ComponentProps<typeof KonvaImage>['onTransformEnd']>>[0];

    return (
        <KonvaImage
            id={image.id}
            image={loaded ?? undefined}
            x={image.x}
            y={image.y}
            width={image.width}
            height={image.height}
            rotation={image.rotation}
            opacity={image.opacity}
            visible={image.visible}
            draggable={!image.locked}
            // A locked image is not interactive: clicks pass through it so
            // it can never be selected or transformed on the grid (US-053).
            listening={!image.locked}
            onClick={(e: KonvaMouseEvent): void => {
                if (image.locked) return;

                e.cancelBubble = true;
                onSelect(image.id);
            }}
            onTap={(e: KonvaTapEvent): void => {
                if (image.locked) return;

                e.cancelBubble = true;
                onSelect(image.id);
            }}
            onDragEnd={(e: KonvaDragEvent): void => onDragEnd(image.id, e.target.x(), e.target.y())}
            onTransformEnd={(e: TransformEvent): void => {
                // The transformer scales the node: convert back to a clean
                // width/height (scale reset) and persist everything.
                const node = e.target;
                const width = Math.max(MIN_BACKGROUND_IMAGE_SIZE, node.width() * node.scaleX());
                const height = Math.max(MIN_BACKGROUND_IMAGE_SIZE, node.height() * node.scaleY());

                node.scaleX(1);
                node.scaleY(1);
                onTransformEnd(image.id, node.x(), node.y(), node.rotation(), width, height);
            }}
        />
    );
};

/**
 * Layer of the imported background images (US-052), between the grid and
 * the obstacles, clipped to the field rectangle.
 */
export const BackgroundImagesLayer: React.FC = () => {
    const images = useDrawingStore(selectBackgroundImages);
    const currentShapeType = useDrawingStore(selectCurrentShapeType);
    const fieldWidthMeters = useDrawingStore(selectFieldWidthMeters);
    const fieldLengthMeters = useDrawingStore(selectFieldLengthMeters);
    const updateBackgroundImage = useDrawingStore((state) => state.updateBackgroundImage);
    const setSelectedBackgroundImageId = useDrawingStore((state) => state.setSelectedBackgroundImageId);

    // With no tool armed the images are interactive (select / move /
    // resize); with a tool armed they let every click pass through so the
    // user can place obstacles and numbers on top of the picture.
    const listening = currentShapeType === null;

    return (
        <Layer listening={listening}>
            {/* Clip to the field rectangle: anything outside the grid area
                is hidden (US-052). Nothing renders while there is no image. */}
            {images.length > 0 && (
                <Group
                    clipX={FIELD_DEAD_ZONE_PX}
                    clipY={FIELD_DEAD_ZONE_PX}
                    clipWidth={fieldWidthMeters * METERS_TO_PX}
                    clipHeight={fieldLengthMeters * METERS_TO_PX}
                >
                    {images.map((image) => (
                        <BackgroundImageNode
                            key={image.id}
                            image={image}
                            onSelect={setSelectedBackgroundImageId}
                            onDragEnd={(id, x, y): void => updateBackgroundImage(id, { x, y })}
                            onTransformEnd={(id, x, y, rotation, width, height): void =>
                                updateBackgroundImage(id, { x, y, rotation, width, height })
                            }
                        />
                    ))}
                </Group>
            )}
        </Layer>
    );
};
