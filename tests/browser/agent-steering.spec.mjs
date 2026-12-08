import { expect, test } from '@playwright/test';

test('Steering queues, removes and picks up notes, with immediate interrupts', async ({ page }) => {
  await page.goto('/agents/agent-steering');
  const field = page.getByRole('textbox', { name: 'Steer the agent' });
  await field.fill('   ');
  await field.press('Enter');
  await expect(page.getByRole('list', { name: 'Queued notes' })).toHaveCount(0);
  await field.fill('Discard this');
  await field.press('Enter');
  await page.getByRole('button', { name: /Remove.*Discard this/ }).click();
  await field.fill('Check the schema');
  await field.press('Enter');
  await expect(page.getByRole('list', { name: 'Queued notes' })).toContainText('Check the schema');
  await page.getByRole('button', { name: 'Pause the run' }).click();
  await expect(page.getByRole('button', { name: 'Next step' })).toBeDisabled();
  await page.getByRole('button', { name: 'Resume the run' }).click();
  await page.getByRole('button', { name: 'Next step' }).click();
  await expect(page.getByRole('list', { name: 'Plan' })).toContainText('Check the schema');
  await expect(page.getByText('Picked up', { exact: true })).toBeVisible();
  await field.fill('Keep the old view');
  await field.press('Control+Enter');
  await expect(page.getByText('Interrupted', { exact: true })).toBeVisible();
  await expect(field).toBeEmpty();
  await field.fill('Use staging');
  await field.press('Shift+Enter');
  await expect(field).toHaveValue('Use staging\n');
  await field.press('Escape');
  await expect(field).toBeEmpty();
});

test('Steering applies a queued note now and closes its composer when finished', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/agents/agent-steering');
  await page.getByRole('checkbox', { name: 'Dark' }).check();
  await page.getByRole('textbox').fill('Check for a rollback');
  await page.getByRole('button', { name: 'Queue note' }).click();
  await page.getByRole('button', { name: 'Now', exact: true }).click();
  await expect(page.getByRole('list', { name: 'Queued notes' })).toHaveCount(0);
  const active = page.getByRole('listitem').filter({ hasText: 'Plan the split' });
  await expect(active).toContainText('Check for a rollback');
  await expect(active).toContainText('Interrupted');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Next step' }).click();
  await page.getByRole('button', { name: 'Finish run' }).click();
  await expect(page.getByRole('textbox')).toHaveCount(0);
});