import { test, expect } from '@playwright/test';

async function open(page, slug, query = '') {
  await page.goto(`/components/${slug}${query}`);
  return page.locator(`[data-cuelark-preview="${slug}"]`).first();
}

test('mixed checkbox selects and clears all notifications', async ({ page }) => {
  const demo = await open(page, 'checkbox');
  const all = demo.getByRole('checkbox', { name: 'Everything' });
  await expect(all).toHaveAttribute('aria-checked', 'mixed');
  await all.press('Space');
  await expect(demo.getByRole('checkbox', { name: 'Approvals' })).toBeChecked();
  await all.press('Space');
  await expect(demo.getByRole('checkbox', { name: 'Mentions' })).not.toBeChecked();
});

test('all 25 migrated control routes mount their Cuelark previews', async ({ page }) => {
  test.setTimeout(60_000);
  const slugs = 'avatar badge breadcrumb card change-summary checkbox code-block color-picker comment-thread context-menu date-picker decision-inbox dialog dropdown-menu email-draft empty-state filter-menu form-field hover-card icon-button kbd message-actions notification-stack number-input otp-input'.split(' ');
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  for (const slug of slugs) {
    await test.step(slug, async () => {
      const demo = await open(page, slug, '?theme=dark&variant=classic');
      await expect(demo.locator(':scope > *').first()).toBeVisible();
    });
  }
  expect(errors).toEqual([]);
});

test('dialog cancels edits, restores focus, and commits a save', async ({ page }) => {
  const demo = await open(page, 'dialog');
  const trigger = demo.getByRole('button', { name: 'Edit agent' });
  await trigger.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Edit agent' });
  const name = dialog.getByRole('textbox', { name: 'Name', exact: true });
  await expect(name).toBeFocused();
  await name.fill('Temporary edit');
  await name.press('Escape');
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(name).toHaveValue('Release notes writer');
  await name.fill('Weekly editor');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(demo.getByRole('status')).toHaveText('Saved Weekly editor.');
});

test('file context menu works with keyboard and restores focus', async ({ page }) => {
  const demo = await open(page, 'context-menu');
  const file = demo.locator('[data-demo-file="export.ts"]');
  await file.press('Shift+F10');
  await page.getByRole('menuitemcheckbox', { name: 'Pin file' }).click();
  await expect(demo.getByRole('status')).toHaveText('Pinned export.ts.');
  await expect(file).toBeFocused();
  await file.click({ button: 'right' });
  await expect(page.getByRole('menuitemcheckbox', { name: 'Pin file' })).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(file).toBeFocused();
});

test('dropdown keeps its checkbox open and runs submenu actions', async ({ page }) => {
  const demo = await open(page, 'dropdown-menu');
  await demo.getByRole('button', { name: 'Run actions' }).press('ArrowDown');
  const notify = page.getByRole('menuitemcheckbox', { name: 'Notify when done' });
  await notify.click();
  await expect(notify).toBeChecked();
  await page.getByRole('menuitem', { name: 'Move to' }).press('ArrowRight');
  await page.getByRole('menuitem', { name: 'Archive' }).click();
  await expect(demo.getByRole('status')).toHaveText('Moved to Archive.');
});

test('calendar blocks weekends and drops a stop date before the new start', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const demo = await open(page, 'date-picker', '?theme=dark');
  await demo.getByRole('button', { name: /^Stop after:/ }).click();
  const calendar = page.getByRole('dialog', { name: 'Stop after calendar' });
  await expect(calendar.getByRole('button', { name: 'Saturday, December 12, 2026' })).toBeDisabled();
  await calendar.getByRole('button', { name: 'Wednesday, December 9, 2026' }).press('Enter');
  await expect(demo.getByRole('button', { name: /^Stop after:/ })).toContainText('Dec 9, 2026');
  await demo.getByRole('button', { name: /^First run:/ }).click();
  await page.getByRole('button', { name: 'Thursday, December 10, 2026' }).click();
  await expect(demo.getByRole('button', { name: /^Stop after:/ })).toContainText('Keeps running');
});

