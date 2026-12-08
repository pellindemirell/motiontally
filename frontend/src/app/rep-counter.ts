/** A landmark in any 2D unit; visibility is MediaPipe's 0–1 score. */
export interface Point {
  x: number;
  y: number;
  visibility?: number;
}

export type Side = 'left' | 'right';

/** Three landmarks whose middle one is the joint being measured, e.g. shoulder–elbow–wrist. */
export interface Limb {
  side: Side;
  points: [Point, Point, Point];
}

export interface Thresholds {
  /** Angle the joint must go under to count as flexed (turning point of the rep). */
  flexedBelow: number;
  /** Angle the joint must go over to count as extended (start/end of the rep). */
  extendedAbove: number;
}

export interface Exercise {
  /** BlazePose landmark indices [outer, joint, outer] per side. */
  joints: Record<Side, [number, number, number]>;
  thresholds: Thresholds;
}

export type ExerciseId = 'curl' | 'squat';

// Thresholds are starting values, not yet tuned on labelled recordings (see docs/method.md).
export const EXERCISES: Record<ExerciseId, Exercise> = {
  // Shoulder–elbow–wrist.
  curl: {
    joints: { left: [11, 13, 15], right: [12, 14, 16] },
    thresholds: { flexedBelow: 50, extendedAbove: 150 },
  },
  // Hip–knee–ankle.
  squat: {
    joints: { left: [23, 25, 27], right: [24, 26, 28] },
    thresholds: { flexedBelow: 100, extendedAbove: 160 },
  },
};

/** Angle at b in degrees (0 = fully folded, 180 = straight), or null if undefined. */
export function jointAngle(a: Point, b: Point, c: Point): number | null {
  const ax = a.x - b.x,
    ay = a.y - b.y;
  const cx = c.x - b.x,
    cy = c.y - b.y;
  const lengths = Math.hypot(ax, ay) * Math.hypot(cx, cy);
  if (lengths === 0) return null;
  const cos = Math.min(1, Math.max(-1, (ax * cx + ay * cy) / lengths));
  return (Math.acos(cos) * 180) / Math.PI;
}

/**
 * The better-visible limb from normalized (0–1) landmarks, or null if its weakest
 * point is below minVisibility or any of its points is outside the frame.
 */
export function pickLimb(
  landmarks: Point[] | undefined,
  joints: Exercise['joints'],
  minVisibility: number,
): Limb | null {
  if (!landmarks) return null;
  let best: { limb: Limb; score: number } | null = null;
  for (const side of ['left', 'right'] as const) {
    const [a, b, c] = joints[side].map((i) => landmarks[i]);
    if (!a || !b || !c) continue;
    // Normalized coords outside 0–1 are guesses beyond the frame edge.
    const inFrame = [a, b, c].every((pt) => pt.x >= 0 && pt.x <= 1 && pt.y >= 0 && pt.y <= 1);
    const score = inFrame ? Math.min(a.visibility ?? 0, b.visibility ?? 0, c.visibility ?? 0) : 0;
    if (!best || score > best.score) best = { limb: { side, points: [a, b, c] }, score };
  }
  return best && best.score >= minVisibility ? best.limb : null;
}

export type Phase = 'unknown' | 'extended' | 'flexed';

/**
 * Counts reps from a stream of joint angles.
 * A rep is extended → flexed → extended; the gap between the two thresholds
 * is the hysteresis band, so jitter around one threshold never counts.
 */
export class RepCounter {
  reps = 0;
  phase: Phase = 'unknown';
  waiting = false;
  minAngle: number | null = null;
  maxAngle: number | null = null;

  readonly thresholds: Thresholds;

  constructor(thresholds: Thresholds = EXERCISES.curl.thresholds) {
    this.thresholds = thresholds;
    if (thresholds.flexedBelow >= thresholds.extendedAbove) {
      throw new Error('flexedBelow must be lower than extendedAbove');
    }
  }

  /** Feed one frame; null means the limb was not reliably visible. */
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

/** Runs a recorded angle trace through a fresh counter; used by the tuning script. */
export function countReps(angles: (number | null)[], thresholds: Thresholds): number {
  const counter = new RepCounter(thresholds);
  angles.forEach((a) => counter.update(a));
  return counter.reps;
}
