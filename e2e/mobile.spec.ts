import { expect, test } from '@playwright/test';

for (const path of ['/', '/learn/introduction/basics-of-databases', '/playground', '/reference', '/learn/introduction/quiz']) {
  test(`no horizontal page scroll at phone width: ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}

test('course contents open as a drawer on mobile', async ({ page }) => {
  await page.goto('/learn/introduction/what-is-sql');
  await page.getByRole('button', { name: 'Course contents' }).click();
  await expect(page.getByRole('navigation', { name: 'Course contents' }).last()).toBeVisible();
});
