// Injectable fake stage returned by the react-konva mock drag-event
// target's getStage(): lets tests simulate a pan-aware pointer read
// (US-050) without a real Konva stage. When null, getStage() returns
// null exactly as before. Kept in its own module because the react-konva
// mock may only export components (react-refresh rule).
export const mockDragState: {
    stage: { getRelativePointerPosition: () => { x: number; y: number } } | null;
} = { stage: null };
