import { expect, test } from '@playwright/test';

test('folds a branch without losing its rolled-up spend, then resolves a waiting agent', async ({ page }) => {
  await page.goto('/agents/agent-tree');
  const tree = page.getByRole('tree', { name: 'Agents' });
  const branch = tree.getByRole('treeitem', { name: 'Researcher, Running' });
  await expect(branch).toContainText('$0.24');
  await branch.getByRole('button', { name: 'Hide 2 sub-agents of Researcher' }).press('Space');
  await expect(branch).toHaveAttribute('aria-expanded', 'false');
  await expect(tree.getByRole('treeitem', { name: 'Analyst, Needs you' })).toHaveCount(0);
  await expect(branch).toContainText('$0.24');
  await branch.getByRole('button', { name: 'Show 2 sub-agents of Researcher' }).click();
  await tree.getByRole('button', { name: 'Needs you' }).click();
  const dialog = page.getByRole('dialog', { name: 'Analyst: Needs you' });
  await expect(dialog.getByRole('button', { name: 'Approve' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(tree.getByRole('button', { name: 'Needs you' })).toBeFocused();
  await page.keyboard.press('Enter');
  await dialog.getByRole('button', { name: 'Approve' }).click();
  await expect(tree.getByRole('treeitem', { name: 'Analyst, Running' })).toBeVisible();
});

test('fits its deepest card on mobile and switches theme', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 820 });
  await page.goto('/agents/agent-tree');
  await expect(page.getByRole('treeitem', { name: 'Tester, Running' })).toBeVisible();
  await page.getByRole('checkbox', { name: 'Dark' }).check();
  await expect(page.getByRole('main')).toHaveAttribute('data-theme', 'dark');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
