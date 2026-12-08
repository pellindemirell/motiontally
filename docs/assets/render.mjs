// Renders social-preview.html to social-preview.png (1200×630). Run from the repo root:
// node docs/assets/render.mjs   (needs Playwright, e.g. from frontend/node_modules)
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';

const here = (f) => fileURLToPath(new URL(f, import.meta.url));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.goto('file://' + here('social-preview.html'));
await page.screenshot({ path: here('social-preview.png') });
await browser.close();
