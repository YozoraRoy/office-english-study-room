import { test, expect } from '@playwright/test';
for (const w of [360,390,430,768,1366,1920]) {
  test(`home renders without horizontal scroll at ${w}px`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/');
    await expect(page.locator('.brand-name')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}
test('vocab route opens', async ({ page }) => { await page.goto('/#vocab'); await expect(page.locator('#main')).not.toBeEmpty(); });

test('vue shell nav present', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-vue-shell]')).toBeVisible();
  await expect(page.locator('#nav button[data-view="guides"]')).toHaveCount(1);
  await expect(page.locator('#nav button[data-view="dictation"]')).toHaveCount(1);
});
for (const w of [360,390,430,768,1366,1920]) {
  test(`vue guides no horizontal scroll at ${w}px`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/#guides');
    await expect(page.locator('[data-vue-page="guides"]')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}
test('vue roots search and seen persistence', async ({ page }) => {
  await page.goto('/#roots');
  await expect(page.locator('[data-vue-page="roots"]')).toBeVisible();
  const first = page.locator('.root-card').first();
  const root = (await first.locator('.root-word').innerText()).trim().split(' ')[0];
  await first.click();
  await expect(first).toHaveClass(/open/);
  const seen = await page.evaluate(() => JSON.parse(localStorage.getItem('rootsSeen') || '{}'));
  expect(seen[root]).toBe(1);
  await page.fill('#rootSearch', 'zzzz-no-match');
  await expect(page.locator('.root-card')).toHaveCount(0);
});
test('legacy page still renders after vue page', async ({ page }) => {
  await page.goto('/#guides');
  await expect(page.locator('[data-vue-page="guides"]')).toBeVisible();
  await page.goto('/#vocab');
  await expect(page.locator('#main')).not.toBeEmpty();
  await page.goto('/#roots');
  await expect(page.locator('[data-vue-page="roots"]')).toBeVisible();
});
