import type { DrawingSlice } from './slices/drawingSlice';
import type { ToolSlice } from './slices/toolSlice';
import type { CourseSlice } from './slices/courseSlice';
import type { FieldSlice } from './slices/fieldSlice';
import type { TrajectorySlice } from './slices/trajectorySlice';

/**
 * Global application state: slices composition
 * drawing (obstacles/selection), tools (grid/color/type), field (US-033),
 * course (import/export) and trajectory (waypoints, US-043).
 */
export type DrawingState = DrawingSlice & ToolSlice & FieldSlice & CourseSlice & TrajectorySlice;
