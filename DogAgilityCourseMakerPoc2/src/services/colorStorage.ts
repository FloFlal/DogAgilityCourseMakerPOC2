/**
 * Color persistence service (US-036): stores the user's primary and
 * secondary obstacle colors in localStorage so the choice survives a
 * reload. Colors are NOT part of the course import/export format: they
 * are a user preference, not course data.
 * Pure logic, independent of the Zustand store. Every access is wrapped
 * in try/catch so a missing or full localStorage never breaks the app.
 */

/** The two user-configurable obstacle colors. */
export interface StoredColors {
    /** Primary color of the obstacles (tube, planks, contact zones base). */
    primaryColor: string;
    /** Secondary color (details, markers, anchors). */
    secondaryColor: string;
}

/** localStorage key holding the stored colors as a JSON object. */
const STORAGE_KEY = 'dogAgilityCourseMaker.colors';

/** Strict hex color format accepted both by the inputs and the schema. */
const HEX_COLOR_PATTERN = /^#[0-9A-Fa-f]{6}$/;

/**
 * Reads the stored colors.
 * @returns the stored colors, or an empty object when nothing valid is
 *          stored (missing key, corrupted JSON, invalid values, storage
 *          unavailable)
 */
export function loadStoredColors(): Partial<StoredColors> {
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);

        if (!raw) return {};

        const parsed: unknown = JSON.parse(raw);

        if (typeof parsed !== 'object' || parsed === null) return {};

        const { primaryColor, secondaryColor } = parsed as Record<string, unknown>;
        const result: Partial<StoredColors> = {};

        if (typeof primaryColor === 'string' && HEX_COLOR_PATTERN.test(primaryColor)) {
            result.primaryColor = primaryColor;
        }

        if (typeof secondaryColor === 'string' && HEX_COLOR_PATTERN.test(secondaryColor)) {
            result.secondaryColor = secondaryColor;
        }

        return result;
    } catch {
        return {};
    }
}

/**
 * Persists the two colors.
 * @param colors - the colors to store
 */
export function saveStoredColors(colors: StoredColors): void {
    try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(colors));
    } catch {
        // Storage unavailable or full: the preference is simply not kept.
    }
}
