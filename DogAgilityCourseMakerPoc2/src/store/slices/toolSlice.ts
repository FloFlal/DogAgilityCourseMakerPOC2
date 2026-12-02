import type { StateCreator } from 'zustand';
import type { ToolSelection } from '../../types/obstacleTypes';
import { DEFAULT_OBSTACLE_PRIMARY_COLOR, DEFAULT_OBSTACLE_SECONDARY_COLOR } from '../../constants/canvasDefaults';
import { loadStoredColors, saveStoredColors } from '../../services/colorStorage';
import type { DrawingState } from '../storeTypes';

/**
 * Tools slice: drawing tool preferences (obstacle colors, obstacle type).
 * The grid cell size lives in the field slice since US-033.
 * Colors (US-036): the user picks a primary and a secondary color; they
 * apply globally, including to already-placed obstacles, and are persisted
 * in localStorage (never in the course import/export).
 */

/** Tools slice state: drawing preferences and related setters. */
export interface ToolSlice {
    /** Global primary obstacle color (defaults to the FCI blue). */
    primaryColor: string;
    /** Global secondary obstacle color (details, contact zones). */
    secondaryColor: string;
    /** Active tool: `null` means "no tool" (nothing happens on click).
     * US-043: besides the obstacle types, the trajectory tools 'waypoint'
     * (place / move numbers) and 'trajectory' (adjust the Bezier control
     * points) can be armed. */
    currentShapeType: ToolSelection | null;

    setPrimaryColor: (color: string) => void;
    setSecondaryColor: (color: string) => void;
    setCurrentShapeType: (type: ToolSelection | null) => void;
}

/**
 * Creates the tools slice: drawing preferences (obstacle colors, current
 * obstacle type) and their setters. The colors are hydrated from
 * localStorage once at creation and saved on every change.
 * @param set - Zustand state setter
 * @returns the tools slice properties
 */
export const createToolSlice: StateCreator<DrawingState, [], [], ToolSlice> = (set) => {
    const stored = loadStoredColors();

    return {
        primaryColor: stored.primaryColor ?? DEFAULT_OBSTACLE_PRIMARY_COLOR,
        secondaryColor: stored.secondaryColor ?? DEFAULT_OBSTACLE_SECONDARY_COLOR,
        currentShapeType: 'jump',

        setPrimaryColor: (color: string): void => {
            set((state) => {
                saveStoredColors({ primaryColor: color, secondaryColor: state.secondaryColor });

                return { primaryColor: color };
            });
        },

        setSecondaryColor: (color: string): void => {
            set((state) => {
                saveStoredColors({ primaryColor: state.primaryColor, secondaryColor: color });

                return { secondaryColor: color };
            });
        },

        setCurrentShapeType: (type: ToolSelection | null): void => {
            set((state) => ({
                currentShapeType: type,
                // Arming the tool deselects the current obstacle: tool and
                // selection are mutually exclusive.
                selectedId: type !== null ? null : state.selectedId,
                // Arming any tool also deselects a selected number (US-043)
                // and a selected background image (US-052).
                selectedWaypointId: type !== null ? null : state.selectedWaypointId,
                selectedBackgroundImageId: type !== null ? null : state.selectedBackgroundImageId,
            }));
        },
    };
};
