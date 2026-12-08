// Counts reps in labelled videos with the real app and reports accuracy.
// Usage: npm run eval            (reads eval-data/labels.csv and eval-data/videos/)
//        npm run eval -- --data path/to/dir
import { chromium } from '@playwright/test';
import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { parseLabels, score } from '../src/app/metrics.ts';
import { EXERCISES } from '../src/app/rep-counter.ts';

const argAt = process.argv.indexOf('--data');
const dataDir = resolve(argAt > 0 ? process.argv[argAt + 1] : 'eval-data');
const dist = resolve('dist/motiontally/browser');
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.wasm': 'application/wasm',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
};

const labels = parseLabels(await readFile(join(dataDir, 'labels.csv'), 'utf8'));
for (const l of labels) {
  if (!(l.exercise in EXERCISES)) throw new Error(`Unknown exercise "${l.exercise}" for ${l.file}`);
  if (!existsSync(join(dataDir, 'videos', l.file)))
    throw new Error(`Missing video: videos/${l.file}`);
}
if (!existsSync(join(dist, 'index.html'))) throw new Error('Build the app first: npm run build');

// Minimal static server for the production build.
const server = createServer(async (req, res) => {
  const path = resolve(dist, '.' + decodeURIComponent(new URL(req.url, 'http://x').pathname));
  const file =
    path.startsWith(dist + sep) && existsSync(path) && !path.endsWith(sep)
      ? path
      : join(dist, 'index.html');
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
}).listen(0);
const base = `http://localhost:${server.address().port}`;

const browser = await chromium.launch();
const rows = [];
try {
  for (const [i, l] of labels.entries()) {
    const page = await browser.newPage(); // fresh tracker state per video
    await page.goto(`${base}/?eval&fast`);
    await page.locator(`input[name=exercise][value=${l.exercise}]`).check();
    await page.getByTestId('file-input').setInputFiles(join(dataDir, 'videos', l.file));
    await page.waitForFunction(
      () => window.motiontallyResult || document.querySelector('[role=alert]'),
      null,
      {
        timeout: 15 * 60_000,
      },
    );
    const result = await page.evaluate(() => window.motiontallyResult);
    if (!result) throw new Error(`${l.file}: ${await page.getByRole('alert').innerText()}`);
    await page.close();
    rows.push({
      file: l.file,
      exercise: l.exercise,
      split: l.split,
      expected: l.reps,
      predicted: result.reps,
      seconds: result.seconds,
      fps: result.fps,
      p95Ms: result.p95Ms,
      angles: result.angles,
    });
    console.error(
      `[${i + 1}/${labels.length}] ${l.file}: expected ${l.reps}, counted ${result.reps}`,
    );
  }
} finally {
  await browser.close();
  server.close();
}

const pct = (x) => `${Math.round(x * 100)}%`;
const lines = [
  '| Exercise | Split | Videos | MAE (reps) | Exact | Within ±1 |',
  '|---|---|---:|---:|---:|---:|',
];
for (const exercise of [...new Set(rows.map((r) => r.exercise))]) {
  for (const split of ['train', 'test', 'all']) {
    const s = score(
      rows.filter((r) => r.exercise === exercise && (split === 'all' || r.split === split)),
    );
    if (s.n)
      lines.push(
        `| ${exercise} | ${split} | ${s.n} | ${s.mae.toFixed(2)} | ${pct(s.exact)} | ${pct(s.within1)} |`,
      );
  }
}
const table = lines.join('\n');
console.log(table);

let commit = 'unknown';
try {
  commit = execSync('git rev-parse --short HEAD').toString().trim();
} catch {
  /* not a git checkout */
}
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
await mkdir('eval-results', { recursive: true });
const out = join('eval-results', `${stamp}.json`);
await writeFile(
  out,
  JSON.stringify(
    {
      date: new Date().toISOString(),
      commit,
      model: 'pose_landmarker_lite (float16/1)',
      thresholds: Object.fromEntries(Object.entries(EXERCISES).map(([k, v]) => [k, v.thresholds])),
      rows,
    },
    null,
    2,
  ),
);
await writeFile(
  join('eval-results', 'latest.md'),
  `# Evaluation ${new Date().toISOString().slice(0, 10)} (commit ${commit})\n\n${table}\n`,
);
console.error(`Saved ${out} (angle traces only; no video pixels).`);
