import type { StateCreator } from 'zustand';
import { METERS_TO_PX } from '../../constants/canvasDefaults';
import { createBackgroundImage } from '../../services/backgroundImages';
import type { BackgroundImage } from '../../types/backgroundImageTypes';
import type { DrawingState } from '../storeTypes';

/**
 * Background image slice (US-052): user-imported images drawn behind the
 * course, with per-image position/size/rotation/opacity/visibility.
 */

/** Background image slice state: imported images, their selection and actions. */
export interface BackgroundImageSlice {
    backgroundImages: BackgroundImage[];
    selectedBackgroundImageId: string | null;

    // Actions
    /** Imports an image (data URL or http(s) URL), centered on the field. */
    addBackgroundImage: (src: string, name: string, naturalWidth: number, naturalHeight: number) => void;
    updateBackgroundImage: (id: string, attrs: Partial<BackgroundImage>) => void;
    deleteBackgroundImage: (id: string) => void;
    toggleBackgroundImageVisibility: (id: string) => void;
    /** Locks/unlocks an image: a locked one is not editable on the grid. */
    toggleBackgroundImageLock: (id: string) => void;
    setBackgroundImageOpacity: (id: string, opacity: number) => void;
    setSelectedBackgroundImageId: (id: string | null) => void;
}

/**
 * Creates the background image slice (US-052). Selections of background
 * images and obstacles are mutually exclusive (each setter clears the
 * other, mirroring the waypoint selection rules).
 * @param set - Zustand state setter
 * @param get - Zustand state getter
 * @returns the background image slice properties
 */
export const createBackgroundImageSlice: StateCreator<DrawingState, [], [], BackgroundImageSlice> = (set, get) => ({
    backgroundImages: [],
    selectedBackgroundImageId: null,

    addBackgroundImage: (src: string, name: string, naturalWidth: number, naturalHeight: number): void => {
        const image = createBackgroundImage(
            crypto.randomUUID(),
            src,
            name,
            naturalWidth,
            naturalHeight,
            get().fieldWidthMeters * METERS_TO_PX,
            get().fieldLengthMeters * METERS_TO_PX,
        );

        set((state) => ({ backgroundImages: [...state.backgroundImages, image] }));
    },

    updateBackgroundImage: (id: string, attrs: Partial<BackgroundImage>): void => {
        set((state) => ({
            backgroundImages: state.backgroundImages.map((image) => (image.id === id ? { ...image, ...attrs } : image)),
        }));
    },

    deleteBackgroundImage: (id: string): void => {
        set((state) => ({
            backgroundImages: state.backgroundImages.filter((image) => image.id !== id),
            selectedBackgroundImageId: state.selectedBackgroundImageId === id ? null : state.selectedBackgroundImageId,
        }));
    },

    toggleBackgroundImageVisibility: (id: string): void => {
        set((state) => ({
            backgroundImages: state.backgroundImages.map((image) =>
                image.id === id ? { ...image, visible: !image.visible } : image,
            ),
        }));
    },

    toggleBackgroundImageLock: (id: string): void => {
        set((state) => ({
            backgroundImages: state.backgroundImages.map((image) =>
                image.id === id ? { ...image, locked: !image.locked } : image,
            ),
            // Locking a selected image deselects it: a locked image must
            // not keep the transformer handles attached (US-053).
            selectedBackgroundImageId:
                state.selectedBackgroundImageId === id &&
                state.backgroundImages.some((image) => image.id === id && !image.locked)
                    ? null
                    : state.selectedBackgroundImageId,
        }));
    },

    setBackgroundImageOpacity: (id: string, opacity: number): void => {
        set((state) => ({
            backgroundImages: state.backgroundImages.map((image) => (image.id === id ? { ...image, opacity } : image)),
        }));
    },

    setSelectedBackgroundImageId: (id: string | null): void => {
        set((state) => ({
            selectedBackgroundImageId: id,
            // Selecting an image deselects the obstacle (mutual exclusion)
            // and disarms the placement tool.
            selectedId: id !== null ? null : state.selectedId,
            currentShapeType: id !== null ? null : state.currentShapeType,
        }));
    },
});
