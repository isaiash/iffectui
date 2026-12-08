import { expect, test } from '@playwright/test';

test('Workbench opens one inspector at a time and returns keyboard focus', async ({ page }) => {
  await page.goto('/agents/agent-workbench');
  const agent = page.getByRole('button', { name: 'Assistant – details' });
  await agent.press('Enter');
  const panel = page.getByRole('group', { name: 'Workbench details' });
  await expect(panel).toContainText('Reading Ryan');
  const gmail = page.getByRole('button', { name: 'Gmail – details', exact: true });
  await gmail.click();
  await expect(agent).toHaveAttribute('aria-expanded', 'false');
  await expect(panel).toContainText('Not called yet');
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await expect(gmail).toBeFocused();
  await page.getByRole('button', { name: 'budget-q4.xlsx – details' }).click();
  await expect(panel).toContainText('48 KB');
  await page.getByRole('heading', { name: 'Agent Workbench' }).click();
  await expect(panel).toHaveCount(0);
});

test('Workbench displays live targets, caps history, and stops when done on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/agents/agent-workbench');
  await page.getByRole('checkbox', { name: 'Dark' }).check();
  const next = page.getByRole('button', { name: 'Next activity' });
  await next.click();
  await expect(page.getByRole('button', { name: 'budget-q4.xlsx – details' })).toHaveAttribute('data-reading', 'true');
  await next.click();
  await expect(page.getByRole('button', { name: 'Google Calendar – details' })).toContainText('Calling');
  await next.click();
  const history = page.getByRole('list', { name: 'Recent steps' });
  await expect(history.getByRole('listitem')).toHaveCount(3);
  await expect(history.getByRole('listitem').first()).toContainText('Sending');
  await next.click();
  await expect(page.getByRole('status')).toHaveText('Done');
  await expect(page.getByRole('button', { name: 'Gmail – details' })).toContainText('Used');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
