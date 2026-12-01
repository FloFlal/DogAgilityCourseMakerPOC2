import React from 'react';
import { Circle, Group, Layer, Line, Rect, Text } from 'react-konva';
import { useTranslation } from 'react-i18next';
import { useDrawingStore } from '../../store/useDrawingStore';
import {
    selectCurrentShapeType,
    selectObstacles,
    selectObstacleAnchorNodes,
    selectSelectedWaypointId,
    selectTrajectorySegments,
    selectWaypoints,
} from '../../store/selectors';
import {
    SEGMENT_LABEL_BG_COLOR,
    SEGMENT_LABEL_CHAR_WIDTH_PX,
    SEGMENT_LABEL_FONT_SIZE,
    SEGMENT_LABEL_HEIGHT_PX,
    SEGMENT_LABEL_PADDING_PX,
    TRAJECTORY_COLOR,
    TRAJECTORY_STROKE_WIDTH,
    WAYPOINT_DASH_COLOR,
    WAYPOINT_DASH_PATTERN,
    WAYPOINT_FILL_COLOR,
    WAYPOINT_FONT_SIZE,
    WAYPOINT_SQUARE_PX,
    WAYPOINT_TEXT_COLOR,
} from '../../constants/canvasDefaults';
import {
    controlOffsetFromWorld,
    getBezierMidpoint,
    getControlWorldPosition,
    getOutputControlWorldPosition,
    getWaypointWorldPosition,
    outputControlOffsetFromWorld,
} from '../../services/trajectoryGeometry';
import {
    estimateSegmentLengthMeters,
    formatSegmentLengthMeters,
} from '../../services/courseLength';
import type { AnchorNode, AnchorNodes } from '../../types/anchorTypes';
import type { KonvaDragEvent, KonvaMouseEvent, KonvaTapEvent, Obstacle } from '../../types/obstacleTypes';
import type { Waypoint } from '../../types/trajectoryTypes';

/** Fill color of the anchor nodes of directional obstacles (trajectory tool). */
const DIRECTIONAL_NODE_COLOR = '#0D9488';
/** Fill color of the anchor nodes of bidirectional obstacles (trajectory tool). */
const BIDIRECTIONAL_NODE_COLOR = '#9CA3AF';

/**
 * Trajectories layer (US-043): renders, above the obstacles, the numbered
 * waypoints, the dashed line linking each number to its attachment node
 * and the automatic Bezier trajectories between consecutive numbers.
 *
 * Interactions:
 * - with the number placement tool armed ('waypoint'): the number squares
 *   are draggable; every drag move recomputes the attachment to the
 *   nearest anchor node (the dashed line follows live, and the number can
 *   switch obstacle or node). Clicking a number selects it (Delete key
 *   deletes it, the others renumber);
 * - with the trajectory adjustment tool armed ('trajectory'): the anchor
 *   nodes of every obstacle are displayed, and each trajectory endpoint
 *   has its own draggable control handle;
 * - with no trajectory tool armed, the layer is not listening: it never
 *   blocks the obstacle interactions underneath.
 *
 * Every segment also carries a length label (US-049) at the middle of the
 * curve: a small white square with the segment length in meters (one
 * decimal, always shown) written in the trajectory color.
 */
