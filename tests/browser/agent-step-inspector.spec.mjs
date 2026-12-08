import { expect, test } from '@playwright/test';

test('Step Inspector compares the selected item and changes steps by keyboard', async ({ page }) => {
  await page.goto('/agents/agent-step-inspector');
  await expect(page.getByRole('heading', { name: 'Weekly content posts' })).toBeVisible();
  await expect(page.getByRole('option', { name: /Holiday gift guide/ })).toHaveAttribute('aria-selected', 'true');
  const list = await page.getByRole('listbox').boundingBox();
  const preview = await page.getByRole('article').boundingBox();
  expect(list.width).toBeCloseTo(279, 0);
  expect(preview.width).toBeLessThanOrEqual(680);
  expect(preview.x).toBeGreaterThan(list.x + list.width);
  await page.getByRole('button', { name: 'Compare with #1283' }).click();
  await expect(page.getByText('Before:', { exact: true }).first()).toBeVisible();
  const write = page.getByRole('tab', { name: /Write post/ });
  await write.focus();
  await write.press('ArrowRight');
  await expect(page.getByRole('tab', { name: /Check post/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('listbox', { name: 'Posts checked' })).toBeVisible();
});

test('Step Inspector answers about a row and replays a suggested fix', async ({ page }) => {
  await page.clock.install();
  await page.goto('/agents/agent-step-inspector');
  const question = page.getByRole('textbox', { name: 'Ask the agent about row 4' });
  await question.fill('Why is the caption too long?');
  await question.press('Enter');
  await expect(page.getByText('Why is the caption too long?', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Re-run with the 5 best and a link in bio' }).click();
  await expect(page.getByRole('status')).toHaveText('Running Write post again');
  await expect(page.getByText('Wrote the post', { exact: true })).toHaveCount(0);
  await page.clock.runFor(2300);
  await expect(page.getByRole('status')).toHaveText('Running Write post again');
  await page.clock.runFor(2500);
  await expect(page.getByRole('status')).toHaveText('Write post ran again');
  await expect(page.getByText(/Five gifts for the coffee lover/)).toBeVisible();
  await expect(page.getByText(/Instagram cuts captions/)).toHaveCount(0);
});

test('Step Inspector switches panes on dark mobile and restores list focus', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/agents/agent-step-inspector?theme=dark');
  const list = page.getByRole('listbox');
  await expect(page.locator('.asi-shell')).toHaveCSS('background-color', 'rgb(16, 16, 17)');
  await expect(page.getByRole('heading', { name: 'Holiday gift guide' })).toBeHidden();
  await list.press('Home');
  await expect(page.getByRole('option', { name: /Brewing at home/ })).toHaveAttribute('aria-selected', 'true');
  await list.press('Enter');
  const back = page.getByRole('button', { name: 'Back to items' });
  await expect(back).toBeFocused();
  await expect(list).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Brewing at home: 3 mistakes' })).toBeVisible();
  await page.getByRole('button', { name: 'Re-run', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Write post ran again');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await back.click();
  await expect(list).toBeFocused();
  await page.goto('/agents/agent-step-inspector?state=empty');
  await expect(page.getByText('No items yet')).toBeVisible();
  await page.getByRole('button', { name: 'Run step' }).click();
  await expect(list).toBeVisible();
  await page.goto('/agents/agent-step-inspector?state=loading');
  await expect(page.getByRole('main')).toHaveAttribute('aria-busy', 'true');
});
