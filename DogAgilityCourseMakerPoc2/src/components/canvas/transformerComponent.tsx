import React, { useEffect, useRef } from 'react';
import { Layer, Transformer } from 'react-konva';
import Konva from 'konva';
import type { Box } from 'konva/lib/shapes/Transformer';
import { MIN_OBSTACLE_SIZE } from '../../constants/canvasDefaults';

/** Resize handles of a background image: the four corners (US-052). */
const IMAGE_ANCHORS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
import { useDrawingStore } from '../../store/useDrawingStore';
import type { TransformerComponentProps } from '../../types/canvasTypes';
import type { ObstacleType } from '../../types/obstacleTypes';

/**
 * Obstacles drawn along the vertical axis: their bounding box is tall and
 * narrow, so the default top-center rotate handle sits on the obstacle axis
 * and reads as part of the drawing. For these types the rotate handle is
 * moved to the side of the bounding box (rotateAnchorAngle 90 = middle-right).
 */
const VERTICAL_OBSTACLE_TYPES: ReadonlySet<ObstacleType> = new Set<ObstacleType>([
    'weavePols',
    'semiWeavePols',
    'wall',
]);

/**
 * Tunnel types (US-020): the flexible tube is manipulated only through its
 * two end anchors (rope physics), so it is selectable without any transformer
 * frame or rotate handle - the transformer must not attach to it.
 */
const TUNNEL_TYPES: ReadonlySet<ObstacleType> = new Set<ObstacleType>([
    'tunnel6m',
    'tunnel5m',
    'tunnel4m',
    'tunnel3m',
]);

/**
 * Transformer component: surrounds the selected obstacle and applies
 * the transform constraints (minimum size, rotation).
 */
export const TransformerComponent: React.FC<TransformerComponentProps> = ({ selectedId }) => {
    const transformerRef = useRef<Konva.Transformer>(null);
    const shapes = useDrawingStore((state) => state.obstacles);
    // Background images (US-052): the selected image takes precedence over
    // the obstacle selection (the two are mutually exclusive anyway).
    const selectedBackgroundImageId = useDrawingStore((state) => state.selectedBackgroundImageId);
    const backgroundImages = useDrawingStore((state) => state.backgroundImages);
    // A locked image is never transformable (US-053): its selection was
    // already cleared when locking, this guard covers any stale selection.
    const selectedBackgroundImageLocked = backgroundImages.some(
        (image) => image.id === selectedBackgroundImageId && image.locked,
    );
    const activeBackgroundImageId = selectedBackgroundImageLocked ? null : selectedBackgroundImageId;

    // Vertical obstacles get their rotate handle on the side of the box;
    // tunnels get no transformer at all (anchor-based manipulation only).
    const selectedType = shapes.find((shape) => shape.id === selectedId)?.type;
    const rotateAnchorAngle = selectedType !== undefined && VERTICAL_OBSTACLE_TYPES.has(selectedType) ? 90 : 0;
    const skipTransformer = selectedType !== undefined && TUNNEL_TYPES.has(selectedType);

    useEffect((): void => {
        const transformer = transformerRef.current;

        if (!transformer) return;

        const stage = transformer.getStage();

        if (!stage) return;

        // A selected background image is transformed with its four corner
        // handles; an obstacle keeps the historical behavior (rotation
        // only, no resize handles).
        const targetId = activeBackgroundImageId ?? selectedId;

        if (targetId && !skipTransformer) {
            const selectedNode = stage.findOne('#' + targetId);

            if (selectedNode) {
                transformer.nodes([selectedNode]);
                transformer.getLayer()?.batchDraw();

                return;
            }
        }

        transformer.nodes([]);
        transformer.getLayer()?.batchDraw();
    }, [selectedId, shapes, skipTransformer, activeBackgroundImageId, backgroundImages]);

    return (
        <Layer>
            <Transformer
                ref={transformerRef}
                boundBoxFunc={(oldBox, newBox): Box => {
                    if (newBox.width < MIN_OBSTACLE_SIZE || newBox.height < MIN_OBSTACLE_SIZE) {
                        return oldBox;
                    }

                    return newBox;
                }}
                rotateEnabled={true}
                rotateAnchorAngle={rotateAnchorAngle}
                borderStroke='red'
                anchorCornerRadius={5}
                enabledAnchors={activeBackgroundImageId !== null ? IMAGE_ANCHORS : []}
            />
        </Layer>
    );
};
