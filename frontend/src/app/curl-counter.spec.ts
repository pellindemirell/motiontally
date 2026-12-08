import { CurlCounter, elbowAngle, pickArm, Point } from './curl-counter';

const p = (x: number, y: number, visibility = 1): Point => ({ x, y, visibility });

/** 33 BlazePose landmarks; only shoulder/elbow/wrist indices matter here. */
function pose(left: Point[], right: Point[]): Point[] {
  const lm = Array.from({ length: 33 }, () => p(0, 0, 0));
  [lm[11], lm[13], lm[15]] = left;
  [lm[12], lm[14], lm[16]] = right;
  return lm;
}

describe('elbowAngle', () => {
  it('straight arm is 180°', () => {
    expect(elbowAngle(p(0, 0), p(0, 1), p(0, 2))).toBeCloseTo(180);
  });
  it('right angle is 90°', () => {
    expect(elbowAngle(p(0, 0), p(0, 1), p(1, 1))).toBeCloseTo(90);
  });
  it('fully folded arm is near 0°', () => {
    expect(elbowAngle(p(0, 0), p(0, 1), p(0.01, 0))).toBeLessThan(1);
  });
  it('returns null for a degenerate (zero-length) segment', () => {
    expect(elbowAngle(p(0, 0), p(0, 0), p(1, 1))).toBeNull();
  });
});

describe('pickArm', () => {
  const visible = [p(0.5, 0.2, 0.9), p(0.5, 0.4, 0.9), p(0.5, 0.6, 0.9)];
  const hidden = [p(0.5, 0.2, 0.2), p(0.5, 0.4, 0.2), p(0.5, 0.6, 0.2)];

  it('picks the arm whose weakest point is more visible', () => {
    expect(pickArm(pose(hidden, visible), 0.5)?.side).toBe('right');
    expect(pickArm(pose(visible, hidden), 0.5)?.side).toBe('left');
  });
  it('returns null when neither arm passes the visibility threshold', () => {
    expect(pickArm(pose(hidden, hidden), 0.5)).toBeNull();
  });
  it('rejects an arm with a point outside the frame', () => {
    const cutOff = [p(0.5, 0.5, 0.9), p(0.5, 0.8, 0.9), p(0.5, 1.2, 0.9)];
    expect(pickArm(pose(cutOff, hidden), 0.5)).toBeNull();
  });
  it('returns null for a missing pose', () => {
    expect(pickArm(undefined, 0.5)).toBeNull();
  });
});

describe('CurlCounter', () => {
  const feed = (c: CurlCounter, angles: (number | null)[]) => angles.forEach((a) => c.update(a));

  it('counts one rep for extended → flexed → extended', () => {
    const c = new CurlCounter();
    feed(c, [170, 120, 60, 40, 90, 160]);
    expect(c.reps).toBe(1);
  });

  it('counts several reps', () => {
    const c = new CurlCounter();
    feed(c, [170, 40, 170, 40, 170, 40, 170]);
    expect(c.reps).toBe(3);
  });

  it('does not count a half rep that never reaches full flexion', () => {
    const c = new CurlCounter();
    feed(c, [170, 70, 170, 70, 170]);
    expect(c.reps).toBe(0);
  });

  it('ignores jitter around one threshold (hysteresis)', () => {
    const c = new CurlCounter();
    feed(c, [170, 45, 55, 45, 55, 45, 100]);
    expect(c.reps).toBe(0);
    feed(c, [170]);
    expect(c.reps).toBe(1);
  });

  it('does not count when the session starts with the arm already flexed', () => {
    const c = new CurlCounter();
    feed(c, [40, 170]);
    expect(c.reps).toBe(0);
    feed(c, [40, 170]);
    expect(c.reps).toBe(1);
  });

  it('pauses on low-confidence frames without losing the phase', () => {
    const c = new CurlCounter();
    feed(c, [170, 40, null, null, 170]);
    expect(c.reps).toBe(1);
    expect(c.waiting).toBe(false);
    c.update(null);
    expect(c.waiting).toBe(true);
  });

  it('tracks the range of motion seen', () => {
    const c = new CurlCounter();
    feed(c, [165, 35, null, 172]);
    expect(c.minAngle).toBe(35);
    expect(c.maxAngle).toBe(172);
  });

  it('reset clears everything', () => {
    const c = new CurlCounter();
    feed(c, [170, 40, 170]);
    c.reset();
    expect(c.reps).toBe(0);
    expect(c.phase).toBe('unknown');
    expect(c.minAngle).toBeNull();
  });

  it('rejects thresholds without a hysteresis gap', () => {
    expect(() => new CurlCounter({ flexedBelow: 100, extendedAbove: 90 })).toThrow();
  });
});
