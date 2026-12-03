import type { ObstacleType } from '../types/obstacleTypes';

/** Sidebar width in px (see App.tsx). */
export const SIDEBAR_WIDTH_PX = 320;

/** Export filename of a course (the .dacm.json format, see courseSchema.ts). */
export const EXPORT_FILENAME = 'myCourse.dacm.json';

/** Drawing ratio dividing all obstacle lengths on the canvas. */
export const OBSTACLE_RATIO = 2.5;

/**
 * Conversion metres -> px canvas (US-033): les longueurs reelles sont
 * exprimees en cm (echelle FCI) et divisees par OBSTACLE_RATIO, donc
 * 1 m = 100 / OBSTACLE_RATIO px (40 px).
 */
export const METERS_TO_PX = 100 / OBSTACLE_RATIO;

/** Dimensions par defaut du terrain (ring officiel recommande) : 20 m x 40 m (US-033). */
export const DEFAULT_FIELD_WIDTH_METERS = 40;
export const DEFAULT_FIELD_LENGTH_METERS = 20;

/** Taille de cellule de grille par defaut, en metres entiers (US-033). */
export const DEFAULT_CELL_SIZE_METERS = 1;

/**
 * Zone morte (px) maintenue libre autour du rectangle du terrain (US-033) :
 * reservee aux futures informations peripheriques (legende, notes...).
 */
export const FIELD_DEAD_ZONE_PX = 60;

/**
 * Convertit une taille de cellule exprimee en metres (entier) en px canvas,
 * avec la meme echelle que les obstacles (METERS_TO_PX).
 * @param meters - taille de cellule en metres (valeur entiere attendue)
 * @returns la taille de cellule en px
 */
export const cellSizePx = (meters: number): number => meters * METERS_TO_PX;

/** Default primary drawing color for obstacles (US-036: the user can
 * change it in the sidebar; the choice is persisted in localStorage). */
export const DEFAULT_OBSTACLE_PRIMARY_COLOR = '#1155FF';
/** Default secondary color (contact zones and details), readable on the
 * light background; user-configurable since US-036. */
export const DEFAULT_OBSTACLE_SECONDARY_COLOR = '#F59E0B';

/** Field sheet background: near-white, like a course-plan sheet laid on
 * the gray support (US-034). */
export const CANVAS_BACKGROUND = '#F8FAFC';
/** Color of the support around the field sheet (US-034): the whole area
 * outside the field rectangle looks like a sheet of paper laid on a gray
 * table. No shadow is added. The dead zone (60 px) already contains the
 * rulers: its width is at least twice the ruler label size (about 30 px),
 * so the labels stay fully on the gray support. */
export const FIELD_SUPPORT_COLOR = '#ccdae9';

/** Visual style of the grid overlay. */
export const GRID_STROKE = '#000';
/** Grid opacity (dark and visible on the light background). */
export const GRID_OPACITY = 0.3;

// Trajectory feature (US-043): visual constants of the numbered waypoints
// and of the automatic Bezier trajectories.
/** Side of the square waypoint marker, in px. */
export const WAYPOINT_SQUARE_PX = 30;
/** Fill color of the waypoint square (near-black, readable on the sheet). */
export const WAYPOINT_FILL_COLOR = '#111827';
/** Color of the waypoint number. */
export const WAYPOINT_TEXT_COLOR = '#FFFFFF';
/** Font size of the waypoint number, in px. */
export const WAYPOINT_FONT_SIZE = 16;
/** Color of the dashed line linking a number to its attachment node. */
export const WAYPOINT_DASH_COLOR = '#6B7280';
/** Dash pattern of the number-to-node line, in px. */
export const WAYPOINT_DASH_PATTERN = [6, 4];
/** Stroke color of the automatic trajectory curves. */
export const TRAJECTORY_COLOR = '#0a0a0a';
/** Stroke width of the automatic trajectory curves, in px. */
export const TRAJECTORY_STROKE_WIDTH = 1;
/** Default length of a Bezier control point, from its node, in px (1 m). */
export const TRAJECTORY_CONTROL_LENGTH_PX = METERS_TO_PX;
/** Background color of the segment length labels (white square, US-049). */
export const SEGMENT_LABEL_BG_COLOR = '#FFFFFF';
/** Font size of the segment length labels, in px (US-049). */
export const SEGMENT_LABEL_FONT_SIZE = 12;
/** Height of the segment length labels, in px (US-049). */
export const SEGMENT_LABEL_HEIGHT_PX = 16;
/** Horizontal padding of the segment length labels, in px (US-049). */
export const SEGMENT_LABEL_PADDING_PX = 4;
/** Approximate width of one character of a segment length label, in px (US-049). */
export const SEGMENT_LABEL_CHAR_WIDTH_PX = 7;

