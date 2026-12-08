import { test, expect } from '@playwright/test';

for (const width of [390, 1280]) for (const classic of [false, true]) for (const dark of [false, true]) {
  const key = `${classic ? 'classic' : 'clean'}-${dark ? 'dark' : 'light'}-${width}`;
  test(key, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const faults = [];
    page.on('pageerror', (error) => faults.push(error.message));
    await page.goto('/lab');
    if (classic) await page.getByLabel('Classic').check();
    if (dark) await page.getByLabel('Dark').check();
    const row = page.getByRole('button', { name: /lookup_inventory/ });
    await row.click();
    await expect(row).toHaveAttribute('aria-expanded', 'true');
    await page.evaluate(() => document.fonts.ready);
    const screenshot = { animations: 'disabled', scale: 'css', maxDiffPixels: 0 };
    for (const preview of ['tool', 'decision', 'thinking']) {
      await expect(page.getByTestId(`${preview}-preview`)).toHaveScreenshot(`${key}-${preview}.png`, screenshot);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    expect(faults).toEqual([]);
  });
}
