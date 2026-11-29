/**
 * Trajectory anchor node types (US-042): shared vocabulary between the
 * anchor geometry service (anchorNodes.ts) and the future trajectory
 * feature (US-043: numbered waypoints and Bezier curves).
 */

/** Role of an anchor node: start or end of the obstacle travel axis. */
export type AnchorRole = 'entry' | 'exit';

/** A trajectory attachment point on an obstacle, in world canvas px. */
export interface AnchorNode {
  x: number;
  y: number;
}

/**
 * The two anchor nodes of an obstacle plus its directionality.
 * For directional obstacles (seesaw, longJump, oxer) `entry` is the node
 * where the dog starts and `exit` the one where it leaves. For
 * bidirectional types the two nodes are interchangeable and the
 * `entry`/`exit` labels carry no meaning (the caller picks the closest one).
 */
export interface AnchorNodes {
  entry: AnchorNode;
  exit: AnchorNode;
  /** True when the obstacle type imposes a fixed travel direction. */
  directional: boolean;
}
