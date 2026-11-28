import { expect, test } from '@playwright/test';
import { expectRows, freshPage, typeSql } from './helpers';

test.describe('course navigation', () => {
  test('home lists all chapters and starts the course', async ({ page }) => {
    await freshPage(page, '/');
    await expect(page.getByTestId('chapter-card')).toHaveCount(10);
    await page.getByTestId('start-course').click();
    await expect(page).toHaveURL(/\/learn\/introduction\/basics-of-databases$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Basics of Databases' })).toBeVisible();
  });

  test('completing a lesson advances and is remembered', async ({ page }) => {
    await freshPage(page, '/learn/introduction/basics-of-databases');
    await page.getByTestId('complete-lesson').click();
    await expect(page).toHaveURL(/what-is-sql$/);
    await page.goto('/learn/introduction');
    await expect(page.getByRole('main').getByLabel('complete').first()).toBeVisible();
    await page.goto('/');
    await expect(page.getByText('Continue learning')).toBeVisible();
  });
});

test.describe('lesson playgrounds', () => {
  test('runs a query and shows results', async ({ page }) => {
    await freshPage(page, '/learn/introduction/basics-of-databases');
    const pg = page.getByTestId('playground').first();
    await pg.getByRole('button', { name: 'Run' }).click();
    await expectRows(pg, 5);
    await expect(pg.getByText('5 rows')).toBeVisible();
  });

  test('edits run with Mod+Enter; Reset restores data, Revert restores code', async ({ page }) => {
    await freshPage(page, '/learn/introduction/basics-of-databases');
    const pg = page.getByTestId('playground').first();
    await typeSql(pg, 'UPDATE books SET price = 0; SELECT DISTINCT price FROM books;');
    await page.keyboard.press('ControlOrMeta+Enter');
    await expectRows(pg, 1);
    await pg.getByRole('button', { name: 'Reset' }).click();
    await expect(pg.locator('.cm-content')).toContainText('UPDATE books'); // code kept
    await typeSql(pg, 'SELECT COUNT(*) AS free_books FROM books WHERE price = 0;');
    await page.keyboard.press('ControlOrMeta+Enter');
    await expect(pg.getByTestId('result-table').locator('tbody td').nth(1)).toHaveText('0'); // data restored
    await pg.getByRole('button', { name: 'Revert' }).click();
    await expect(pg.locator('.cm-content')).toContainText('LIMIT 5');
  });
});

test.describe('exercises', () => {
  test('wrong answer shows a diff, right answer passes and persists', async ({ page }) => {
    await freshPage(page, '/learn/introduction/basics-of-databases');
    const ex = page.getByTestId('exercise').first();
    await typeSql(ex, 'SELECT name FROM publishers;');
    await ex.getByTestId('submit').click();
    await expect(ex.getByTestId('grade-fail')).toContainText('Expected 2 column(s)');

    await typeSql(ex, 'SELECT name, country FROM publishers;');
    await ex.getByTestId('submit').click();
    await expect(ex.getByTestId('grade-pass')).toBeVisible();

    await page.reload();
    await expect(page.getByTestId('exercise').first().getByText('Solved')).toBeVisible();
  });

  test('missing rows are listed', async ({ page }) => {
    await freshPage(page, '/learn/introduction/basics-of-databases');
    const ex = page.getByTestId('exercise').first();
    await typeSql(ex, "SELECT name, country FROM publishers WHERE country = 'UK';");
    await ex.getByTestId('submit').click();
    await expect(ex.getByText('Expected rows missing from your result')).toBeVisible();
  });

  test('state exercise grades DDL with constraint probes', async ({ page }) => {
    await freshPage(page, '/learn/introduction/types-of-queries');
    const ex = page.getByTestId('exercise').first();
    await typeSql(
      ex,
      "CREATE TABLE reading_list (id INTEGER PRIMARY KEY, title TEXT, author TEXT); INSERT INTO reading_list (title, author) VALUES ('The Ember Crown', 'Freya Nilsen'), ('Indexes Explained', 'Priya Raman');",
    );
    await ex.getByTestId('submit').click();
    await expect(ex.getByTestId('grade-fail')).toContainText('Check failed: reading_list has columns');
    await typeSql(
      ex,
      "CREATE TABLE reading_list (id INTEGER PRIMARY KEY, title TEXT NOT NULL, author TEXT); INSERT INTO reading_list (title, author) VALUES ('The Ember Crown', 'Freya Nilsen'), ('Indexes Explained', 'Priya Raman');",
    );
    await ex.getByTestId('submit').click();
    await expect(ex.getByTestId('grade-pass')).toBeVisible();
  });

  test('hints reveal progressively', async ({ page }) => {
    await freshPage(page, '/learn/introduction/basics-of-databases');
    const ex = page.getByTestId('exercise').first();
    await ex.getByRole('button', { name: /Get a hint/ }).click();
    await expect(ex.getByTestId('hint')).toHaveCount(1);
    await ex.getByRole('button', { name: /Another hint/ }).click();
    await expect(ex.getByTestId('hint')).toHaveCount(2);
  });
});

test.describe('quiz', () => {
  test('answering every question correctly passes the quiz', async ({ page }) => {
    await freshPage(page, '/learn/introduction/quiz');
    const answers: number[][] = [[1], [1], [2], [1], [2], [0, 1, 3], [1], [2]];
    for (const picks of answers) {
      const options = page.getByTestId('quiz-option');
      for (const i of picks) await options.nth(i).click();
      await page.getByTestId('quiz-check').click();
      await expect(page.getByTestId('quiz-explanation')).toContainText('Correct!');
      await page.getByTestId('quiz-next').click();
    }
    await expect(page.getByTestId('quiz-result')).toContainText('8 / 8');
  });

  test('a wrong answer is explained', async ({ page }) => {
    await freshPage(page, '/learn/introduction/quiz');
    await page.getByTestId('quiz-option').nth(0).click();
    await page.getByTestId('quiz-check').click();
    await expect(page.getByTestId('quiz-explanation')).toContainText('Not quite');
  });
});

test.describe('playground page', () => {
  test('explains errors with suggestions', async ({ page }) => {
    await freshPage(page, '/playground');
    const main = page.locator('section').filter({ has: page.getByLabel('Playground SQL editor') });
    await typeSql(main, 'SELECT titel FROM books;');
    await page.getByRole('button', { name: 'Run', exact: true }).click();
    await expect(page.getByTestId('sql-error')).toContainText('Did you mean');
    await expect(page.getByTestId('sql-error')).toContainText('title');
  });

  test('stops a runaway recursive query and recovers', async ({ page }) => {
    await freshPage(page, '/playground');
    const main = page.locator('section').filter({ has: page.getByLabel('Playground SQL editor') });
    await typeSql(main, 'WITH RECURSIVE r(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM r) SELECT count(*) FROM r;');
    await page.getByRole('button', { name: 'Run', exact: true }).click();
    await expect(page.getByTestId('sql-error')).toContainText('Query took too long', { timeout: 30_000 });
    await typeSql(main, 'SELECT 42 AS answer;');
    await page.getByRole('button', { name: 'Run', exact: true }).click();
    await expect(page.getByTestId('result-table')).toContainText('42');
  });

  test('schema explorer lists the bookstore tables', async ({ page }) => {
    await freshPage(page, '/playground');
    const schema = page.getByTestId('schema-explorer');
    for (const t of ['authors', 'books', 'customers', 'orders', 'order_items', 'reviews']) await expect(schema.getByText(t, { exact: true })).toBeVisible();
  });
});

test.describe('widgets and reference', () => {
  test('every widget renders without console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto('/widgets');
    await expect(page.getByTestId('widget')).toHaveCount(10);
    await expect(page.getByTestId('plan-tree')).toContainText('SCAN');
    await page.getByTestId('toggle-index').click();
    await expect(page.getByTestId('plan-tree')).toContainText('USING INDEX');
    await page.getByTestId('groupby-toggle').click();
    expect(errors).toEqual([]);
  });

  test('reference search filters and examples run', async ({ page }) => {
    await page.goto('/reference');
    await page.getByLabel('Search the reference').fill('lag');
    await expect(page.getByText('LAG / LEAD')).toBeVisible();
    await page.getByRole('button', { name: /LAG \/ LEAD/ }).click();
    await page.getByTestId('playground').getByRole('button', { name: 'Run' }).click();
    await expectRows(page.getByTestId('playground'), 6);
  });
});

test('theme toggle persists across reloads', async ({ page }) => {
  await freshPage(page, '/');
  const before = await page.evaluate(() => document.documentElement.classList.contains('dark'));
  await page.getByRole('button', { name: /Switch to (dark|light) theme/ }).click();
  await page.reload();
  expect(await page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(!before);
});
