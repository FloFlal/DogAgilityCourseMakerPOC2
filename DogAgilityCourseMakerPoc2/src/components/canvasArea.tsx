import React, { useCallback, useRef, useState } from 'react';
import { Stage } from 'react-konva';
import Konva from 'konva';
import { useTranslation } from 'react-i18next';
import { useDrawingStore } from '../store/useDrawingStore';
import {
    cellSizePx,
    FIELD_DEAD_ZONE_PX,
    FIELD_SUPPORT_COLOR,
    METERS_TO_PX,
} from '../constants/canvasDefaults';
import {
    selectCellSizeMeters,
    selectCurrentShapeType,
    selectFieldLengthMeters,
    selectFieldWidthMeters,
    selectObstacles,
    selectSelectedId,
} from '../store/selectors';
import { useStageDimensions } from '../hooks/useStageDimensions';
import { useCanvasKeyboard } from '../hooks/useCanvasKeyboard';
import { useObstacleDrag } from '../hooks/useObstacleDrag';
import { useObstacleTransform } from '../hooks/useObstacleTransform';
import { GridLayer } from './canvas/gridLayer';
import { BackgroundImagesLayer } from './canvas/backgroundImagesLayer';
import { ObstaclesLayer } from './canvas/obstaclesLayer';
import { TrajectoriesLayer } from './canvas/trajectoriesLayer';
import { TransformerComponent } from './canvas/transformerComponent';
import { StatusBar } from './statusBar';
import type { KonvaMouseEvent, KonvaTouchEvent, KonvaWheelEvent, TunnelPoint } from '../types/obstacleTypes';

/**
 * Main drawing area: composes the Konva Stage from the
 * dedicated layers (grid, obstacles, transformer) and hooks
 * for obstacle management.
 */
