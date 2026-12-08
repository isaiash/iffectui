import { test, expect } from '@playwright/test';

test.describe.configure({ mode: 'parallel' });

for (let batch = 0; batch < 8; batch++) {
  test(`all local live previews render: group ${batch + 1}`, async ({ page }) => {
    test.setTimeout(100_000);
    await page.goto('/components');
    const cards = page.locator('[data-catalog-entry]');
    await expect(cards).toHaveCount(87);
    const entries = await cards.evaluateAll(nodes => nodes.map(node => node.getAttribute('href')));
    const failures = [];
    for (const path of entries.filter((_, index) => index % 8 === batch)) {
      await test.step(path, async () => {
        const errors = [];
        const onError = error => errors.push(error.message);
        page.on('pageerror', onError);
        try {
          for (const [theme, variant] of [['light', 'clean'], ['dark', 'classic']]) {
            await page.goto(`${path}?theme=${theme}&variant=${variant}`);
            await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
            const preview = page.locator('[data-site-demo]').first();
            const iframe = preview.locator('iframe');
            if (await iframe.count()) {
              const frame = preview.frameLocator('iframe');
              await expect(frame.locator('#root > *').first()).toBeVisible({ timeout: 2100 });
              await expect(frame.locator('html')).toHaveAttribute('data-theme', theme);
            } else {
              await expect(preview.locator('[data-live-variant] > *').first()).toBeVisible({ timeout: 2100 });
            }
          }
          expect(errors).toEqual([]);
        } catch (error) { failures.push(`${path}: ${[...errors, error.message.split('\n').slice(0, 7).join(' ')].join(' · ')}`); }
        finally { page.off('pageerror', onError); }
      });
    }
    expect(failures).toEqual([]);
  });
}
