import { expect, test } from '@playwright/test';

const CHAPTERS = [
  'introduction',
  'sql-basics',
  'manipulating-data',
  'defining-tables',
  'multi-table-queries',
  'aggregate-functions',
  'scalar-functions',
  'subqueries-and-ctes',
  'window-functions',
  'performance-and-integrity',
];

/** Crawls every lesson, quiz and challenge page linked from each chapter overview and checks it renders cleanly. */
for (const slug of CHAPTERS) {
  test(`chapter "${slug}" pages render cleanly`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`));
    page.on('console', (m) => m.type() === 'error' && errors.push(`${page.url()}: ${m.text()}`));

    await page.goto(`/learn/${slug}`);
    const links = await page
      .getByRole('main')
      .locator(`a[href^="/learn/${slug}/"]`)
      .evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute('href')!))]);
    expect(links.length).toBeGreaterThan(2);

    for (const href of links) {
      await page.goto(href);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      if (href.endsWith('/quiz')) {
        await expect(page.getByTestId('quiz-option').first()).toBeVisible();
      } else if (href.includes('/challenge/')) {
        await expect(page.getByTestId('submit')).toBeVisible();
      } else {
        await expect(page.getByTestId('playground').first()).toBeVisible();
        // wait for lazily loaded widgets to finish loading
        await expect(page.locator('.animate-pulse')).toHaveCount(0);
      }
      await expect(page.getByText(/Unknown (widget|exercise)|Bad widget props/)).toHaveCount(0);
    }
    expect(errors).toEqual([]);
  });
}
