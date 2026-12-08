import { expect, test } from '@playwright/test';

test('State Machine inspects transitions and approves the current waiting state', async ({ page }) => {
  await page.goto('/agents/agent-state-machine');
  const loop = page.getByRole('button', { name: /timeout, retry: Calling tool to Calling tool, 1 time/ });
  await loop.press('Enter');
  await expect(page.getByRole('group', { name: 'Transition details' })).toContainText('timeout, retry');
  await page.keyboard.press('Escape');
  await expect(loop).toBeFocused();
  await expect(loop).toHaveAttribute('aria-expanded', 'false');
  const waiting = page.getByRole('button', { name: /^Waiting for you.*current state/ });
  await waiting.press('Space');
  const approve = page.getByRole('button', { name: 'Approve', exact: true });
  await expect(approve).toBeFocused();
  await approve.press('Enter');
  await expect(page.getByRole('status')).toHaveText('Running · Calling tool');
  await expect(page.getByRole('group', { name: 'State details' })).toHaveCount(0);
});

test('State Machine only accepts a rejection while waiting', async ({ page }) => {
  await page.goto('/agents/agent-state-machine');
  await page.getByRole('button', { name: /^Waiting for you.*current state/ }).click();
  await page.getByRole('button', { name: 'Reject', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Running · Planning');
  await page.getByRole('button', { name: /^Waiting for you,/ }).click();
  await expect(page.getByRole('group', { name: 'State details' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reject', exact: true })).toHaveCount(0);
});

test('State Machine retains access to the graph on a narrow dark display', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 750 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/agents/agent-state-machine');
  await page.getByRole('checkbox', { name: 'Dark' }).check();
  const graph = page.getByRole('region', { name: 'State diagram' });
  await expect(graph).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.getByRole('button', { name: /^Done, not reached yet/ }).click();
  await expect(page.getByRole('group', { name: 'State details' })).toContainText('Done');
});

test('State Machine keeps both directions of an approval edge clickable', async ({ page }) => {
  await page.goto('/agents/agent-state-machine');
  for (const label of ['needs approval: Planning to Waiting for you', 'rejected: Waiting for you to Planning']) {
    await page.getByRole('button', { name: new RegExp(`^${label}`) }).click({ timeout: 1500 });
    await expect(page.getByRole('group', { name: 'Transition details' })).toContainText(label.split(':')[0]);
  }
});
