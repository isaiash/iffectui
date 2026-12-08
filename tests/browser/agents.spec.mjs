import { expect, test } from '@playwright/test';

test('Agents demo lists the sample team and opens a selected agent', async ({ page }) => {
  await page.goto('/agents/agents');
  await expect(page.getByRole('tab', { name: 'All agents 6' })).toBeVisible();
  const builder = page.getByRole('button', { name: /^Builder, Writes/ });
  await expect(builder).toHaveAttribute('aria-current', 'true');
  await page.getByRole('button', { name: /^Reviewer, Reviews/ }).click();
  await expect(page.getByRole('complementary', { name: 'Agent details' }).getByRole('heading', { name: 'Reviewer' })).toBeVisible();
});

test('keyboard filters, changes layout and opens the next agent', async ({ page }) => {
  await page.goto('/agents/agents');
  await page.getByRole('tab', { name: 'All agents 6' }).press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Working 3' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('button', { name: /^Ops,/ })).toHaveCount(0);
  await page.getByRole('radio', { name: 'Grid' }).press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'List' })).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('button', { name: /^Builder,/ }).press('j');
  await expect(page.getByRole('button', { name: /^Reviewer,/ })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: /^Reviewer,/ })).toHaveAttribute('aria-current', 'true');
});

test('pausing and resuming updates status counts through the demo callbacks', async ({ page }) => {
  await page.goto('/agents/agents');
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'Paused 2' })).toBeVisible();
  await page.getByRole('button', { name: 'Resume' }).click();
  await expect(page.getByRole('tab', { name: 'Idle 3' })).toBeVisible();
  await page.getByRole('button', { name: 'Message', exact: true }).click();
  await expect(page.getByText('Message Builder (demo only)')).toBeVisible();
});

test('new agent validates input, restores focus and creates using the keyboard', async ({ page }) => {
  await page.goto('/agents/agents');
  const trigger = page.getByRole('button', { name: 'New agent', exact: true });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'New agent' });
  await expect(dialog.getByRole('button', { name: 'Create agent' })).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await dialog.getByLabel('Name', { exact: true }).fill('Scout');
  await dialog.getByLabel('What does it do?').fill('Finds new leads');
  await dialog.getByRole('button', { name: 'GPT-6', exact: true }).click();
  await dialog.getByLabel('Name', { exact: true }).press('Control+Enter');
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole('button', { name: /^Scout, Finds new leads/ })).toHaveAttribute('aria-current', 'true');
  await expect(page.getByRole('complementary', { name: 'Agent details' })).toContainText('GPT-6');
});

test('mobile, dark, reduced motion, loading and empty are available locally', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/agents/agents');
  const builder = page.getByRole('button', { name: /^Builder,/ });
  const reviewer = page.getByRole('button', { name: /^Reviewer,/ });
  expect((await builder.boundingBox()).x).toBe((await reviewer.boundingBox()).x);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await expect(page.getByRole('complementary', { name: 'Agent details' })).toBeHidden();
  await builder.click();
  await expect(page.getByRole('complementary', { name: 'Agent details' })).toBeVisible();
  await page.getByRole('button', { name: 'Close agent', exact: true }).click();
  await page.getByRole('button', { name: 'Dark', exact: true }).click();
  await expect(builder.locator('.ags-mark svg')).toHaveCSS('animation-name', 'none');
  await expect(page.getByRole('main', { name: 'Agents' })).toHaveCSS('background-color', 'rgb(20, 20, 22)');
  await page.getByRole('button', { name: 'Loading', exact: true }).click();
  await expect(page.getByRole('main', { name: 'Agents' })).toHaveAttribute('aria-busy', 'true');
  await expect(builder).toHaveCount(0);
  await page.getByRole('button', { name: 'Empty', exact: true }).click();
  await expect(page.getByText('No agents yet')).toBeVisible();
});

// Public /screens/agents/full, settled after fonts and responsive layout,
// Chromium 159 on macOS arm64, scale 1, reduced motion. CSS pixel boxes.
for (const { viewport, grid, list } of [
  { viewport: { width: 1280, height: 800 }, grid: [289, 65, 302, 126.6], list: [289, 65, 614, 42] },
  { viewport: { width: 390, height: 844 }, grid: [19, 95, 352, 126.6], list: [19, 95, 352, 42] },
]) {
  test(`card and row geometry track the public demo at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/agents/agents');
    const builder = page.getByRole('button', { name: /^Builder,/ });
    const expectBox = async (target) => {
      const box = await builder.boundingBox();
      expect(box).not.toBeNull();
      for (const [index, value] of [box.x, box.y, box.width, box.height].entries()) {
        expect(Math.abs(value - target[index])).toBeLessThanOrEqual(2);
      }
    };
    await expectBox(grid);
    await page.getByRole('radio', { name: 'List' }).click();
    await expectBox(list);
  });
}
