/** A landmark in any 2D unit; visibility is MediaPipe's 0–1 score. */
export interface Point {
  x: number;
  y: number;
  visibility?: number;
}

export type Side = 'left' | 'right';
export interface Arm {
  side: Side;
  shoulder: Point;
  elbow: Point;
  wrist: Point;
}

// BlazePose indices: shoulder, elbow, wrist.
const ARM_INDICES: Record<Side, [number, number, number]> = {
  left: [11, 13, 15],
  right: [12, 14, 16],
};

/** Angle at the elbow in degrees (0 = fully folded, 180 = straight), or null if undefined. */
export function elbowAngle(shoulder: Point, elbow: Point, wrist: Point): number | null {
  const ax = shoulder.x - elbow.x, ay = shoulder.y - elbow.y;
  const bx = wrist.x - elbow.x, by = wrist.y - elbow.y;
  const lengths = Math.hypot(ax, ay) * Math.hypot(bx, by);
  if (lengths === 0) return null;
  const cos = Math.min(1, Math.max(-1, (ax * bx + ay * by) / lengths));
  return (Math.acos(cos) * 180) / Math.PI;
}

/**
 * The better-visible arm from normalized (0–1) landmarks, or null if its weakest
 * point is below minVisibility or any of its points is outside the frame.
 */
export function pickArm(landmarks: Point[] | undefined, minVisibility: number): Arm | null {
  if (!landmarks) return null;
  let best: { arm: Arm; score: number } | null = null;
  for (const side of ['left', 'right'] as const) {
    const [s, e, w] = ARM_INDICES[side].map((i) => landmarks[i]);
    if (!s || !e || !w) continue;
    // Normalized coords outside 0–1 are guesses beyond the frame edge.
    const inFrame = [s, e, w].every((pt) => pt.x >= 0 && pt.x <= 1 && pt.y >= 0 && pt.y <= 1);
    const score = inFrame ? Math.min(s.visibility ?? 0, e.visibility ?? 0, w.visibility ?? 0) : 0;
    if (!best || score > best.score) best = { arm: { side, shoulder: s, elbow: e, wrist: w }, score };
  }
  return best && best.score >= minVisibility ? best.arm : null;
}

export type Phase = 'unknown' | 'extended' | 'flexed';

export interface CurlThresholds {
  /** Angle the elbow must go under to count as flexed (top of the curl). */
  flexedBelow: number;
  /** Angle the elbow must go over to count as extended (bottom of the curl). */
  extendedAbove: number;
}

/**
 * Counts biceps curls from a stream of elbow angles.
 * A rep is extended → flexed → extended; the gap between the two thresholds
 * is the hysteresis band, so jitter around one threshold never counts.
 */
export class CurlCounter {
  reps = 0;
  phase: Phase = 'unknown';
  waiting = false;
  minAngle: number | null = null;
  maxAngle: number | null = null;

  constructor(readonly thresholds: CurlThresholds = { flexedBelow: 50, extendedAbove: 150 }) {
    if (thresholds.flexedBelow >= thresholds.extendedAbove) {
      throw new Error('flexedBelow must be lower than extendedAbove');
    }
  }

  /** Feed one frame; null means the arm was not reliably visible. */
  update(angle: number | null): void {
    this.waiting = angle === null;
    if (angle === null) return;

    this.minAngle = this.minAngle === null ? angle : Math.min(this.minAngle, angle);
    this.maxAngle = this.maxAngle === null ? angle : Math.max(this.maxAngle, angle);

    const { flexedBelow, extendedAbove } = this.thresholds;
    if (angle > extendedAbove) {
      if (this.phase === 'flexed') this.reps++;
      this.phase = 'extended';
    } else if (angle < flexedBelow && this.phase === 'extended') {
      this.phase = 'flexed';
    }
  }

  reset(): void {
    this.reps = 0;
    this.phase = 'unknown';
    this.waiting = false;
    this.minAngle = this.maxAngle = null;
  }
}
