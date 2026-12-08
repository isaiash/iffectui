import { expect, test } from '@playwright/test';

test('Tasks groups active and completed work and keeps the open task when switching views', async ({ page }) => {
  await page.goto('/agents/agent-tasks');
  const tree = page.getByRole('tree', { name: 'Tasks by project' });
  await expect(tree.getByRole('treeitem', { name: /Ingest pipeline/ })).toBeVisible();
  await page.getByRole('tab', { name: 'Done' }).click();
  await expect(tree.getByRole('treeitem', { name: /Usage page/ })).toBeVisible();
  await expect(tree.getByRole('treeitem', { name: /Ingest pipeline/ })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Ingest pipeline' })).toBeVisible();
  await tree.getByRole('treeitem', { name: /Usage page/ }).click();
  await expect(page.getByRole('heading', { name: 'Usage page' })).toBeVisible();
});

test('Tasks creates a planning row in the chosen project and supports keyboard tree navigation', async ({ page }) => {
  await page.goto('/agents/agent-tasks');
  await expect(page.getByRole('button', { name: 'New task' })).toBeVisible();
  await page.keyboard.press('n');
  const input = page.getByRole('textbox', { name: 'New task title' });
  await expect(input).toBeFocused();
  await expect(page.getByRole('button', { name: 'Create' })).toBeDisabled();
  await input.fill('Check release metrics');
  await page.getByLabel('Project for new task').selectOption('Platform');
  await input.press('Enter');
  await expect(page.getByRole('status')).toHaveText('Task created in Platform');
  await expect(input).toHaveValue('');
  await input.press('Escape');
  const group = page.getByRole('treeitem', { name: /^Platform/ });
  const row = page.getByRole('treeitem', { name: /Check release metrics.*Planning/ });
  await expect(row).toBeVisible();
  await group.focus();
  await group.press('ArrowLeft');
  await expect(row).toHaveCount(0);
  await group.press('ArrowRight');
  await group.press('ArrowRight');
  await expect(row).toBeFocused();
  await row.press('Enter');
  await expect(page.getByRole('heading', { name: 'Check release metrics' })).toBeVisible();
});

test('Tasks opens artifact tabs and uses a mobile detail sheet', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto('/agents/agent-tasks');
  await page.getByRole('treeitem', { name: /Ingest pipeline/ }).click();
  const panel = page.getByRole('complementary', { name: 'Task details' });
  await expect(panel).toBeVisible();
  await panel.getByRole('button', { name: 'ingest-design.md' }).click();
  await expect(panel.getByRole('tab', { name: 'ingest-design.md' })).toHaveAttribute('aria-selected', 'true');
  await panel.getByRole('button', { name: 'Close ingest-design.md' }).click();
  await expect(panel.getByRole('heading', { name: 'Ingest pipeline' })).toBeVisible();
  await panel.getByRole('button', { name: 'Close task' }).click();
  await expect(panel).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