export const TrajectoriesLayer: React.FC = () => {
    const { i18n } = useTranslation();
    const waypoints = useDrawingStore(selectWaypoints);
    const obstacles = useDrawingStore(selectObstacles);
    const anchorNodes = useDrawingStore(selectObstacleAnchorNodes);
    const segments = useDrawingStore(selectTrajectorySegments);
    const currentShapeType = useDrawingStore(selectCurrentShapeType);
    const selectedWaypointId = useDrawingStore(selectSelectedWaypointId);
    const moveWaypoint = useDrawingStore((state) => state.moveWaypoint);
    const setWaypointControlOffset = useDrawingStore((state) => state.setWaypointControlOffset);
    const setWaypointOutputControlOffset = useDrawingStore((state) => state.setWaypointOutputControlOffset);
    const setSelectedWaypointId = useDrawingStore((state) => state.setSelectedWaypointId);

    const isWaypointTool = currentShapeType === 'waypoint';
    const isTrajectoryTool = currentShapeType === 'trajectory';

    const obstacleById = new Map<string, Obstacle>(obstacles.map((obstacle) => [obstacle.id, obstacle]));

    /** World position of the node a waypoint is attached to. */
    const nodeOf = (waypoint: Waypoint): AnchorNode | null => {
        const obstacle = obstacleById.get(waypoint.obstacleId);

        return obstacle ? anchorNodes.get(obstacle.id)?.[waypoint.node] ?? null : null;
    };

    /** Drag move of a number square: the pointer position is world px. */
    const handleWaypointDragMove = (waypoint: Waypoint) => (e: KonvaDragEvent): void => {
        moveWaypoint(waypoint.id, e.target.x(), e.target.y());
    };

    /** Click / tap on a number square (waypoint tool armed): selects it. */
    const handleWaypointClick = (waypoint: Waypoint) => (e: KonvaMouseEvent | KonvaTapEvent): void => {
        e.cancelBubble = true;
        setSelectedWaypointId(waypoint.id);
    };

    /** Drag move of a control handle: persists the new local offset. */
    const handleControlDragMove = (waypoint: Waypoint, obstacle: Obstacle) => (e: KonvaDragEvent): void => {
        const offset = controlOffsetFromWorld(waypoint, obstacle, e.target.x(), e.target.y());

        setWaypointControlOffset(waypoint.id, offset.x, offset.y);
    };

    /** Drag move of an outgoing control handle: persists its own local offset. */
    const handleOutputControlDragMove = (waypoint: Waypoint, obstacle: Obstacle) => (e: KonvaDragEvent): void => {
        const offset = outputControlOffsetFromWorld(waypoint, obstacle, e.target.x(), e.target.y());

        setWaypointOutputControlOffset(waypoint.id, offset.x, offset.y);
    };

    return (
        <Layer
            listening={isWaypointTool || isTrajectoryTool}
        >
            {/* Automatic Bezier trajectories between consecutive numbers */}
            {segments.map((segment) => (
                <Line
                    key={`trajectory-${segment.fromWaypointId}-${segment.toWaypointId}`}
                    points={segment.points}
                    bezier={true}
                    stroke={TRAJECTORY_COLOR}
                    strokeWidth={TRAJECTORY_STROKE_WIDTH}
                    listening={false}
                />
            ))}

            {/* Length label of each segment, at the middle of the curve (US-049) */}
            {segments.map((segment) => {
                const label = formatSegmentLengthMeters(estimateSegmentLengthMeters(segment.points), i18n.language);
                const labelWidth = label.length * SEGMENT_LABEL_CHAR_WIDTH_PX + 2 * SEGMENT_LABEL_PADDING_PX;
                const midpoint = getBezierMidpoint(segment.points);

                return (
                    <Group
                        key={`segment-length-${segment.fromWaypointId}-${segment.toWaypointId}`}
                        x={midpoint.x}
                        y={midpoint.y}
                        listening={false}
                    >
                        <Rect
                            width={labelWidth}
                            height={SEGMENT_LABEL_HEIGHT_PX}
                            fill={SEGMENT_LABEL_BG_COLOR}
                            offsetX={labelWidth / 2}
                            offsetY={SEGMENT_LABEL_HEIGHT_PX / 2}
                            listening={false}
                        />
                        <Text
                            text={label}
                            width={labelWidth}
                            align="center"
                            x={-labelWidth / 2}
                            y={-SEGMENT_LABEL_HEIGHT_PX / 2 + 1}
                            fill={TRAJECTORY_COLOR}
                            fontSize={SEGMENT_LABEL_FONT_SIZE}
                            fontStyle="bold"
                            listening={false}
                        />
                    </Group>
                );
            })}

            {/* Dashed line from each number to its attachment node */}
            {waypoints.map((waypoint) => {
                const obstacle = obstacleById.get(waypoint.obstacleId);
                const node = nodeOf(waypoint);

                if (!obstacle || !node) return null;

                const position = getWaypointWorldPosition(waypoint, obstacle);

                return (
                    <Line
                        key={`link-${waypoint.id}`}
                        points={[position.x, position.y, node.x, node.y]}
                        stroke={WAYPOINT_DASH_COLOR}
                        strokeWidth={1.5}
                        dash={WAYPOINT_DASH_PATTERN}
                        listening={false}
                    />
                );
            })}

            {/* Waypoint squares with their number (array index = number - 1) */}
            {waypoints.map((waypoint, index) => {
                const obstacle = obstacleById.get(waypoint.obstacleId);

                if (!obstacle) return null;

                const position = getWaypointWorldPosition(waypoint, obstacle);

                return (
                    <Group
                        key={waypoint.id}
                        id={waypoint.id}
                        x={position.x}
                        y={position.y}
                        draggable={isWaypointTool}
                        onClick={handleWaypointClick(waypoint)}
                        onTap={handleWaypointClick(waypoint)}
                        onDragMove={handleWaypointDragMove(waypoint)}
                    >
                        <Rect
                            offsetX={WAYPOINT_SQUARE_PX / 2}
                            offsetY={WAYPOINT_SQUARE_PX / 2}
                            width={WAYPOINT_SQUARE_PX}
                            height={WAYPOINT_SQUARE_PX}
                            cornerRadius={4}
                            fill={WAYPOINT_FILL_COLOR}
                            stroke={selectedWaypointId === waypoint.id ? TRAJECTORY_COLOR : undefined}
                            strokeWidth={selectedWaypointId === waypoint.id ? 2 : 0}
                        />
                        <Text
                            text={String(index + 1)}
                            width={WAYPOINT_SQUARE_PX}
                            x={-WAYPOINT_SQUARE_PX / 2}
                            y={-WAYPOINT_FONT_SIZE / 2}
                            align="center"
                            fontSize={WAYPOINT_FONT_SIZE}
                            fontStyle="bold"
                            fill={WAYPOINT_TEXT_COLOR}
                            listening={false}
                        />
                    </Group>
                );
            })}

            {/* Trajectory adjustment tool: anchor nodes and control handles */}
            {isTrajectoryTool && (
                <>
                    {/* anchor nodes of every obstacle (visual only) */}
                    {obstacles.map((obstacle) => {
                        const nodes: AnchorNodes | undefined = anchorNodes.get(obstacle.id);

                        if (!nodes) return null;

                        const nodeColor = nodes.directional ? DIRECTIONAL_NODE_COLOR : BIDIRECTIONAL_NODE_COLOR;

                        return (
                            <React.Fragment key={`nodes-${obstacle.id}`}>
                                <Circle x={nodes.entry.x} y={nodes.entry.y} radius={5} fill={nodeColor} listening={false} />
                                <Circle x={nodes.exit.x} y={nodes.exit.y} radius={5} fill={nodeColor} listening={false} />
                            </React.Fragment>
                        );
                    })}

                    {/* control handles: one draggable point per waypoint node */}
                    {waypoints.map((waypoint, index) => {
                        const obstacle = obstacleById.get(waypoint.obstacleId);

                        if (!obstacle) return null;

                        const control = getControlWorldPosition(waypoint, obstacle);
                        const node = anchorNodes.get(obstacle.id)?.[waypoint.node];
                        const outputControl = getOutputControlWorldPosition(waypoint, obstacle);
                        const outputNodeRole = waypoint.node === 'entry' ? 'exit' : 'entry';
                        const outputNode = anchorNodes.get(obstacle.id)?.[outputNodeRole];
                        const hasFollowingTrajectory = index < waypoints.length - 1
                            && obstacleById.has(waypoints[index + 1].obstacleId);

                        return (
                            <React.Fragment key={`control-${waypoint.id}`}>
                                {node && (
                                    <Line
                                        points={[node.x, node.y, control.x, control.y]}
                                        stroke={TRAJECTORY_COLOR}
                                        strokeWidth={1}
                                        listening={false}
                                    />
                                )}
                                <Circle
                                    x={control.x}
                                    y={control.y}
                                    radius={6}
                                    fill={TRAJECTORY_COLOR}
                                    draggable={true}
                                    onDragMove={handleControlDragMove(waypoint, obstacle)}
                                />
                                {hasFollowingTrajectory && outputNode && (
                                    <>
                                        <Line
                                            points={[outputNode.x, outputNode.y, outputControl.x, outputControl.y]}
                                            stroke={TRAJECTORY_COLOR}
                                            strokeWidth={1}
                                            listening={false}
                                        />
                                        <Circle
                                            x={outputControl.x}
                                            y={outputControl.y}
                                            radius={6}
                                            fill={TRAJECTORY_COLOR}
                                            draggable={true}
                                            onDragMove={handleOutputControlDragMove(waypoint, obstacle)}
                                        />
                                    </>
                                )}
                            </React.Fragment>
                        );
                    })}
                </>
            )}
        </Layer>
    );
};