/** Minimum size (px) allowed by the Transformer. */
export const MIN_OBSTACLE_SIZE = 10;

/** Default opacity of a newly imported background image (US-052). */
export const BACKGROUND_IMAGE_DEFAULT_OPACITY = 0.5;
/** Minimum width/height (px) a background image can be resized to (US-052). */
export const MIN_BACKGROUND_IMAGE_SIZE = 20;

/** Default dimensions of the hurdle (Jump), FCI scale, expressed before the ratio. */
export const JUMP_DEFAULTS = { barWidth: 130, barThickness: 5, hurdleWidth: 50, hurdleDepth: 40, hurdleThickness: 10 };

/**
 * Default dimensions of the oxer (double), FCI scale, expressed before the ratio:
 * same structure as the hurdle, with an entry plane and a back plane (the higher
 * one) separated by the `spread` depth (regulated between 30 and 90 cm).
 */
export const OXER_DEFAULTS = {
    barWidth: 130,
    barThickness: 5,
    hurdleWidth: 50,
    hurdleDepth: 40,
    hurdleThickness: 10,
    spread: 60,
};

/**
 * Default dimensions of the long jump, FCI scale, expressed before the ratio:
 * 2 to 4 successive boards spread over a total depth of 120 cm (FCI: 2 to 4
 * elements, total depth up to about 120 cm), each board 120 cm wide. The
 * default is the full Large config with 4 elements.
 */
export const LONG_JUMP_DEFAULTS = { elementCount: 4, boardDepth: 15, boardWidth: 120, totalDepth: 120 };

/**
 * Default dimensions of the tyre, FCI scale, expressed before the ratio:
 * 60 cm inner opening (regulated), 10 cm rim thickness, hung inside a square
 * frame of `frameSize` standing on the ground.
 */
export const TIRE_DEFAULTS = { innerDiameter: 60, tireThickness: 10, frameSize: 100 };

/**
 * Default dimensions of the wall / viaduct, FCI scale, expressed before the
 * ratio: solid panel 130 cm wide (regulated 120-130 range) and 20 cm thick,
 * flanked by two detached square pillars (100-120 cm high, width and depth
 * 20-40 cm each per the guidelines - 40 x 40 cm here).
 */
export const WALL_DEFAULTS = { width: 130, depth: 20, pillarSize: 40 };

/** Default dimensions of the seesaw (Seesaw), FCI scale, expressed before the ratio. */
export const SEESAW_DEFAULTS = { width: 30, length: 370, zoneLength: 90 };

/** Default dimensions of the dog walk (DogWalk), FCI scale, expressed before the ratio. */
export const DOG_WALK_DEFAULTS = { width: 30, elementLength: 370, zoneLength: 90 };

/** Default dimensions of the A-Frame, FCI scale, expressed before the ratio. */
export const A_FRAME_DEFAULTS = { width: 90, elementLength: 270, zoneLength: 106 };

/** Default dimensions of the weave poles: 12 poles spaced 60 cm, Ø 4 cm, FCI scale, expressed before the ratio. */
export const WEAVE_POLES_DEFAULTS = { poleCount: 12, poleSpacing: 60, poleDiameter: 4 };

/** Default dimensions of the semi weave poles: training-only weave limited to 6 poles, every other weave characteristic kept. */
export const SEMI_WEAVE_POLES_DEFAULTS = { ...WEAVE_POLES_DEFAULTS, poleCount: 6 };

/**
 * Tunnel constants (US-020), FCI scale, expressed before the ratio:
 * regulated 60 cm inner diameter plus a 3 cm wall, chain segments of
 * ~50 cm hinged together, max curvature of +/- 25 deg between two
 * consecutive segments (per-obstacle, no global constraint, raised from
 * 20 deg after on-grid testing). Interaction: dragging a free end moves
 * the whole tunnel (rigid 1:1 translation); curving only happens while
 * the opposite end is pinned (right-click), with a bend-side hysteresis
 * in the rope solve so over-curving resists smoothly instead of jumping.
 */
export const TUNNEL_OUTER_DIAMETER = 60 + 2 * 3;
export const TUNNEL_SEGMENT_LENGTH = 50;
export const TUNNEL_MAX_BEND_DEG = 25;

