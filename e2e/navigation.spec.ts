import { expect, test } from './fixtures';
import {
  addItem,
  addPayer,
  buildBill,
  goToResult,
  openTab,
  payerSummary,
  tableRow,
} from './helpers';

const backButton = (page: import('@playwright/test').Page) =>
  page.getByRole('button', { name: 'Back' });

test.describe('Next button', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/bill');
  });

  test('is disabled with no items and no payers', async ({ page }) => {
    await expect(page.getByRole('button', { name: 'Next' })).toBeDisabled();
  });

  test('is disabled with items but no payers', async ({ page }) => {
    await addItem(page, { name: 'Pizza', price: 300 });
    await expect(page.getByRole('button', { name: 'Next' })).toBeDisabled();
  });

  test('is disabled with payers but no items', async ({ page }) => {
    await addPayer(page, { name: 'Alice' });
    await expect(page.getByRole('button', { name: 'Next' })).toBeDisabled();
  });
});

test('back button walks result → mapping → bill → menu', async ({ page }) => {
  await buildBill(page, [{ name: 'Pizza', price: 300 }], [{ name: 'Alice' }]);
  await goToResult(page);

  await backButton(page).click();
  await expect(page).toHaveURL(/\/mapping$/);
  await backButton(page).click();
  await expect(page).toHaveURL(/\/bill$/);
  // The bill is still there
  await expect(tableRow(page, 'Pizza')).toHaveCount(1);
  await backButton(page).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(backButton(page)).toHaveCount(0);
});

test('unknown paths redirect to the menu', async ({ page }) => {
  await page.goto('/does-not-exist');
  await expect(page).toHaveURL(/\/$/);
  await expect(
    page.getByRole('heading', { name: 'How did your group pay?' }),
  ).toBeVisible();
});

test('the menu opens the bill and offers to continue it', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Split a bill/ }).click();
  await expect(page).toHaveURL(/\/bill$/);
  await addItem(page, { name: 'Pizza', price: 300 });
  await backButton(page).click();
  await page.getByRole('button', { name: /^Continue:/ }).click();
  await expect(tableRow(page, 'Pizza')).toHaveCount(1);
});

for (const [link, path] of [
  ['Terms', '/tos'],
  ['Privacy', '/privacy'],
] as const) {
  test(`footer ${link} link opens ${path} and back returns`, async ({
    page,
  }) => {
    await page.goto('/bill');
    await page.getByRole('link', { name: link }).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(page.getByRole('heading', { level: 3 })).toBeVisible();
    await backButton(page).click();
    await expect(page).toHaveURL(/\/bill$/);
  });
}

test('the whole bill survives a reload on the result page', async ({
  page,
}) => {
  await buildBill(
    page,
    [{ name: 'Pizza', price: 300 }],
    [{ name: 'Alice' }, { name: 'Bob' }],
  );
  await goToResult(page);
  await page.reload();
  await expect(payerSummary(page, 'Alice')).toContainText('150.00');
  await expect(payerSummary(page, 'Bob')).toContainText('150.00');
});

test.describe('clear bill', () => {
  test('is hidden on an empty bill', async ({ page }) => {
    await page.goto('/bill');
    await expect(
      page.getByRole('button', { name: 'Clear bill data' }),
    ).toHaveCount(0);
  });

  test('cancel keeps the data', async ({ page }) => {
    await page.goto('/bill');
    await addItem(page, { name: 'Pizza', price: 300 });
    await addPayer(page, { name: 'Alice' });
    await page.getByRole('button', { name: 'Clear bill data' }).click();
    await expect(
      page.getByText('All data will be deleted').first(),
    ).toBeVisible();
    await page
      .getByRole('tooltip')
      .getByRole('button', { name: 'Cancel' })
      .click();
    await expect(tableRow(page, 'Alice')).toHaveCount(1);
    await openTab(page, 'Item');
    await expect(tableRow(page, 'Pizza')).toHaveCount(1);
  });

  test('clears items, payers and assignments', async ({ page }) => {
    await buildBill(page, [{ name: 'Pizza', price: 300 }], [{ name: 'Alice' }]);
    await page.goto('/bill');
    await page.getByRole('button', { name: 'Clear bill data' }).click();
    await page
      .getByRole('tooltip')
      .getByRole('button', { name: 'Clear data' })
      .click();
    await expect(page.locator('.ant-table-row')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Next' })).toBeDisabled();
    await expect(
      page.getByRole('button', { name: 'Clear bill data' }),
    ).toHaveCount(0);
  });
});
