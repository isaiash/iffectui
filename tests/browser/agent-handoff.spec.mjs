import { expect, test } from '@playwright/test';

test('opens a handoff, shows why an item was lost, and adds it back', async ({ page }) => {
  await page.goto('/agents/agent-handoff');
  const column = page.getByRole('list', { name: 'Researcher to Writer' });
  await column.getByRole('button', { name: /Support macro for refunds/ }).first().press('Enter');
  const lost = column.getByRole('button', { name: '2 edge cases, lost' });
  await lost.press('Space');
  await expect(column.getByText('The edge cases still needed verification.')).toBeVisible();
  await column.getByRole('button', { name: 'Add back' }).click();
  await expect(lost).toHaveCount(0);
  await expect(column.getByText('2 edge cases', { exact: true })).toBeVisible();
});

test('can forward a picked-up task by keyboard but not move it backwards', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 820 });
  await page.goto('/agents/agent-handoff');
  const column = page.getByRole('list', { name: 'Writer to Reviewer' });
  await column.getByRole('button', { name: /API release notes/ }).first().press('Enter');
  await column.getByRole('button', { name: 'Pick up API release notes' }).press('Enter');
  await expect(page.getByRole('button', { name: 'Assign API release notes to Writer' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Assign API release notes to Reviewer' }).press('Enter');
  await expect(page.getByRole('region', { name: 'Reviewer' }).getByRole('button', { name: /API release notes/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
