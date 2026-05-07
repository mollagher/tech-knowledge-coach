import { expect, test } from '@playwright/test';

test('overview navigation reaches the interactive pages', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'Tech Knowledge Coach helps you study concepts instead of memorising definitions.' })).toBeVisible();

  await page.getByRole('link', { name: 'Open Flashcards' }).click();
  await expect(page).toHaveURL(/flashcards\.html$/);
  await expect(page.getByRole('heading', { name: 'Tech Knowledge Coach' })).toBeVisible();
  await expect(page.locator('.topic-list-item').first()).toBeVisible();

  await page.getByRole('link', { name: 'Teach Me' }).click();
  await expect(page).toHaveURL(/teach\.html$/);
  await expect(page.locator('.topic-list-item').first()).toBeVisible();

  await page.getByRole('link', { name: 'Languages' }).click();
  await expect(page).toHaveURL(/languages\/index\.html$/);
  await expect(page.locator('a[href="/languages/javascript.html"]')).toBeVisible();
  await expect(page.locator('a[href="/languages/html.html"]')).toBeVisible();
  await expect(page.locator('a[href="/languages/css.html"]')).toBeVisible();
  await expect(page.locator('a[href="/languages/csharp.html"]')).toBeVisible();
  await expect(page.locator('a[href="/languages/java.html"]')).toBeVisible();
  await expect(page.locator('a[href="/languages/go.html"]')).toBeVisible();

  await page.getByRole('link', { name: 'Off Screen' }).click();
  await expect(page).toHaveURL(/confidence\.html$/);
  await expect(page.getByRole('heading', { name: 'Self Belief & Confidence' })).toBeVisible();
  await expect(page.getByText('Start with Why', { exact: true })).toBeVisible();
});
