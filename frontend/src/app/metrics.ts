// Evaluation metrics and threshold search, shared by scripts/eval.mjs and scripts/tune.mjs.
import { countReps, type Thresholds } from './rep-counter.ts';

export interface EvalRow {
  file: string;
  exercise: string;
  split: string;
  expected: number;
  predicted: number;
}

export interface Score {
  n: number;
  /** Mean absolute error in reps. */
  mae: number;
  /** Share of videos counted exactly right (0–1). */
  exact: number;
  /** Share of videos off by at most one rep (0–1). */
  within1: number;
}

export function score(rows: Pick<EvalRow, 'expected' | 'predicted'>[]): Score {
  const n = rows.length;
  if (n === 0) return { n, mae: 0, exact: 0, within1: 0 };
  const errors = rows.map((r) => Math.abs(r.predicted - r.expected));
  return {
    n,
    mae: errors.reduce((a, b) => a + b, 0) / n,
    exact: errors.filter((e) => e === 0).length / n,
    within1: errors.filter((e) => e <= 1).length / n,
  };
}

export interface Trace {
  angles: (number | null)[];
  expected: number;
}

/**
 * Grid search for the thresholds with the lowest MAE on the given traces.
 * Ties keep the widest hysteresis gap, which is the most jitter-tolerant choice.
 */
export function tune(traces: Trace[], step = 5): { thresholds: Thresholds; mae: number } {
  let best = { thresholds: { flexedBelow: 0, extendedAbove: 0 }, mae: Infinity, gap: -1 };
  for (let flexedBelow = 10; flexedBelow < 180; flexedBelow += step) {
    for (let extendedAbove = flexedBelow + step; extendedAbove <= 180; extendedAbove += step) {
      const thresholds = { flexedBelow, extendedAbove };
      const mae = score(
        traces.map((t) => ({ expected: t.expected, predicted: countReps(t.angles, thresholds) })),
      ).mae;
      const gap = extendedAbove - flexedBelow;
      if (mae < best.mae || (mae === best.mae && gap > best.gap)) best = { thresholds, mae, gap };
    }
  }
  return { thresholds: best.thresholds, mae: best.mae };
}

/**
 * Ablation baseline: the best single threshold (a 1° band, i.e. no real hysteresis).
 * Shows how much the hysteresis gap itself contributes.
 */
export function tuneSingle(traces: Trace[]): { thresholds: Thresholds; mae: number } {
  let best = { thresholds: { flexedBelow: 0, extendedAbove: 1 }, mae: Infinity };
  for (let t = 10; t <= 175; t++) {
    const thresholds = { flexedBelow: t - 0.5, extendedAbove: t + 0.5 };
    const mae = score(
      traces.map((tr) => ({ expected: tr.expected, predicted: countReps(tr.angles, thresholds) })),
    ).mae;
    if (mae < best.mae) best = { thresholds, mae };
  }
  return best;
}

/** Parses the labels CSV: file,exercise,reps,split[,notes]. Lines starting with # are comments. */
export function parseLabels(
  csv: string,
): { file: string; exercise: string; reps: number; split: string }[] {
  const lines = csv
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));
  const [header, ...rows] = lines;
  if (!header?.startsWith('file,exercise,reps,split'))
    throw new Error('labels.csv must start with: file,exercise,reps,split');
  return rows.map((line, i) => {
    const [file, exercise, reps, split] = line.split(',').map((c) => c.trim());
    const n = Number(reps);
    if (!file || !exercise || !Number.isInteger(n) || n < 0 || !['train', 'test'].includes(split)) {
      throw new Error(`labels.csv line ${i + 2} is invalid: ${line}`);
    }
    return { file, exercise, reps: n, split };
  });
}
