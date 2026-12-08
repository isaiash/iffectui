import { expect, test } from '@playwright/test';

const illustrations = 'agent-team cover-flow empty-calendar enrichment-orbit frost-cloud ghosted-chat glow-cloud integration-beam integration-grid layer-stack lead-sourcing logo-cluster model-orbit model-wheel region-dach side-folder tab-overload team-invite'.split(' ');
const blocks = ['logo-marquee', 'testimonial-wall'];

for (const [section, slugs] of [['illustrations', illustrations], ['blocks', blocks]]) {
  for (const slug of slugs) {
    test(`${slug} has a Cuelark scene in both catalogue styles`, async ({ page }) => {
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      for (const [theme, variant, width] of [['light', 'clean', 1280], ['dark', 'classic', 390]]) {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(`/${section}/${slug}?theme=${theme}&variant=${variant}`);
        const scene = page.locator(`[data-cuelark-preview="${slug}"]`).first();
        await expect(scene).toBeVisible();
        await expect(scene.locator('[data-slot]').first()).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      }
      expect(errors).toEqual([]);
    });
  }
}

test('cover flow works with buttons and arrow keys', async ({ page }) => {
  await page.goto('/illustrations/cover-flow/full');
  const carousel = page.getByRole('region', { name: 'Landscape studies' });
  await expect(carousel.getByRole('status')).toContainText('Dune Signal');
  await carousel.getByRole('button', { name: 'Next' }).click();
  await expect(carousel.getByRole('status')).toContainText('Blue Hour');
  await carousel.press('ArrowLeft');
  await expect(carousel.getByRole('status')).toContainText('Dune Signal');
});

test('layers, regions and integration connections can be changed', async ({ page }) => {
  await page.goto('/illustrations/layer-stack/full');
  const first = page.getByRole('tab', { name: /Triggered by events/ });
  await first.press('ArrowDown');
  await expect(page.getByRole('tab', { name: /Grounded in your data/ })).toHaveAttribute('aria-selected', 'true');
  await page.goto('/illustrations/region-dach/full');
  await page.getByLabel('Select a region').selectOption('us');
  await expect(page.getByRole('img', { name: 'Map of the United States' })).toBeVisible();
  await page.goto('/illustrations/integration-beam/full');
  await page.getByRole('button', { name: 'Slack, connected' }).click();
  await expect(page.getByRole('button', { name: 'Slack, paused' })).toBeVisible();
});

for (const [slug, label] of [['logo-marquee', 'marquee'], ['testimonial-wall', 'wall']]) {
  test(`${slug} pauses and leaves a readable reduced-motion layout`, async ({ page }) => {
    const tracks = page.locator('[data-slot="marquee-track"]');
    await page.goto(`/blocks/${slug}/full`);
    await expect.poll(() => tracks.first().evaluate(el => el.style.transform)).toMatch(/translate/);
    await page.getByRole('button', { name: `Pause ${label}` }).click();
    await expect(page.getByRole('button', { name: `Resume ${label}` })).toBeVisible();
    const offset = await tracks.first().evaluate(el => el.style.transform);
    await expect.poll(() => tracks.first().evaluate(el => el.style.transform)).toBe(offset);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    await expect(page.getByRole('button', { name: `Pause ${label}` })).toBeHidden();
    await expect(tracks.first().locator('[aria-hidden="true"]').first()).toHaveCount(0);
  });
}
