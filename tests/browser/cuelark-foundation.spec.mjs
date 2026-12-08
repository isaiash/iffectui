import { test, expect } from '@playwright/test';

test('Button preview uses Cuelark and preserves loading feedback', async ({ page }) => {
  await page.goto('/components/button');
  const stage = page.getByRole('region', { name: 'Component playground' });
  const upload = stage.getByRole('button', { name: 'Upload file' });
  await expect(upload).toHaveAttribute('data-slot', 'button');
  await upload.click();
  await expect(upload).toHaveAttribute('aria-busy', 'true');
  await expect(stage.getByRole('status')).toHaveText('Demo upload complete.');
});

test('Tool Call Card expands with keyboard on the Cuelark primitive', async ({ page }) => {
  await page.goto('/components/tool-call-card');
  const stage = page.getByRole('region', { name: 'Component playground' });
  const card = stage.locator('[data-slot="tool"]').first();
  const trigger = card.getByRole('button').first();
  await expect(trigger).toBeVisible();
  const open = (await trigger.getAttribute('aria-expanded')) === 'true';
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(trigger).toHaveAttribute('aria-expanded', String(!open));
});

test('Cuelark tool reveal keeps the reference 380 ms timing and reduced motion', async ({ page }) => {
  await page.goto('/components/tool-call-card');
  const card = page.locator('[data-cuelark-preview="tool-call-card"] [data-slot="tool"]').first();
  await card.getByRole('button').first().click();
  const details = card.locator('[data-slot="collapsible-content"]');
  await expect(details).toHaveCSS('animation-duration', '0.38s');
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(details).toHaveCSS('animation-name', 'none');
});
