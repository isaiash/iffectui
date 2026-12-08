import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  page.on('pageerror', error => { throw error; });
});

async function preview(page, slug, suffix = '') {
  await page.goto(`/components/${slug}${suffix}`);
  const demo = page.locator(`[data-cuelark-preview="${slug}"]`);
  await expect(demo).toBeVisible();
  await expect(page.locator(`iframe[src*="/agents/${slug}"]`)).toHaveCount(0);
  return demo;
}

test('Inbox routes tasks between lanes and restores keyboard focus', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const demo = await preview(page, 'agent-inbox');
  const running = demo.getByRole('region', { name: 'Running', exact: true });
  const task = running.getByRole('button', { name: /Migrate users table/ });
  await demo.getByRole('button', { name: 'Reject', exact: true }).press('Enter');
  await demo.getByRole('button', { name: 'Retry', exact: true }).press('Enter');
  await expect(task).toBeFocused();
  await expect(demo.getByText('Retrying with a slower pace')).toBeVisible();
  await demo.getByRole('radio', { name: 'List', exact: true }).click();
  await expect(task).toHaveAttribute('aria-expanded', 'true');
  await demo.getByRole('button', { name: 'Open', exact: true }).press('Escape');
  await expect(task).toBeFocused();
  await expect(task).toHaveAttribute('aria-expanded', 'false');
  await page.getByRole('button', { name: 'Reset preview' }).click();
  await expect(demo.getByRole('button', { name: 'Approve', exact: true })).toBeVisible();
});

test('Tree preserves branch spend and resolves an approval', async ({ page }) => {
  const demo = await preview(page, 'agent-tree');
  const branch = demo.getByRole('treeitem', { name: 'Researcher, Running' });
  await branch.getByRole('button', { name: /Hide 2 sub-agents/ }).press('Space');
  await expect(branch).toHaveAttribute('aria-expanded', 'false');
  await expect(branch).toContainText('$0.24');
  await branch.getByRole('button', { name: /Show 2 sub-agents/ }).press('Enter');
  const request = demo.getByRole('button', { name: 'Needs you' });
  await request.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Analyst: Needs you' });
  await expect(dialog.getByRole('button', { name: 'Approve' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(request).toBeFocused();
  await request.press('Enter');
  await dialog.getByRole('button', { name: 'Approve' }).click();
  await expect(demo.getByRole('treeitem', { name: 'Analyst, Running' })).toBeVisible();
});

test('Handoff restores missing context and forwards only to an eligible agent', async ({ page }) => {
  const demo = await preview(page, 'agent-handoff', '/full?theme=dark');
  const column = demo.getByRole('list', { name: 'Researcher to Writer' });
  await column.getByRole('button', { name: /Support macro for refunds/ }).press('Enter');
  await column.getByRole('button', { name: '2 edge cases, lost' }).press('Space');
  await expect(column.getByText('The edge cases still needed verification.')).toBeVisible();
  await column.getByRole('button', { name: 'Add back' }).click();
  await expect(column.getByText('2 edge cases', { exact: true })).toBeVisible();
  await column.getByRole('button', { name: 'Pick up Support macro for refunds' }).press('Enter');
  await expect(demo.getByRole('button', { name: 'Assign Support macro for refunds to Researcher' })).toHaveCount(0);
  await expect(demo.getByRole('button', { name: 'Assign Support macro for refunds to Writer' })).toBeFocused();
  await demo.getByRole('button', { name: 'Assign Support macro for refunds to Reviewer' }).press('Enter');
  await expect(demo.getByRole('region', { name: 'Reviewer' }).getByRole('button', { name: /Support macro for refunds/ })).toBeVisible();
});

test('Handoff accepts a drag onto the next agent', async ({ page }) => {
  const demo = await preview(page, 'agent-handoff', '/full');
  const column = demo.getByRole('list', { name: 'Researcher to Writer' });
  const agent = demo.getByRole('region', { name: 'Writer', exact: true });
  const source = column.getByRole('button', { name: /Onboarding email/ });
  const target = await agent.boundingBox();
  await source.hover();
  await page.mouse.down();
  await page.mouse.move(target.x + 12, target.y + 12, { steps: 8 });
  await expect(agent.getByRole('button', { name: 'Assign Onboarding email to Writer' })).toBeVisible();
  // Move again after the drag starts so Chromium dispatches dragover before drop.
  await page.mouse.move(target.x + 14, target.y + 14);
  await page.mouse.up();
  await expect(agent.getByRole('button', { name: /Onboarding email/ })).toBeVisible();
});

test('Inbox uses stacked lanes in the mobile viewport preview', async ({ page }) => {
  const demo = await preview(page, 'agent-inbox', '?variant=classic&theme=dark');
  await page.getByLabel('Viewport').selectOption('phone');
  await expect(demo.getByRole('radio', { name: 'Board' })).toBeHidden();
  const first = await demo.getByRole('region', { name: 'Needs you', exact: true }).boundingBox();
  const second = await demo.getByRole('region', { name: 'Running', exact: true }).boundingBox();
  expect(second.y).toBeGreaterThan(first.y + first.height);
  await expect(demo.getByRole('button', { name: 'Approve', exact: true })).toBeVisible();
});

test('Trace folds via the keyboard and restores focus from span details on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 820 });
  const demo = await preview(page, 'trace-waterfall', '/full?theme=dark');
  const tree = demo.getByRole('tree', { name: 'Trace spans' });
  const root = tree.getByRole('treeitem', { name: /^Orchestrator/ });
  await root.press('ArrowLeft');
  await expect(tree.getByRole('treeitem')).toHaveCount(1);
  await root.press('ArrowRight');
  await root.press('End');
  const last = tree.getByRole('treeitem', { name: /^Write pricing page/ });
  await expect(last).toBeFocused();
  await page.keyboard.press('Enter');
  const detail = demo.getByRole('dialog', { name: 'Write pricing page' });
  await expect(detail.getByText('Tokens in')).toBeVisible();
  await expect(detail.getByRole('button', { name: 'Close details' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(last).toBeFocused();
  await expect(tree.getByRole('treeitem', { name: /^Read G2 reviews/ }).getByText('Slowest')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
