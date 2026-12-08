import { test, expect } from '@playwright/test';

test('catalogue links to all variants and previews clean tool calls', async ({ page }) => {
  await page.goto('/lab');
  await expect(page.getByRole('heading', { name: 'iffectui' })).toBeVisible();
  await expect(page.locator('a[data-registry-item]')).toHaveCount(128);
  await expect(page.getByRole('link', { name: 'tool-call-card-clean', exact: true })).toHaveAttribute('href', '/r/tool-call-card-clean.json');
  const row = page.getByRole('button', { name: /lookup_inventory/ });
  await expect(row).toHaveAttribute('aria-expanded', 'false');
  await row.focus();
  await page.keyboard.press('Enter');
  await expect(row).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByText('Arguments', { exact: true })).toBeVisible();
  await page.keyboard.press('Space');
  await expect(row).toHaveAttribute('aria-expanded', 'false');
});

test('a keyboard approval reports the exact decision once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/lab');
  const preview = page.getByTestId('decision-preview');
  await preview.getByRole('button', { name: 'Approve' }).focus();
  await page.keyboard.press('Enter');
  await expect(preview.getByTestId('decision-event')).toHaveText('review:primary:1');
  await expect(preview.getByRole('button', { name: 'Approve' })).toHaveCount(0);
});

test('loader follows a phase and finishes without a real agent', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/lab');
  const preview = page.getByTestId('thinking-preview');
  await expect(preview.getByRole('status')).toContainText('Thinking');
  await preview.getByRole('button', { name: 'Next phase' }).click();
  await expect(preview.getByRole('status')).toContainText('Reading');
  await preview.getByRole('button', { name: 'Finish' }).click();
  await expect(preview.getByRole('status')).toContainText('Ready');
});
