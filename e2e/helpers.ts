import { expect, type Locator, type Page } from '@playwright/test';

/** Replace the contents of a CodeMirror editor inside `scope`. */
export async function typeSql(scope: Locator, sql: string) {
  const editor = scope.locator('.cm-content').first();
  await editor.click();
  await editor.fill(sql);
}

export async function freshPage(page: Page, path: string) {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.goto(path);
}

export async function expectRows(scope: Locator, n: number) {
  await expect(scope.getByTestId('result-table').locator('tbody tr')).toHaveCount(n);
}
