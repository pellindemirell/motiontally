import { chromium, expect, test } from '@playwright/test';

// Chromium's built-in fake camera: a moving test pattern with no person in it.
const fakeCamera = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'];

test('runs the camera flow locally and releases the camera on finish', async ({ baseURL }) => {
  const browser = await chromium.launch({ args: fakeCamera });
  const page = await browser.newPage();
  const foreign: string[] = [];
  page.on('request', (r) => {
    if (!r.url().startsWith(baseURL!) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) foreign.push(r.url());
  });

  await page.goto('/');
  await page.getByRole('button', { name: 'Kamerayı başlat' }).click();

  // No person in the fake feed: the counter must wait instead of counting.
  await expect(page.getByTestId('waiting')).toBeVisible({ timeout: 45_000 });
  await expect(page.getByTestId('reps')).toHaveText('0');

  await page.getByRole('button', { name: 'Bitir' }).click();
  await expect(page.getByTestId('summary-reps')).toHaveText('0');
  await expect(page.getByText('Kol algılanmadı')).toBeVisible();
  expect(await page.locator('video').evaluate((v: HTMLVideoElement) => v.srcObject)).toBeNull();

  // Video frames must never leave the browser.
  expect(foreign).toEqual([]);
  await browser.close();
});

test('explains a denied camera permission', async ({ page }) => {
  // Headless Chromium cannot show a real prompt, so simulate the browser's denial.
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('denied', 'NotAllowedError'));
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Kamerayı başlat' }).click();
  await expect(page.getByRole('alert')).toContainText('izni verilmedi', { timeout: 45_000 });
  await expect(page.getByRole('button', { name: 'Tekrar dene' })).toBeVisible();
});
