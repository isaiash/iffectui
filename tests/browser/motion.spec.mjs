import { test, expect } from '@playwright/test';

test('clean tool expansion is a 380ms grid reveal', async ({ page }) => {
  await page.goto('/lab');
  const row = page.getByRole('button', { name: /lookup_inventory/ });
  const body = page.locator('.ui-tclc__body');
  await row.click();
  const frames = await body.evaluate(async (node) => {
    await new Promise((resolve) => requestAnimationFrame(resolve));
    const reveal = node.getAnimations().find((a) => a.transitionProperty === 'grid-template-rows');
    if (!reveal) throw new Error('No grid reveal transition');
    reveal.pause();
    const timing = reveal.effect.getTiming();
    const heights = [0, 190, 380].map((time) => {
      reveal.currentTime = time;
      return node.getBoundingClientRect().height;
    });
    return { duration: timing.duration, heights };
  });
  expect(frames.duration).toBe(380);
  expect(frames.heights[0]).toBeLessThan(frames.heights[1]);
  expect(frames.heights[1]).toBeLessThan(frames.heights[2]);
});

test('reduced motion opens with the upstream 1ms transition', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/lab');
  const row = page.getByRole('button', { name: /lookup_inventory/ });
  await row.click();
  await expect(row).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByText('Arguments', { exact: true })).toBeVisible();
  await expect(page.locator('.ui-tclc__body')).toHaveCSS('transition-duration', '0.001s');
});
