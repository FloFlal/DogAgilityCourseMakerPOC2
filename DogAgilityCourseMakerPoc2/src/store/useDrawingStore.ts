import { create } from 'zustand';
import { logger } from './middleware/logger';
import { createDrawingSlice } from './slices/drawingSlice';
import { createToolSlice } from './slices/toolSlice';
import { createCourseSlice } from './slices/courseSlice';
import { createFieldSlice } from './slices/fieldSlice';
import { createTrajectorySlice } from './slices/trajectorySlice';
import { createBackgroundImageSlice } from './slices/backgroundImageSlice';
import type { DrawingState } from './storeTypes';

/**
 * Global Zustand store of the application.
 *
 * Made of five slices to separate responsibilities:
 * - drawingSlice: obstacles and selection (see src/store/slices/drawingSlice.ts)
 * - toolSlice: tool preferences (grid, color, obstacle type)
 * - fieldSlice: field dimensions and grid cell size in meters (US-033)
 * - courseSlice: course import/export via src/services/courseService.ts
 * - trajectorySlice: numbered waypoints (US-043)
 * - backgroundImageSlice: imported background images (US-052)
 *
 * Mutations are traced in development by the logger middleware
 * (voir src/store/middleware/logger.ts).
 *
 * To avoid unnecessary re-renders, always consume the store through a
 * selector, preferably one of the memoized selectors from src/store/selectors.ts.
 */
export const useDrawingStore = create<DrawingState>()(
    logger((...a) => ({
        ...createDrawingSlice(...a),
        ...createToolSlice(...a),
        ...createFieldSlice(...a),
        ...createCourseSlice(...a),
        ...createTrajectorySlice(...a),
        ...createBackgroundImageSlice(...a),
    })),
);
