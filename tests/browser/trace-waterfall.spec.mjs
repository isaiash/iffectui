import { expect, test } from '@playwright/test';

test('folds the trace with arrow keys and restores row focus after inspecting a span', async ({ page }) => {
  await page.goto('/agents/trace-waterfall');
  const tree = page.getByRole('tree', { name: 'Trace spans' });
  const root = tree.getByRole('treeitem', { name: /^Orchestrator/ });
  await root.focus();
  await expect(root).toHaveAttribute('tabindex', '0');
  await page.keyboard.press('ArrowLeft');
  await expect(root).toHaveAttribute('aria-expanded', 'false');
  await expect(tree.getByRole('treeitem')).toHaveCount(1);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('End');
  const last = tree.getByRole('treeitem', { name: /^Write pricing page/ });
  await expect(last).toBeFocused();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Write pricing page' });
  await expect(dialog.getByText('Tokens in')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Close details' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(last).toBeFocused();
});

test('shows live trace metrics, marks the slowest completed call, and fits mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 820 });
  await page.goto('/agents/trace-waterfall');
  await expect(page.getByText('Live', { exact: true })).toBeVisible();
  await expect(page.getByRole('treeitem', { name: /^Read G2 reviews/ }).getByText('Slowest')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
