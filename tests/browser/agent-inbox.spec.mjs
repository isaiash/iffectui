import { test, expect } from '@playwright/test';

const card = (page, title) => page.getByRole('button', { name: new RegExp(title) });
const lane = (page, name) => page.getByRole('region', { name, exact: true });

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/agents/agent-inbox');
});

test('opens one timeline at a time and Escape returns focus to its card', async ({ page }) => {
  const migrate = card(page, 'Migrate users table');
  const review = card(page, 'Review PR #482');
  await expect(migrate).toHaveAttribute('aria-expanded', 'true');
  await expect(review).toHaveAttribute('aria-expanded', 'false');
  await review.focus();
  await page.keyboard.press('Space');
  await expect(review).toHaveAttribute('aria-expanded', 'true');
  await expect(migrate).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByText('Writing review comments')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Approve', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Open', exact: true }).focus();
  await page.keyboard.press('Escape');
  await expect(review).toHaveAttribute('aria-expanded', 'false');
  await expect(review).toBeFocused();
});

test('approval, rejection, retry and open act on the selected fixture', async ({ page }) => {
  const migrate = card(page, 'Migrate users table');
  await page.getByRole('button', { name: 'Reject', exact: true }).click();
  await expect(migrate).toBeVisible();
  await expect(lane(page, 'Needs you').getByText('Failed', { exact: true })).toHaveCount(2);
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  const retried = card(lane(page, 'Running'), 'Migrate users table');
  await expect(retried).toBeVisible();
  await expect(retried).toBeFocused();
  await expect(page.getByText('Retrying with a slower pace')).toBeVisible();
  await page.getByRole('button', { name: 'Open', exact: true }).click();
  await expect(page.getByRole('status', { name: 'Demo action' })).toContainText('Migrate users table');
  await page.reload();
  await page.getByRole('button', { name: 'Approve', exact: true }).click();
  await expect(card(lane(page, 'Running'), 'Migrate users table')).toBeVisible();
  await expect(page.getByText('1 needs you, 3 running', { exact: true })).toBeAttached();
});

test('switches views and variants without resetting the open card', async ({ page }) => {
  const review = card(page, 'Review PR #482');
  await review.click();
  await expect(review).toHaveAttribute('aria-expanded', 'true');
  await page.getByRole('radio', { name: 'List', exact: true }).click();
  await expect(review).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('radio', { name: 'List', exact: true })).toBeChecked();
  const needs = await lane(page, 'Needs you').boundingBox();
  const running = await lane(page, 'Running').boundingBox();
  expect(running.y).toBeGreaterThan(needs.y);
  await page.getByRole('radio', { name: 'Classic', exact: true }).click();
  await page.getByRole('radio', { name: 'Dark', exact: true }).click();
  await expect(review).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('radio', { name: 'Classic', exact: true })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'Dark', exact: true })).toBeChecked();
});

test('fits a 300px viewport and automatically shows the list', async ({ page }) => {
  await page.setViewportSize({ width: 300, height: 800 });
  await expect(page.getByRole('radio', { name: 'Board', exact: true })).toBeHidden();
  const needs = await lane(page, 'Needs you').boundingBox();
  const running = await lane(page, 'Running').boundingBox();
  expect(running.y).toBeGreaterThan(needs.y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(300);
  await card(page, 'Clean up CRM contacts').click();
  await expect(page.getByRole('button', { name: 'Retry', exact: true })).toBeVisible();
});

test('ticks live clocks without changing the completed duration', async ({ page }) => {
  await page.clock.install();
  await page.reload();
  const review = card(page, 'Review PR #482');
  const done = card(page, 'Weekly metrics digest');
  await expect(review).toContainText('3m 40s');
  await expect(done).toContainText('4m 12s');
  await page.clock.runFor(2000);
  await expect(review).toContainText('3m 42s');
  await expect(done).toContainText('4m 12s');
});

for (const [variant, top, offset, gap, radius, dark, boardHeight, listHeight, mobileHeight] of [
  ['Clean', 44, 0, 8, '10px', 'rgb(30, 30, 32)', 615, 867, 950],
  ['Classic', 56, 4, 4, '16px', 'rgb(28, 28, 31)', 628, 904, 985],
]) {
  test(`${variant} matches the measured desktop lane geometry and tile palette`, async ({ page }) => {
    await page.getByRole('radio', { name: variant, exact: true }).check();
    const root = page.locator('.agent-inbox');
    const inbox = await root.boundingBox();
    const needs = await lane(page, 'Needs you').boundingBox();
    const running = await lane(page, 'Running').boundingBox();
    expect(inbox.width).toBe(718);
    expect([needs.x - inbox.x, needs.y - inbox.y, needs.width]).toEqual([offset, top, 234]);
    expect(running.x - needs.x - needs.width).toBe(gap);
    const tile = card(page, 'Migrate users table').locator('..');
    await expect(tile).toHaveCSS('border-radius', radius);
    await expect(tile).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    await page.getByRole('radio', { name: 'Dark', exact: true }).check();
    await expect(tile).toHaveCSS('background-color', dark);
    // Font fallback can differ across platforms; the fixture's measured height is a secondary check.
    if (process.platform === 'darwin') {
      expect(Math.round(inbox.height)).toBe(boardHeight);
      await page.getByRole('radio', { name: 'List', exact: true }).click();
      expect(Math.round((await root.boundingBox()).height)).toBe(listHeight);
      await page.getByRole('radio', { name: 'Board', exact: true }).click();
      await page.setViewportSize({ width: 390, height: 1100 });
      await expect(page.getByRole('radio', { name: 'Board', exact: true })).toBeHidden();
      const stacked = await root.boundingBox();
      expect([stacked.width, Math.round(stacked.height)]).toEqual([326, mobileHeight]);
    }
  });
}
