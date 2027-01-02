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
