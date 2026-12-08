import { test, expect } from '@playwright/test';

test('landing leads to a categorized library and preserves the selected theme', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'UI for AI agents' })).toBeVisible();
  await page.getByRole('button', { name: 'Dark theme', exact: true }).click();
  await page.getByRole('link', { name: 'Browse library' }).last().click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('heading', { name: /Agent-ready UI/ })).toBeVisible();
  await expect(page.locator('[data-catalog-entry]')).toHaveCount(87);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Light theme', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('command palette supports keyboard search and opens a real screen', async ({ page }) => {
  await page.goto('/components');
  await expect(page.getByRole('heading', { name: /Agent-ready UI/ })).toBeVisible();
  await page.keyboard.press('Control+k');
  await page.getByRole('searchbox').fill('Run Detail');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/screens\/agent-run-detail$/);
  await expect(page.getByRole('heading', { name: 'Agent / Run Detail' })).toBeVisible();
  await expect(page.frameLocator('iframe[title="Agent / Run Detail preview"]').getByText('Migrate users table', { exact: true }).first()).toBeVisible();
});

test('mobile sidebar opens and can close without horizontal page overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/components');
  await page.getByRole('button', { name: 'Show sidebar' }).click();
  await expect(page.getByRole('navigation', { name: 'Library sections' })).toBeVisible();
  await page.getByRole('button', { name: 'Hide sidebar' }).click();
  await expect(page.getByRole('navigation', { name: 'Library sections' })).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test('button playground changes variant, responds to clicks, and shows the matching source', async ({ page }) => {
  await page.goto('/components/button');
  await expect(page.getByRole('heading', { name: 'API reference' })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'variant', exact: true })).toBeVisible();
  const playground = page.getByRole('region', { name: 'Component playground' });
  await playground.getByRole('button', { name: 'Save changes' }).click();
  await expect(playground.getByRole('status')).toHaveText('Changes saved in this demo.');
  await playground.getByLabel('Style').selectOption('classic');
  await expect(playground.locator('[data-live-variant]')).toHaveAttribute('data-live-variant', 'button');
  await playground.getByRole('tab', { name: 'Code' }).click();
  await expect(playground.locator('pre')).toContainText('export function Button');
  await expect(page.getByRole('link', { name: 'Open registry item' })).toHaveAttribute('href', '/r/button.json');
});

test('library shell matches measured desktop geometry in both palettes', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/components');
  const card = page.locator('[data-catalog-entry]').first();
  await expect(card).toBeVisible();
  expect((await card.boundingBox()).x).toBe(285);
  expect((await card.boundingBox()).y).toBe(262);
  await expect(card.locator('.site-tile-art')).toHaveCSS('height', '230px');
  await expect(page.locator('.site-panel')).toHaveCSS('background-color', 'rgb(252, 252, 252)');
  await page.getByRole('button', {name:'Dark theme', exact:true}).click();
  await expect(page.locator('.site-panel')).toHaveCSS('background-color', 'rgb(18, 18, 19)');
});
