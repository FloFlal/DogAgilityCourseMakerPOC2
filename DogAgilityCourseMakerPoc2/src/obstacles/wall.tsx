import { Group, Rect } from "react-konva"
import type { WallProps } from "../types/obstacleTypes"

/**
 * Wall / viaduct: solid panel the dog jumps over.
 *
 * Geometry: all lengths are divided by the global canvas `ratio`. The panel
 * spans vertically (local y) over the regulated 120 cm width and is 20 cm
 * thick (local x). A centered tunnel-shaped opening splits the panel in two
 * solid segments so it reads as a viaduct in top view (FCI obstacle
 * guidelines: solid panel with 1 or 2 tunnel-shaped openings). An invisible
 * rectangle engulfs the panel to offer a stable click and drag surface.
 */
export const Wall: React.FC<WallProps> = ({
  id,
  ratio,
  x,
  y,
  rotation,
  width,
  depth,
  openingWidth,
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
    const halfOpening = openingWidth / 2 / ratio;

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
                x={-halfThickness}
                y={-halfSpan}
                width={depth / ratio}
                height={width / ratio}
            />

            {/* solid panel: two segments around the centered tunnel opening */}
            <Rect
                stroke={secondaryColor}
                strokeWidth={1}
                fill={primaryColor}
                x={-halfThickness}
                y={-halfSpan}
                width={depth / ratio}
                height={halfSpan - halfOpening}
            />
            <Rect
                stroke={secondaryColor}
                strokeWidth={1}
                fill={primaryColor}
                x={-halfThickness}
                y={halfOpening}
                width={depth / ratio}
                height={halfSpan - halfOpening}
            />
        </Group>
    )
}