/** Regulated tunnel length per sub-type (FCI section 4.6: 300 to 600 cm). */
export const TUNNEL_LENGTHS_BY_TYPE: Record<'tunnel6m' | 'tunnel5m' | 'tunnel4m' | 'tunnel3m', number> = {
    tunnel6m: 600,
    tunnel5m: 500,
    tunnel4m: 400,
    tunnel3m: 300,
};

/**
 * Whether the obstacle type is a tunnel (US-039): tunnels are kept at the
 * beginning of the single obstacles array so they always render under the
 * other obstacles.
 * @param type - the obstacle type to test
 * @returns true when the type is one of the tunnel sub-types
 */
export const isTunnelType = (type: ObstacleType): boolean => type in TUNNEL_LENGTHS_BY_TYPE;

// Visible horizontal lengths (slope projection) for the long
// of length: the inclined body loses sqrt(length² - height²) in canvas px.
// Exported since US-042: the trajectory anchor nodes sit on the visible
// extremities of the inclined obstacles.
export const SEESAW_VISIBLE_LENGTH = Math.sqrt(SEESAW_DEFAULTS.length ** 2 - 120 ** 2);
export const DOG_WALK_VISIBLE_LENGTH = Math.sqrt(DOG_WALK_DEFAULTS.elementLength ** 2 - 120 ** 2);
export const A_FRAME_VISIBLE_LENGTH = Math.sqrt(A_FRAME_DEFAULTS.elementLength ** 2 - 170 ** 2);

/**
 * Bounding box (width x height) of the obstacle placed on click, per type,
 * computed from the FCI dims above. Types without a dedicated
 * (US-017+ onwards) are missing: they fall back to the grid
 * size when placed.
 */
export const OBSTACLE_SIZES: { [K in ObstacleType]?: { width: number; height: number } } = {
    jump: { width: JUMP_DEFAULTS.hurdleDepth, height: JUMP_DEFAULTS.barWidth + 2 * JUMP_DEFAULTS.hurdleWidth },
    oxer: {
        width: OXER_DEFAULTS.spread + OXER_DEFAULTS.hurdleDepth,
        height: OXER_DEFAULTS.barWidth + 2 * OXER_DEFAULTS.hurdleWidth,
    },
    longJump: { width: LONG_JUMP_DEFAULTS.totalDepth, height: LONG_JUMP_DEFAULTS.boardWidth },
    tire: { width: TIRE_DEFAULTS.frameSize, height: TIRE_DEFAULTS.frameSize },
    // The wall follows the jump convention: local x = pillar depth (the
    // widest part, 30 cm), local y = panel span + the two pillars (180 cm).
    wall: { width: WALL_DEFAULTS.pillarSize, height: WALL_DEFAULTS.width + 2 * WALL_DEFAULTS.pillarSize },
    seesaw: { width: SEESAW_DEFAULTS.width, height: SEESAW_VISIBLE_LENGTH },
    dogWalk: { width: DOG_WALK_DEFAULTS.width, height: DOG_WALK_DEFAULTS.elementLength + DOG_WALK_VISIBLE_LENGTH },
    aFrame: { width: A_FRAME_DEFAULTS.width, height: 2 * A_FRAME_VISIBLE_LENGTH },
    // The lateral width of the weave poles is arbitrary (one pole spacing);
    // only the row length is regulated: (pole count - 1) * spacing.
    weavePols: {
        width: WEAVE_POLES_DEFAULTS.poleSpacing,
        height: (WEAVE_POLES_DEFAULTS.poleCount - 1) * WEAVE_POLES_DEFAULTS.poleSpacing,
    },
    semiWeavePols: {
        width: SEMI_WEAVE_POLES_DEFAULTS.poleSpacing,
        height: (SEMI_WEAVE_POLES_DEFAULTS.poleCount - 1) * SEMI_WEAVE_POLES_DEFAULTS.poleSpacing,
    },
    // Tunnel footprints: outer diameter wide, regulated length long.
    tunnel6m: { width: TUNNEL_OUTER_DIAMETER, height: TUNNEL_LENGTHS_BY_TYPE.tunnel6m },
    tunnel5m: { width: TUNNEL_OUTER_DIAMETER, height: TUNNEL_LENGTHS_BY_TYPE.tunnel5m },
    tunnel4m: { width: TUNNEL_OUTER_DIAMETER, height: TUNNEL_LENGTHS_BY_TYPE.tunnel4m },
    tunnel3m: { width: TUNNEL_OUTER_DIAMETER, height: TUNNEL_LENGTHS_BY_TYPE.tunnel3m },
};
