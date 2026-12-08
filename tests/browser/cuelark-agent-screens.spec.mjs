import { expect, test } from '@playwright/test';

async function open(page, slug) {
  await page.goto(`/screens/${slug}`);
  const screen = page.locator(`[data-cuelark-preview="${slug}"]`);
  await expect(screen).toBeVisible({ timeout: 3000 });
  await expect(page.getByRole('region', { name: 'Component playground' }).locator('iframe')).toHaveCount(0);
  return screen;
}

test('Agents changes layout and creates an agent in a Cuelark dialog', async ({ page }) => {
  const screen = await open(page, 'agents');
  await screen.getByRole('tab', { name: /Working/ }).click();
  await expect(screen.getByRole('button', { name: /^Support/ })).toHaveCount(0);
  await screen.getByRole('radio', { name: 'List' }).click();
  await screen.getByRole('button', { name: 'New agent' }).click();
  const dialog = page.getByRole('dialog', { name: 'New agent' });
  await expect(dialog).toHaveAttribute('data-slot', 'dialog-content');
  await expect(dialog.getByRole('button', { name: 'Create agent' })).toBeDisabled();
  await dialog.getByLabel('Name', { exact: true }).fill('Scout');
  await dialog.getByRole('button', { name: 'Create agent' }).click();
  await expect(screen.getByRole('heading', { name: 'Scout' })).toBeVisible();
  await expect(screen.getByRole('button', { name: 'New agent' })).toBeFocused();
});

test('Run Detail selects a trace step and copies its output', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const screen = await open(page, 'agent-run-detail');
  await expect(screen.getByRole('heading', { name: 'Migrate users table' })).toBeVisible();
  const first = screen.getByRole('button', { name: /Plan the migration/ });
  await first.press('j');
  const second = screen.getByRole('button', { name: /Read the schema/ });
  await expect(second).toBeFocused();
  await second.press('Enter');
  const details = screen.getByRole('complementary', { name: 'Step details' });
  await expect(details.getByRole('heading', { name: 'Read the schema' })).toBeVisible();
  await details.getByRole('button', { name: 'Copy output' }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain('Read the users table');
  await details.getByRole('button', { name: 'Close step' }).click();
  await expect(second).toBeFocused();
});

test('Step Inspector compares output and replays the suggested fix', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const screen = await open(page, 'agent-step-inspector');
  await screen.getByRole('button', { name: 'Compare with #1283' }).click();
  await expect(screen.getByText('Before:', { exact: true })).toBeVisible();
  await screen.getByRole('button', { name: 'Ask why' }).click();
  await screen.getByRole('button', { name: /Re-run with the 5 best/ }).click();
  await expect(screen.getByText(/Five gifts for the coffee lover/)).toBeVisible();
  await expect(screen.getByText(/Instagram cuts captions/)).toHaveCount(0);
  const write = screen.getByRole('tab', { name: /Write post/ });
  await write.press('ArrowRight');
  await expect(screen.getByRole('tab', { name: /Check post/ })).toBeFocused();
  await screen.getByRole('button', { name: 'Close item' }).click();
  await expect(screen.getByRole('complementary', { name: 'Item details' })).toHaveCount(0);
  await expect(screen.getByRole('button', { name: /Holiday gift guide/ })).toBeFocused();
});

test('Tasks groups work, keeps the selected task, and opens an editable artifact', async ({ page }) => {
  const screen = await open(page, 'agent-tasks');
  await screen.getByRole('tab', { name: 'Done' }).click();
  await expect(screen.getByRole('treeitem', { name: /Usage page/ })).toBeVisible();
  await expect(screen.getByRole('heading', { name: 'Ingest pipeline' })).toBeVisible();
  await screen.getByRole('button', { name: 'ingest-design.md', exact: true }).click();
  await expect(screen.getByRole('tab', { name: 'ingest-design.md' })).toHaveAttribute('aria-selected', 'true');
  await expect(screen.getByRole('textbox', { name: 'Edit ingest-design.md' })).toHaveValue(/Keep a day/);
});

test('Activity undoes a fixture item and links to its task', async ({ page }) => {
  const screen = await open(page, 'agent-activity');
  await screen.getByRole('button', { name: 'Undo: Sent the weekly update to Priya Shah' }).first().click();
  await screen.getByRole('tab', { name: 'Undone 2' }).click();
  await expect(screen.getByRole('button', { name: /weekly update.*Undone/ })).toBeVisible();
  await screen.getByRole('link', { name: 'Open task: Weekly update' }).click();
  await expect(page).toHaveURL(/\/screens\/agent-tasks\?task=2/);
  await expect(page.getByRole('heading', { name: 'Weekly update', exact: true })).toBeVisible();
});

test('mobile preview uses its own width and a dark detail sheet', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const screen = await open(page, 'agent-tasks');
  await page.getByLabel('Viewport').selectOption('phone');
  await page.getByRole('button', { name: 'Dark theme', exact: true }).click();
  const row = screen.getByRole('treeitem', { name: /Ingest pipeline/ });
  await row.click();
  const dialog = page.getByRole('dialog', { name: 'Task details' });
  await expect(dialog).toHaveAttribute('data-slot', 'sheet-content');
  await expect(dialog).toHaveCSS('background-color', 'rgb(8, 9, 10)');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(row).toBeFocused();
});

test('full and catalogue previews mount the Cuelark screens', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error' && message.text().includes('nested <a>')) errors.push(message.text()); });
  const screens = {
    agents: 'Agents', 'agent-run-detail': 'Migrate users table', 'agent-step-inspector': 'Weekly content posts',
    'agent-tasks': 'Tasks', 'agent-activity': 'Activity',
  };
  await page.goto('/screens');
  for (const slug of Object.keys(screens)) {
    const tile = page.locator(`[data-catalog-entry="${slug}"]`);
    await tile.scrollIntoViewIfNeeded();
    await expect(tile.locator(`[data-cuelark-preview="${slug}"] .cl-agent-screen[data-mini]`)).toBeVisible();
    await expect(tile.locator('.site-preview-content')).toHaveAttribute('inert', '');
  }
  await page.setViewportSize({ width: 390, height: 800 });
  for (const [slug, title] of Object.entries(screens)) {
    await page.goto(`/screens/${slug}/full?theme=dark`);
    const preview = page.locator(`[data-cuelark-preview="${slug}"]`);
    await expect(preview.getByRole('heading', { name: title, exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  }
  expect(errors).toEqual([]);
});
