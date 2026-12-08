import { expect, test } from '@playwright/test';

test('Activity filters the day groups without changing the open step', async ({ page }) => {
  await page.goto('/agents/agent-activity');
  const list = page.getByRole('region', { name: 'Activity feed' });
  const step = page.getByRole('complementary', { name: 'Step details' });
  await expect(list.getByRole('heading', { name: 'Today 6' })).toBeVisible();
  await expect(list.getByRole('heading', { name: 'Yesterday 3' })).toBeVisible();
  await page.getByRole('tab', { name: 'On its own 4' }).click();
  await expect(list.getByRole('heading', { name: 'Today 4' })).toBeVisible();
  await expect(list.getByRole('heading', { name: /Yesterday/ })).toHaveCount(0);
  await expect(step.getByRole('heading', { name: 'Sent the weekly update to Priya Shah' })).toBeVisible();
});

test('Activity search supports shortcuts and opens a final step by keyboard', async ({ page }) => {
  await page.goto('/agents/agent-activity');
  const search = page.getByRole('searchbox', { name: 'Search activity' });
  await expect(search).toBeVisible();
  await page.keyboard.press('/');
  await expect(search).toBeFocused();
  await search.fill('not in the fixture');
  await expect(page.getByText('No matching activity')).toBeVisible();
  await search.fill('Hannah Kim');
  await search.press('ArrowDown');
  const row = page.getByRole('button', { name: /Refunded 38 € to Hannah Kim/ });
  await expect(row).toBeFocused();
  await row.press('Enter');
  const step = page.getByRole('complementary', { name: 'Step details' });
  await expect(step.getByRole('heading', { name: 'Refunded 38 € to Hannah Kim' })).toBeVisible();
  await expect(step.getByText(/can’t be reversed/)).toBeVisible();
  await expect(step.getByRole('button', { name: /^Undo/ })).toHaveCount(0);
  await search.press('Escape');
  await expect(search).toHaveValue('');
});

test('Activity undoes a fixture action and updates the Undone view', async ({ page }) => {
  await page.goto('/agents/agent-activity');
  const list = page.getByRole('region', { name: 'Activity feed' });
  await list.getByRole('button', { name: 'Undo: Sent the weekly update to Priya Shah' }).click();
  await expect(page.getByRole('status')).toHaveText('Undone: Sent the weekly update to Priya Shah');
  await page.getByRole('tab', { name: 'Undone 2' }).click();
  await expect(list.getByRole('button', { name: /Sent the weekly update.*Undone/ })).toBeVisible();
  await expect(list.getByRole('button', { name: /Sent an invoice reminder.*Undone/ })).toBeVisible();
});

test('Activity opens a step sheet in dark mobile and can jump to the associated task', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto('/agents/agent-activity');
  const panel = page.getByRole('complementary', { name: 'Step details' });
  await expect(panel).toHaveCount(0);
  await page.getByRole('button', { name: /weekly update to Priya Shah.*Gmail/ }).click();
  await expect(panel).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await panel.getByRole('link', { name: 'Open task: Weekly update' }).click();
  await expect(page.getByRole('heading', { name: 'Weekly update' })).toBeVisible();
});
