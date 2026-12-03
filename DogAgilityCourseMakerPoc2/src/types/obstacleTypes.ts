import Konva from 'konva';

/**
 * Obstacle types according to the FCI regulations; types not yet
 * drawn yet are reserved for future implementations.
 */
export type ObstacleType = 
  | 'jump'           // Hurdle (single jump)
  | 'oxer'          // Oxer (spread hurdle)
  | 'seesaw'        // Seesaw
  | 'dogWalk'       // Dog walk
  | 'aFrame'        // A-Frame
  | 'weavePols'     // Weave poles (12 poles)
  | 'semiWeavePols' // Semi weave poles (6 poles)
  | 'tunnel6m'      // Tunnel 6m
  | 'tunnel5m'      // Tunnel 5m
  | 'tunnel4m'      // Tunnel 4m
  | 'tunnel3m'      // Tunnel 3m
  | 'longJump'      // Long jump
  | 'tire'          // Tyre
  | 'wall';         // Wall / viaduct

/**
 * Tool selection of the sidebar (US-043): either an obstacle placement
 * tool (an ObstacleType) or one of the trajectory tools: 'waypoint'
 * (place and move the course numbers) and 'trajectory' (adjust the
 * Bezier control points). `null` means no armed tool.
 */
export type ToolSelection = ObstacleType | 'waypoint' | 'trajectory';

/**
 * Type guard: whether the selected tool places an obstacle (as opposed
 * to the trajectory tools, which place numbers / adjust curves).
 * @param tool - the selected tool
 * @returns true when the tool is an obstacle placement tool
 */
export const isObstacleTool = (tool: ToolSelection | null): tool is ObstacleType =>
  tool !== null && tool !== 'waypoint' && tool !== 'trajectory';

/** Representation of an obstacle placed on the canvas. */
export interface Obstacle {
  id: string;
  type: ObstacleType;
  x: number;
  y: number;
  width: number;
  height: number;
  fill: string;
  rotation: number;
  /**
   * Optional segment-chain geometry (tunnels only, US-020): joint points of
   * the flexible tube, in local centimeters (pre-ratio), centered on (0, 0).
   * Absent for legacy/straight obstacles: the tunnel then renders as a
   * straight vertical chain derived from its regulated length.
   */
  points?: TunnelPoint[];
}

/** Joint point of the tunnel chain, in centimeters (pre-ratio). */
export interface TunnelPoint {
  x: number;
  y: number;
}

/** Which extreme of the tunnel chain an interaction targets. */
export type TunnelEnd = 'start' | 'end';

/** Alias of Konva events exposed to component handlers. */
export type KonvaMouseEvent = Konva.KonvaEventObject<MouseEvent>;
/** Konva tap (touch) event. */
export type KonvaTapEvent = Konva.KonvaEventObject<TouchEvent>;
/** Konva wheel event (pan of the drawing view). */
export type KonvaWheelEvent = Konva.KonvaEventObject<WheelEvent>;
/** Konva touch event (two-finger pan of the drawing view, US-035). */
export type KonvaTouchEvent = Konva.KonvaEventObject<TouchEvent>;
/** Konva drag event. */
export type KonvaDragEvent = Konva.KonvaEventObject<DragEvent>;
/** Konva transform (resize/rotation) event. */
export type KonvaTransformEvent = Konva.KonvaEventObject<Event>;

/** Props common to all obstacle components: identity, geometry, colors and handlers. */
export interface BaseObstacleProps {
  id: string;
  ratio: number;
  x: number;
  y: number;
  rotation: number;
  fill?: string;
  primaryColor: string;
  secondaryColor: string;
  isSelected: boolean;
  onClick: (e: KonvaMouseEvent) => void;
  onTap: (e: KonvaTapEvent) => void;
  onDragEnd: (e: KonvaDragEvent) => void;
  onTransformEnd: (e: KonvaTransformEvent) => void;
  onDrag: (e: KonvaDragEvent) => void;
  draggable?: boolean;
}

/** Props specific to the Jump: bar and uprights. */
export interface JumpProps extends BaseObstacleProps {
  barWidth: number;
  barThickness: number;  // Correction: barThickess -> barThickness
  hurdleWidth: number;
  hurdleDepth: number;
  hurdleThickness: number;
}

/** Props specific to the Oxer (double): two jump planes separated by the `spread` depth. */
export interface OxerProps extends BaseObstacleProps {
  barWidth: number;
  barThickness: number;
  hurdleWidth: number;
  hurdleDepth: number;
  hurdleThickness: number;
  spread: number;
}

/** Props specific to the long jump: board count and total depth. */
export interface LongJumpProps extends BaseObstacleProps {
  elementCount: number;
  boardWidth: number;
  boardDepth: number;
  totalDepth: number;
}

/** Props specific to the tyre: inner opening, rim thickness and frame. */
export interface TireProps extends BaseObstacleProps {
  innerDiameter: number;
  tireThickness: number;
  frameSize: number;
}

/** Props specific to the wall (viaduct): panel span, thickness and pillars. */
export interface WallProps extends BaseObstacleProps {
  /** Panel span across the jump direction (local y), in cm. */
  width: number;
  /** Panel thickness along the jump direction (local x), in cm. */
  depth: number;
  /** Side length of the two square pillars (local x and y), in cm. */
  pillarSize: number;
}

/** Props specific to the A-Frame: ramps and contact zones. */
export interface AFrameProps extends BaseObstacleProps {
  width: number;
  elementLength: number;
  zoneLength: number;
}

/** Props specific to the Seesaw: plank and contact zones. */
export interface SeesawProps extends BaseObstacleProps {
  width: number;
  length: number;
  zoneLength: number;
}

/** Props specific to the DogWalk: plank, ramps and contact zones. */
export interface DogWalkProps extends BaseObstacleProps {
  width: number;
  elementLength: number;
  zoneLength: number;
}

/** Props specific to the weave poles: number, spacing and diameter of the poles. */
export interface WeavePolsProps extends BaseObstacleProps {
  poleCount: number;
  poleSpacing: number;
  poleDiameter: number;
}

/** Props specific to the tunnel: regulated length, tube diameter and segment chain. */
export interface TunnelProps extends BaseObstacleProps {
  /** Regulated total length of the tube in centimeters (300 to 600). */
  length: number;
  /** Outer tube diameter in centimeters (regulated 60 cm inner + wall). */
  diameter: number;
  /** Length of one chain segment in centimeters (~50 cm flexible slabs). */
  segmentLength: number;
  /** Joint chain in local centimeters; a straight vertical chain when absent. */
  points?: TunnelPoint[];
  /** Persists the new joint chain after an anchor drag. */
  onPointsChange?: (id: string, points: TunnelPoint[]) => void;
}