export const CanvasArea: React.FC = () => {
    const { t } = useTranslation();
    // Responsive (US-026): the stage is measured on the real container.
    const canvasRef = useRef<HTMLDivElement>(null);
    const obstacles = useDrawingStore(selectObstacles);
    const selectedId = useDrawingStore(selectSelectedId);
    const setSelectedId = useDrawingStore((state) => state.setSelectedId);
    const addShape = useDrawingStore((state) => state.addShape);
    // US-043: the armed tool decides what a background click does
    // (place an obstacle, or place a course number).
    const currentShapeType = useDrawingStore(selectCurrentShapeType);
    const addWaypoint = useDrawingStore((state) => state.addWaypoint);
    // Field and grid cell (US-033): both live in the field slice, in meters.
    const fieldWidthMeters = useDrawingStore(selectFieldWidthMeters);
    const fieldLengthMeters = useDrawingStore(selectFieldLengthMeters);
    const cellSizeMeters = useDrawingStore(selectCellSizeMeters);
    const { handleDragStart, handleDragEnd } = useObstacleDrag();
    const handleTransformEnd = useObstacleTransform();
    const updateShape = useDrawingStore((state) => state.updateShape);
    // Tunnel-only (US-020): an anchor drag rewrites the whole joint chain.
    const handlePointsChange = useCallback((id: string, points: TunnelPoint[]): void => {
        updateShape(id, { points });
    }, [updateShape]);
    const { width, height } = useStageDimensions(canvasRef);
    const stageRef = useRef<Konva.Stage>(null);

    useCanvasKeyboard();

    // Pan of the drawing view (US-035): the field is larger than the
    // viewport on small screens, so the view must be scrollable with or
    // without a selected obstacle or armed tool. The stage is a viewport
    // window over the "world" (field + dead zones): panning moves that
    // window, clamped so the field can never be dragged completely out of
    // sight. Interactions: mouse = middle-click drag (left click stays
    // reserved for placing/selecting obstacles); touch = two-finger drag;
    // the wheel pans too. Konva built-in stage drag is disabled.
    const [stagePos, setStagePos] = useState({ x: 0, y: 0 });
    const worldWidth = FIELD_DEAD_ZONE_PX * 2 + fieldWidthMeters * METERS_TO_PX;
    const worldHeight = FIELD_DEAD_ZONE_PX * 2 + fieldLengthMeters * METERS_TO_PX;

    const clampStagePos = useCallback((pos: { x: number; y: number }): { x: number; y: number } => ({
        x: Math.min(0, Math.max(width - worldWidth, pos.x)),
        y: Math.min(0, Math.max(height - worldHeight, pos.y)),
    }), [width, height, worldWidth, worldHeight]);

    // Pan gesture in progress: pointer origin + stage position at start.
    const panStartRef = useRef<{ pointer: { x: number; y: number }; stagePos: { x: number; y: number } } | null>(null);

    const handleStageMouseDown = (e: KonvaMouseEvent): void => {
        // Middle button only (US-035); preventDefault avoids the browser
        // autoscroll normally triggered by a middle-click drag.
        if (e.evt.button !== 1) return;
        e.evt.preventDefault();
        panStartRef.current = { pointer: { x: e.evt.clientX, y: e.evt.clientY }, stagePos };
    };

    const handleStageMouseMove = (e: KonvaMouseEvent): void => {
        const start = panStartRef.current;
        if (!start) return;
        setStagePos(clampStagePos({
            x: start.stagePos.x + (e.evt.clientX - start.pointer.x),
            y: start.stagePos.y + (e.evt.clientY - start.pointer.y),
        }));
    };

    const handleStageMouseUp = (): void => {
        panStartRef.current = null;
    };

    const handleStageTouchStart = (e: KonvaTouchEvent): void => {
        // Two-finger drag pans the view; one finger keeps placing and
        // dragging obstacles (US-035).
        if (e.evt.touches.length !== 2) return;
        e.evt.preventDefault();
        const [a, b] = [e.evt.touches[0], e.evt.touches[1]];
        panStartRef.current = {
            pointer: { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 },
            stagePos,
        };
    };

    const handleStageTouchMove = (e: KonvaTouchEvent): void => {
        const start = panStartRef.current;
        if (!start || e.evt.touches.length !== 2) return;
        e.evt.preventDefault();
        const [a, b] = [e.evt.touches[0], e.evt.touches[1]];
        setStagePos(clampStagePos({
            x: start.stagePos.x + (a.clientX + b.clientX) / 2 - start.pointer.x,
            y: start.stagePos.y + (a.clientY + b.clientY) / 2 - start.pointer.y,
        }));
    };

    const handleStageTouchEnd = (e: KonvaTouchEvent): void => {
        if (e.evt.touches.length < 2) panStartRef.current = null;
    };

    const handleStageWheel = (e: KonvaWheelEvent): void => {
        e.evt.preventDefault();
        setStagePos((pos) => clampStagePos({ x: pos.x - e.evt.deltaX, y: pos.y - e.evt.deltaY }));
    };

    const handleStageClick = (e: KonvaMouseEvent): void => {
        // Obstacle click: handled by the obstacle itself (selection).
        if (e.target !== e.target.getStage()) return;

        // Only the left button places an obstacle (middle button pans).
        if (e.evt.button !== 0) return;

        // Background click: place the current tool (no-op with no active
        // tool; a number with the waypoint tool, US-043). Deselection goes
        // through clicking an obstacle or pressing Escape. World
        // coordinates: the pointer position is converted through the stage
        // transform so placement stays correct while panned.
        const pointer = stageRef.current?.getRelativePointerPosition();

        if (!pointer) return;

        if (currentShapeType === 'waypoint') {
            addWaypoint(pointer.x, pointer.y);
        } else {
            addShape(pointer.x, pointer.y);
        }
    };

    return (
        <div
            ref={canvasRef}
            className="flex-1 h-full min-h-0 relative overflow-hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400"
            // Gray support background (US-034): the sheet itself is drawn by
            // the GridLayer; the area outside the "world" (very large viewports)
            // uses the same support color so the surface looks continuous.
            // touch-action: none (US-026): touch dragging an obstacle must not
            // scroll the page on mobile/tablet.
            style={{ backgroundColor: FIELD_SUPPORT_COLOR, touchAction: 'none' }}
            tabIndex={0}
            role="group"
            aria-label={t('canvas.groupLabel')}
            aria-describedby="canvas-keyboard-help"
        >
            <p id="canvas-keyboard-help" className="sr-only">
                {t('canvas.keyboardHelp')}
            </p>
            <Stage
                width={width}
                height={height}
                x={stagePos.x}
                y={stagePos.y}
                ref={stageRef}
                onClick={handleStageClick}
                // Panning (US-035): middle-click drag with a mouse,
                // two-finger drag on touch screens; the wheel pans too.
                // Left click / one-finger tap stay reserved for placing and
                // selecting obstacles, with or without an armed tool.
                onMouseDown={handleStageMouseDown}
                onMouseMove={handleStageMouseMove}
                onMouseUp={handleStageMouseUp}
                onMouseLeave={handleStageMouseUp}
                onTouchStart={handleStageTouchStart}
                onTouchMove={handleStageTouchMove}
                onTouchEnd={handleStageTouchEnd}
                onWheel={handleStageWheel}
            >
                {/* Field + grid layer (US-033): grid limited to the field
                    rectangle, rulers in the dead zone around it. */}
                <GridLayer
                    fieldX={FIELD_DEAD_ZONE_PX}
                    fieldY={FIELD_DEAD_ZONE_PX}
                    fieldWidth={fieldWidthMeters * METERS_TO_PX}
                    fieldHeight={fieldLengthMeters * METERS_TO_PX}
                    cellPx={cellSizePx(cellSizeMeters)}
                    worldWidth={worldWidth}
                    worldHeight={worldHeight}
                />

                {/* Imported background images (US-052): above the grid,
                    below the obstacles, clipped to the field. */}
                <BackgroundImagesLayer />

                <ObstaclesLayer
                    shapes={obstacles}
                    selectedId={selectedId}
                    onSelect={setSelectedId}
                    onDragStart={handleDragStart}
                    onDragEnd={handleDragEnd}
                    onTransformEnd={handleTransformEnd}
                    onPointsChange={handlePointsChange}
                />

                {/* Numbered waypoints + Bezier trajectories (US-043), above
                    the obstacles; not listening unless a trajectory tool is
                    armed, so obstacle interactions are unaffected. */}
                <TrajectoriesLayer />

                {/*The component that surround the obstacle*/}
                <TransformerComponent selectedId={selectedId} />
            </Stage>

            {/* Bandeau d'informations (US-029) : superposé en bas de la zone de dessin */}
            <StatusBar />
        </div>
    );
};
