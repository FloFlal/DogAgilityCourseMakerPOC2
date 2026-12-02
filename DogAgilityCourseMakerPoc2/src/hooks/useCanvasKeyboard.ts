import { useEffect } from 'react';
import { cellSizePx } from '../constants/canvasDefaults';
import { useDrawingStore } from '../store/useDrawingStore';

// Fine step by default, in px (the Shift key gives the fast step)
const FINE_STEP_PX = 1;

// Arrow-key moves: [dx, dy]
const ARROW_DELTAS: Record<string, [number, number]> = {
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
};

// Keyboard navigation does not apply to input fields
function isTextEntryTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;

    return (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable
    );
}

/**
 * Canvas keyboard navigation:
 * - Escape: deselects the selected obstacle, then the selected number
 *   (US-043), then the selected background image (US-052), otherwise
 *   deselects the active placement tool
 * - Delete / Backspace: deletes the selected obstacle, the selected
 *   number (US-043, the remaining numbers are renumbered implicitly)
 *   or the selected background image (US-052)
 * - Arrows: fine move of the selected obstacle (one pixel)
 *   (Shift + arrow: fast move of one grid cell), clamped to
 *   coords positives
 *
 * Ignored when the focus is inside an input field. The listener is
 * attached to window and read back via getState(): no re-subscription.
 */
export function useCanvasKeyboard(): void {
    useEffect((): (() => void) => {
        const handleKeyDown = (e: KeyboardEvent): void => {
            if (isTextEntryTarget(e.target)) return;

            const store = useDrawingStore.getState();
            const { selectedId } = store;

            // Escape deselects the active item: the selected obstacle, the
            // selected number (US-043), the selected background image
            // (US-052), otherwise the placement tool (mutual exclusion).
            if (e.key === 'Escape') {
                if (selectedId !== null) {
                    store.setSelectedId(null);
                } else if (store.selectedWaypointId !== null) {
                    store.setSelectedWaypointId(null);
                } else if (store.selectedBackgroundImageId !== null) {
                    store.setSelectedBackgroundImageId(null);
                } else if (store.currentShapeType !== null) {
                    store.setCurrentShapeType(null);
                }

                return;
            }

            // US-043: a selected number takes precedence over obstacle
            // deletion (the selections are mutually exclusive anyway).
            if (store.selectedWaypointId !== null) {
                if (e.key === 'Delete' || e.key === 'Backspace') {
                    e.preventDefault();
                    store.deleteWaypoint(store.selectedWaypointId);
                }

                return;
            }

            if (selectedId === null) {
                // US-052: a selected background image is deletable too (the
                // selections are mutually exclusive anyway).
                if (
                    store.selectedBackgroundImageId !== null &&
                    (e.key === 'Delete' || e.key === 'Backspace')
                ) {
                    e.preventDefault();
                    store.deleteBackgroundImage(store.selectedBackgroundImageId);
                }

                return;
            }

            if (e.key === 'Delete' || e.key === 'Backspace') {
                e.preventDefault();
                store.deleteShape(selectedId);

                return;
            }

            const direction = ARROW_DELTAS[e.key];

            if (!direction) return;

            // Fine step by default; Shift moves a whole grid cell.
            const step = e.shiftKey ? cellSizePx(store.cellSizeMeters) : FINE_STEP_PX;
            const obstacle = store.obstacles.find((o) => o.id === selectedId);

            if (!obstacle) return;

            e.preventDefault();
            store.updateShape(selectedId, {
                x: Math.max(0, obstacle.x + direction[0] * step),
                y: Math.max(0, obstacle.y + direction[1] * step),
            });
        };

        window.addEventListener('keydown', handleKeyDown);

        return (): void => {
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, []);
}
