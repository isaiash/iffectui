import { expect, test } from '@playwright/test';

async function open(page, name) {
  const slug = `agent-${name}`;
  await page.goto(`/components/${slug}`);
  const stage = page.getByRole('region', { name: 'Component playground' });
  const demo = stage.locator(`[data-cuelark-preview="${slug}"]`);
  await expect(demo).toBeVisible({ timeout: 5000 });
  await expect(stage.locator('iframe')).toHaveCount(0);
  return demo;
}

test('Steering moves the same queued note to the next step with a 620ms glide', async ({ page }) => {
  const demo = await open(page, 'steering');
  const field = demo.getByRole('textbox', { name: 'Steer the agent' });
  await expect(field).toHaveAttribute('data-slot', 'textarea');
  await field.fill('Keep the old view');
  await field.press('Enter');
  await expect(demo.getByRole('list', { name: 'Queued notes' })).toContainText('Keep the old view');
  await demo.getByRole('button', { name: 'Next step' }).click();
  const note = demo.getByRole('list', { name: 'Plan' }).getByText('Keep the old view');
  await expect(note).toBeVisible();
  expect(await note.evaluate(el => el.parentElement.getAnimations().map(a => a.effect.getTiming().duration))).toContain(620);
  await expect(demo.getByRole('list', { name: 'Queued notes' })).toHaveCount(0);
});

test('Steering keeps pause, multiline, instant interrupt and completion controls in reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const demo = await open(page, 'steering');
  const field = demo.getByRole('textbox', { name: 'Steer the agent' });
  const next = demo.getByRole('button', { name: 'Next step' });
  await demo.getByRole('button', { name: 'Pause the run' }).click();
  await expect(next).toBeDisabled();
  await demo.getByRole('button', { name: 'Resume the run' }).click();
  await field.fill('Check backups');
  await field.press('Shift+Enter');
  await expect(field).toHaveValue('Check backups\n');
  await field.press('Enter');
  await demo.getByRole('button', { name: 'Now', exact: true }).click();
  const note = demo.getByRole('list', { name: 'Plan' }).getByText('Check backups');
  await expect(note).toBeVisible();
  expect(await note.evaluate(el => el.parentElement.getAnimations())).toHaveLength(0);
  await field.fill('Try staging first');
  await field.press('Control+Enter');
  await expect(demo.getByText('Interrupted', { exact: true })).toHaveCount(2);
  for (let i = 0; i < 3; i++) await next.click();
  await demo.getByRole('button', { name: 'Finish run' }).click();
  await expect(field).toHaveCount(0);
});

test('State Machine inspects retries and approves or rejects only the current wait', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const demo = await open(page, 'state-machine');
  const retry = demo.getByRole('button', { name: /timeout, retry: Calling tool to Calling tool/ });
  await retry.press('Enter');
  await expect(demo.getByRole('group', { name: 'Transition details' })).toContainText('timeout, retry');
  await page.keyboard.press('Escape');
  await expect(retry).toBeFocused();
  const waiting = demo.getByRole('button', { name: /Waiting for you.*current state/ });
  await waiting.press('Space');
  const approve = demo.getByRole('button', { name: 'Approve', exact: true });
  await expect(approve).toHaveAttribute('data-slot', 'button');
  await expect(approve).toBeFocused();
  await approve.press('Enter');
  await expect(demo.getByRole('status')).toHaveText('Running · Calling tool');
  await expect(demo.locator('.cl-machine-pulse')).toBeHidden();
  await expect(demo.getByRole('button', { name: /approved: Waiting for you to Calling tool, 1 time/ })).toBeVisible();
  await demo.getByRole('button', { name: 'Reset run' }).click();
  await waiting.press('Enter');
  await demo.getByRole('button', { name: 'Reject', exact: true }).click();
  await expect(demo.getByRole('status')).toHaveText('Running · Planning');
});

test('State diagram keeps full-size controls reachable inside the mobile canvas', async ({ page }) => {
  const demo = await open(page, 'state-machine');
  await page.getByLabel('Viewport').selectOption('phone');
  const node = demo.getByRole('button', { name: /^Done, not reached yet/ });
  const box = await node.boundingBox();
  expect(box.width).toBe(144);
  expect(box.height).toBe(56);
  await node.press('Enter');
  await expect(demo.getByRole('group', { name: 'State details' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(node).toBeFocused();
  expect(await demo.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});

test('Workbench switches inspectors and shows current file and tool activity in a dark mobile preview', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const demo = await open(page, 'workbench');
  await page.getByLabel('Viewport').selectOption('phone');
  await page.getByRole('button', { name: 'Dark theme', exact: true }).click();
  const agent = demo.getByRole('button', { name: 'Assistant – details' });
  await agent.press('Enter');
  const panel = demo.getByRole('group', { name: 'Workbench details' });
  await expect(panel).toHaveAttribute('data-slot', 'card');
  await expect(panel).toContainText('Reading Ryan');
  const gmail = demo.getByRole('button', { name: 'Gmail – details' });
  await gmail.click();
  await expect(agent).toHaveAttribute('aria-expanded', 'false');
  await expect(panel).toContainText('Not called yet');
  await page.keyboard.press('Escape');
  await expect(gmail).toBeFocused();
  await expect(panel).toHaveCount(0);
  const next = demo.getByRole('button', { name: 'Next activity' });
  await next.click();
  await expect(demo.getByRole('button', { name: 'budget-q4.xlsx – details' })).toHaveAttribute('data-reading', 'true');
  await next.click();
  await expect(demo.getByRole('button', { name: 'Google Calendar – details' })).toContainText('Calling');
  await next.click();
  await next.click();
  await expect(demo.getByRole('status')).toHaveText('Done');
  await expect(gmail).toContainText('Used');
  expect(await demo.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});
