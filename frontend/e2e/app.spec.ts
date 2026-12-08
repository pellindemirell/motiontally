import AxeBuilder from '@axe-core/playwright';
import { chromium, expect, test, type Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';

// A 2 s synthetic test pattern with no person in it.
const noPersonVideo = fileURLToPath(new URL('fixtures/no-person.webm', import.meta.url));

/** Records every request that leaves the app's own origin. */
function trackForeignRequests(page: Page, baseURL: string): string[] {
  const foreign: string[] = [];
  page.on('request', (r) => {
    const url = r.url();
    if (!url.startsWith(baseURL) && !url.startsWith('data:') && !url.startsWith('blob:'))
      foreign.push(url);
  });
  return foreign;
}

async function expectNoA11yViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  expect(violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

test('runs the camera flow locally and releases the camera on finish', async ({ baseURL }) => {
  // Chromium's built-in fake camera: a moving test pattern with no person in it.
  const browser = await chromium.launch({
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
  });
  const page = await browser.newPage({ locale: 'tr-TR' });
  const foreign = trackForeignRequests(page, baseURL!);

  await page.goto(baseURL!);
  await page.getByRole('button', { name: 'Kamerayı başlat' }).click();

  // No person in the fake feed: the counter must wait instead of counting.
  await expect(page.getByTestId('waiting')).toBeVisible({ timeout: 45_000 });
  await expect(page.getByTestId('reps')).toHaveText('0');

  await page.getByRole('button', { name: 'Bitir' }).click();
  await expect(page.getByTestId('summary-reps')).toHaveText('0');
  await expect(page.getByText('Eklem algılanmadı')).toBeVisible();
  expect(await page.locator('video').evaluate((v: HTMLVideoElement) => v.srcObject)).toBeNull();

  // Video frames must never leave the browser.
  expect(foreign).toEqual([]);
  await browser.close();
});

test('processes a chosen video file to the end without a camera', async ({ page, baseURL }) => {
  const foreign = trackForeignRequests(page, baseURL!);
  await page.goto('/');
  await page.getByLabel('Squat').check();
  await page.getByTestId('file-input').setInputFiles(noPersonVideo);

  // The file is processed frame by frame and the session ends on its own.
  await expect(page.getByTestId('summary-reps')).toHaveText('0', { timeout: 45_000 });
  await expect(page.getByRole('heading', { name: /Squat/ })).toBeVisible();
  await expectNoA11yViolations(page);
  expect(foreign).toEqual([]);
});

test('reports an unplayable file', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('file-input').setInputFiles({
    name: 'broken.mp4',
    mimeType: 'video/mp4',
    buffer: Buffer.from('not a video'),
  });
  await expect(page.getByRole('alert')).toContainText('Video açılamadı', { timeout: 45_000 });
});

test('explains a denied camera permission', async ({ page }) => {
  // Headless Chromium cannot show a real prompt, so simulate the browser's denial.
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () =>
      Promise.reject(new DOMException('denied', 'NotAllowedError'));
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Kamerayı başlat' }).click();
  await expect(page.getByRole('alert')).toContainText('izni verilmedi', { timeout: 45_000 });
  await expect(page.getByRole('button', { name: 'Başa dön' })).toBeVisible();
});

test('switches language and has no accessibility violations', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'tr');
  await expectNoA11yViolations(page);

  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('button', { name: 'Start camera' })).toBeVisible();
  await expectNoA11yViolations(page);
});

test('content security policy blocks requests to other origins', async ({ page }) => {
  const violations: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && m.text().includes('Content Security Policy'))
      violations.push(m.text());
  });
  await page.goto('/');
  const result = await page.evaluate(() =>
    fetch('https://example.com/').then(
      () => 'sent',
      () => 'blocked',
    ),
  );
  expect(result).toBe('blocked');
  // Blocked by the policy itself, not just by a network failure.
  expect(violations.some((v) => v.includes('example.com'))).toBe(true);
  // The app itself (model, WASM, styles) must load without tripping the policy.
  await page.getByTestId('file-input').setInputFiles(noPersonVideo);
  await expect(page.getByTestId('summary-reps')).toHaveText('0', { timeout: 45_000 });
  expect(violations.filter((v) => !v.includes('example.com'))).toEqual([]);
});
