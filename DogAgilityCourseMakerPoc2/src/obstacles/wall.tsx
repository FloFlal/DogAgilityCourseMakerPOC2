import { Group, Rect } from "react-konva"
import type { WallProps } from "../types/obstacleTypes"

/**
 * Wall / viaduct: solid panel flanked by two detached square pillars.
 *
 * Geometry: all lengths are divided by the global canvas `ratio`. The panel
 * spans vertically (local y) over the regulated 120 cm width and is 20 cm
 * thick (local x). Per the FCI obstacle guidelines the pillars are separate
 * elements (100-120 cm high, width and depth 20-40 cm): in top view each
 * pillar is a square standing clear of the panel ends. An invisible
 * rectangle engulfs the whole footprint to offer a stable click and drag
 * surface.
 */
export const Wall: React.FC<WallProps> = ({
  id,
  ratio,
  x,
  y,
  rotation,
  width,
  depth,
  pillarSize,
  primaryColor,
  secondaryColor,
  onClick,
  onTap,
  onDragEnd,
  onTransformEnd,
  onDrag,
  draggable = true
}) => {
    const halfSpan = width / 2 / ratio;
    const halfThickness = depth / 2 / ratio;
    const halfPillar = pillarSize / 2 / ratio;
    const pillarCenter = halfSpan + halfPillar;
    const totalSpan = width + 2 * pillarSize;

    return (
        <Group
          type="wall"
          id={id}
          x={x}
          y={y}
          rotation={rotation}
          onClick={onClick}
          onTap={onTap}
          draggable={draggable}
          onDragEnd={onDragEnd}
          onTransformEnd={onTransformEnd}
          onDragMove={onDrag}
        >
            {/* background for select and drag */}
            <Rect
                strokeEnabled={false}
                fill="#777"
                opacity={0}
                x={-halfPillar}
                y={-pillarCenter}
                width={pillarSize / ratio}
                height={totalSpan / ratio}
            />

            {/* central panel: the wall itself (20 cm thick) */}
            <Rect
                stroke={secondaryColor}
                strokeWidth={1}
                fill={primaryColor}
                x={-halfThickness}
                y={-halfSpan}
                width={depth / ratio}
                height={width / ratio}
            />

            {/* two detached square pillars at the panel ends */}
            <Rect
                stroke={secondaryColor}
                strokeWidth={1}
                fill={secondaryColor}
                x={-halfPillar}
                y={-pillarCenter}
                width={pillarSize / ratio}
                height={pillarSize / ratio}
            />
            <Rect
                stroke={secondaryColor}
                strokeWidth={1}
                fill={secondaryColor}
                x={-halfPillar}
                y={pillarCenter - halfPillar}
                width={pillarSize / ratio}
                height={pillarSize / ratio}
            />
        </Group>
    )
}
