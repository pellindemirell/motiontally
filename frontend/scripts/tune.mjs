// Tunes thresholds on the train split of an eval run and reports them on the test split.
// Usage: npm run tune -- eval-results/<run>.json
import { readFile } from 'node:fs/promises';
import { score, tune, tuneSingle } from '../src/app/metrics.ts';
import { countReps, EXERCISES } from '../src/app/rep-counter.ts';

const file = process.argv[2];
if (!file) throw new Error('Usage: npm run tune -- eval-results/<run>.json');
const { rows } = JSON.parse(await readFile(file, 'utf8'));

const lines = [
  '| Exercise | Thresholds | Train MAE | Test MAE | Test exact |',
  '|---|---|---:|---:|---:|',
];
for (const exercise of [...new Set(rows.map((r) => r.exercise))]) {
  const train = rows.filter((r) => r.exercise === exercise && r.split === 'train');
  const test = rows.filter((r) => r.exercise === exercise && r.split === 'test');
  if (!train.length) {
    console.error(`${exercise}: no train videos, skipped`);
    continue;
  }
  const tuned = tune(train).thresholds; // never sees the test split
  const single = tuneSingle(train).thresholds; // ablation: no hysteresis
  for (const [name, t] of [
    ['default', EXERCISES[exercise].thresholds],
    ['single threshold', single],
    ['tuned', tuned],
  ]) {
    const on = (set) =>
      score(set.map((r) => ({ expected: r.expected, predicted: countReps(r.angles, t) })));
    const tr = on(train),
      te = on(test);
    lines.push(
      `| ${exercise} | ${name} ${t.flexedBelow}°/${t.extendedAbove}° | ${tr.mae.toFixed(2)} | ${te.n ? te.mae.toFixed(2) : '—'} | ${te.n ? Math.round(te.exact * 100) + '%' : '—'} |`,
    );
  }
}
console.log(lines.join('\n'));
