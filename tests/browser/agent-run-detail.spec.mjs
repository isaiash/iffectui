import { expect, test } from '@playwright/test';

test('Run Detail opens a trace step with the keyboard', async ({ page }) => {
  await page.goto('/agents/agent-run-detail');
  await expect(page.getByRole('heading', { name: 'Migrate users table' })).toBeVisible();
  const first = page.getByRole('button', { name: /Plan the migration/ });
  await first.focus();
  await first.press('j');
  const second = page.getByRole('button', { name: /Read the schema/ });
  await expect(second).toBeFocused();
  await second.press('Enter');
  const details = page.getByRole('complementary', { name: 'Step details' });
  await expect(details.getByRole('heading', { name: 'Read the schema' })).toBeVisible();
  const trace = await page.getByRole('region', { name: 'Run trace' }).boundingBox();
  const panel = await details.boundingBox();
  expect(panel.x).toBeGreaterThan(trace.x + trace.width);
  await expect(page.locator('.ard-metrics')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  const metrics = await page.locator('.ard-metrics > div').evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().top));
  expect(metrics).toHaveLength(4);
  expect(new Set(metrics).size).toBe(1);
});

test('Run Detail replays locally and exposes the failed payload after stopping', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.clock.install();
  await page.goto('/agents/agent-run-detail?state=done');
  await page.getByRole('button', { name: 'Rerun' }).click();
  await expect(page.getByRole('button', { name: /Plan the migration.*running/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Read the schema/ })).toHaveCount(0);
  await page.clock.runFor(3650);
  await expect(page.getByRole('button', { name: /Read the schema.*running/ })).toBeVisible();
  await page.getByRole('button', { name: 'Stop' }).click();
  const failure = page.getByRole('button', { name: /Dry run on staging.*failed/ });
  await failure.click();
  const details = page.getByRole('complementary', { name: 'Step details' });
  await expect(details.getByText('The staging migration timed out while waiting for a lock.')).toBeVisible();
  await details.getByRole('button', { name: 'Copy output' }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('Lock timeout; transaction rolled back.');
  await details.getByRole('button', { name: 'Close step' }).click();
  await expect(details).toHaveCount(0);
  await expect(failure).toBeFocused();
});

test('Run Detail stays within a dark mobile viewport and honors reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/agents/agent-run-detail?theme=dark');
  await expect(page.locator('.ard-shell')).toHaveCSS('background-color', 'rgb(16, 16, 17)');
  const row = page.locator('.ard-row').first();
  const label = await row.locator('.ard-row-label').boundingBox();
  const lane = await row.locator('.ard-lane').boundingBox();
  expect(lane.y).toBeGreaterThan(label.y);
  await expect(row.locator('.ard-bar')).toHaveCSS('animation-name', 'none');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.goto('/agents/agent-run-detail?state=empty');
  await expect(page.getByText('No steps yet')).toBeVisible();
  await page.goto('/agents/agent-run-detail?state=loading');
  await expect(page.getByRole('main')).toHaveAttribute('aria-busy', 'true');
});