test('color presets update the shared value and invalid hex leaves it unchanged', async ({ page }) => {
  const demo = await open(page, 'color-picker');
  await demo.getByRole('button', { name: /^Agent color:/ }).click();
  await page.getByRole('dialog', { name: 'Agent color picker' }).getByRole('button', { name: 'Blue' }).click();
  await page.keyboard.press('Escape');
  const hex = demo.getByRole('textbox', { name: 'Hex color' });
  await expect(hex).toHaveValue('#0190FE');
  await hex.fill('#ZZZZZZ');
  await hex.press('Tab');
  await expect(hex).toHaveValue('#0190FE');
});

test('email undo restores the edited draft after simulated send', async ({ page }) => {
  const demo = await open(page, 'email-draft');
  await demo.getByRole('button', { name: /^Recipient:/ }).click();
  await page.getByRole('menuitem', { name: 'Lena Hart' }).click();
  const body = demo.getByRole('textbox', { name: 'Email text' });
  await expect(body).toHaveValue(/^Hi Lena/);
  await body.fill('Edited demo draft.');
  await demo.getByRole('button', { name: 'Remove Renewal-quote.pdf' }).click();
  await demo.getByRole('button', { name: 'Send email' }).click();
  await expect(demo.getByRole('status')).toHaveText('Demo send complete for Lena Hart. No email was sent.');
  await demo.getByRole('button', { name: 'Undo' }).click();
  await expect(body).toHaveValue('Edited demo draft.');
  await expect(demo.getByText('Renewal-quote.pdf')).toHaveCount(0);
});

test('message actions switch generated versions and record local feedback', async ({ page }) => {
  const demo = await open(page, 'message-actions');
  await demo.getByRole('button', { name: 'Regenerate' }).click();
  await expect(demo.getByText('2 / 2')).toBeVisible();
  await demo.getByRole('button', { name: 'Previous version' }).click();
  await expect(demo.getByText(/Version 2.4 adds shared workspaces/)).toBeVisible();
  await demo.getByRole('button', { name: 'Bad response' }).click();
  await page.getByRole('combobox', { name: 'What went wrong?' }).selectOption('Too long');
  await page.getByRole('button', { name: 'Send feedback' }).click();
  await expect(demo.getByRole('status')).toHaveText('Demo feedback: Too long');
});

test('notices can be dismissed to empty and restored', async ({ page }) => {
  const demo = await open(page, 'notification-stack');
  await demo.getByRole('button', { name: 'Dismiss Weekly report is ready' }).click();
  const next = demo.getByRole('button', { name: 'Dismiss Three drafts to review' });
  await expect(next).toBeFocused();
  await next.press('Enter');
  await demo.getByRole('button', { name: 'Dismiss Workspace synced' }).press('Enter');
  await expect(demo.getByRole('status')).toHaveText('All caught up.');
  await demo.getByRole('button', { name: 'Restore notices' }).click();
  await expect(demo.getByRole('status')).toHaveText('3 notifications left.');
});

test('number field clamps the budget and supports keyboard stepping', async ({ page }) => {
  const demo = await open(page, 'number-input');
  const budget = demo.getByRole('spinbutton', { name: 'Token budget' });
  await budget.press('ArrowUp');
  await expect(demo.getByRole('status')).toHaveText('4,608 tokens per run.');
  await budget.fill('99999');
  await budget.press('Tab');
  await expect(demo.getByRole('status')).toHaveText('8,192 tokens per run.');
});

test('demo OTP reports failure, accepts the fixture code and resets', async ({ page }) => {
  const demo = await open(page, 'otp-input');
  const code = demo.getByRole('textbox', { name: 'Verification code, 6 digits' });
  await code.fill('123456');
  await expect(demo.getByRole('status')).toHaveText('Incorrect code. Try again.');
  await code.fill('482913');
  await expect(demo.getByRole('status')).toHaveText('Code verified.');
  await demo.getByRole('button', { name: 'Try again' }).click();
  await expect(code).toHaveValue('');
});
