import { expect, test } from '@playwright/test';

const playground = (page) => page.getByRole('region', { name: 'Component playground' });
const slot = (root, name) => root.locator(`[data-slot="${name}"]`);
const motion = new Set(['grid-background', 'number-ticker', 'shimmer-loader', 'text-reveal']);

const migrated = {
  pagination: 'pagination', popover: 'popover-trigger', 'profile-menu': 'dropdown-menu-trigger',
  'progress-tracker': 'stepper', rating: 'rating', 'reaction-bar': 'toggle', resizable: 'slider',
  'scroll-area': 'scroll-area', 'segmented-control': 'tabs-list', select: 'select-trigger',
  separator: 'separator', skeleton: 'skeleton', 'smart-recommendation': 'radio-group',
  spinner: 'spinner', switch: 'switch', 'tag-input': 'tag-input', 'text-area': 'textarea',
  'text-field': 'input', 'thinking-loader': 'reasoning', 'time-picker': 'select-trigger',
  'tips-panel': 'card', 'toggle-group': 'toggle-group', tooltip: 'tooltip-trigger',
  'tree-view': 'file-tree', 'grid-background': 'dot-field', 'number-ticker': 'number-ticker',
  'shimmer-loader': 'text-shimmer', 'text-reveal': 'text-reveal',
};

for (const [slug, primitive] of Object.entries(migrated)) {
  test(`${slug} renders its Cuelark primitive`, async ({ page }) => {
    await page.goto(`/${motion.has(slug) ? 'motion' : 'components'}/${slug}`);
    const preview = playground(page).locator(`[data-cuelark-preview="${slug}"]`);
    await expect(slot(preview, primitive).first()).toBeVisible();
  });
}

test('pagination advances the files and resets after changing page size', async ({ page }) => {
  await page.goto('/components/pagination');
  const stage = playground(page);
  await stage.getByRole('button', { name: /next page/i }).click();
  await expect(stage.getByText('Project file 0021')).toBeVisible();
  await stage.getByLabel('Files per page').selectOption('50');
  await expect(stage.getByText('Project file 0001')).toBeVisible();
});

test('popover toggles compact spacing and Escape restores trigger focus', async ({ page }) => {
  await page.goto('/components/popover');
  const stage = playground(page);
  const trigger = stage.getByRole('button', { name: 'Display settings' });
  await trigger.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Display settings' });
  await expect(slot(dialog, 'checkbox')).toBeVisible();
  await dialog.getByRole('checkbox', { name: 'Compact rows' }).click();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(stage.getByText('Row spacing: Compact')).toBeVisible();
});

test('resizing changes the panel width by keyboard and pointer', async ({ page }) => {
  await page.goto('/components/resizable');
  const stage = playground(page);
  const handle = stage.getByRole('slider', { name: 'Resize workspace panels' });
  await handle.press('ArrowRight');
  await expect(handle).toHaveAttribute('aria-valuenow', '40');
  const left = stage.getByLabel('Files panel');
  const before = (await left.boundingBox()).width;
  const box = await handle.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 48, box.y + box.height / 2);
  await page.mouse.up();
  await expect.poll(async () => (await left.boundingBox()).width).toBeGreaterThan(before);
});

test('tabs use arrow keys to change the active period', async ({ page }) => {
  await page.goto('/components/segmented-control');
  const stage = playground(page);
  await stage.getByRole('tab', { name: 'Day' }).press('ArrowRight');
  await expect(stage.getByRole('tab', { name: 'Week' })).toHaveAttribute('aria-selected', 'true');
  await expect(stage.getByRole('tabpanel', { name: 'Week' })).toHaveText('168 visits this week');
});

test('tag entry deduplicates labels and allows removing a tag', async ({ page }) => {
  await page.goto('/components/tag-input');
  const stage = playground(page);
  const field = stage.getByRole('textbox', { name: 'Issue labels' });
  await field.fill('QA');
  await field.press('Enter');
  await field.fill('qa');
  await field.press('Enter');
  const remove = stage.getByRole('button', { name: 'Remove QA', exact: true });
  await expect(remove).toHaveCount(1);
  await remove.click();
  await expect(remove).toHaveCount(0);
});

test('textarea expands and saves the edited draft from the keyboard', async ({ page }) => {
  await page.goto('/components/text-area');
  const stage = playground(page);
  const field = stage.getByRole('textbox', { name: 'Release note' });
  await stage.getByRole('button', { name: 'Expand' }).click();
  await expect(field).toHaveAttribute('rows', '6');
  await field.fill('A new draft.');
  await field.press('Control+Enter');
  await expect(stage.getByRole('status')).toHaveText('Saved: A new draft.');
});

test('reduced-motion ticker still updates its formatted value', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/motion/number-ticker');
  const stage = playground(page);
  const ticker = slot(stage, 'number-ticker');
  await expect(ticker).toContainText('$8,920');
  await stage.getByRole('button', { name: 'Apply credit' }).click();
  await expect(ticker).toContainText('$10,450');
});

test('time picker accepts typed times, validates bounds and supports preset selection', async ({ page }) => {
  await page.goto('/components/time-picker');
  const stage = playground(page);
  const time = stage.getByLabel('Office hours start');
  await time.fill('08:30');
  await time.press('Enter');
  await expect(stage.getByRole('alert')).toHaveText('Enter a time from 09:00 to 17:00.');
  await time.fill('10:15');
  await time.press('Enter');
  await expect(stage.getByRole('status')).toHaveText('Scheduled for 10:15');
  await stage.getByRole('combobox', { name: 'Choose a time slot' }).click();
  await page.getByRole('option', { name: '11:00' }).click();
  await expect(time).toHaveValue('11:00');
});

test('profile setup remains operable on dark mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/components/profile-menu?theme=dark');
  const stage = playground(page);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const trigger = stage.getByRole('button', { name: 'Maya Chen' });
  await trigger.click();
  await page.getByRole('menuitem', { name: 'Add a profile photo' }).click();
  await expect(stage.getByRole('status')).toHaveText('Profile setup complete');
  await trigger.click();
  await expect(page.getByRole('progressbar', { name: 'Profile setup' })).toHaveAttribute('aria-valuenow', '3');
});

test('file tree expands a folder and selects its file by keyboard', async ({ page }) => {
  await page.goto('/components/tree-view');
  const stage = playground(page);
  const docs = stage.getByRole('button', { name: 'docs', exact: true });
  await docs.press('ArrowRight');
  await expect(stage.getByRole('button', { name: 'getting-started.md' })).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(stage.getByRole('status')).toHaveText('Selected: getting-started.md');
});
