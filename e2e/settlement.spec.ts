import { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { addItemHere, addPayerHere, assignItem, ItemInput } from './helpers';

const openParty = async (page: Page) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Split many bills/ }).click();
  await expect(page).toHaveURL(/\/settlement$/);
};

const addPayers = async (
  page: Page,
  payers: { name: string; friends?: string[] }[],
) => {
  await page.getByRole('tab', { name: /Payers/ }).click();
  for (const payer of payers) {
    await addPayerHere(page, payer);
  }
  await page.getByRole('tab', { name: /Bills/ }).click();
};

/** Choose who paid the bill from the dropdown */
const choosePayer = async (page: Page, payer: string) => {
  await page.locator('#settlement-bill-paid-by').click();
  await page
    .locator('.ant-select-dropdown:visible .ant-select-item-option', {
      hasText: payer,
    })
    .click();
  await expect(
    page.locator('.ant-select:has(#settlement-bill-paid-by)'),
  ).toContainText(payer);
};

/** Add a bill paid by `payer`, add its items and split each one */
const addBill = async (
  page: Page,
  payer: string,
  items: (ItemInput & { people: string[] | 'all' })[],
) => {
  await page.getByRole('button', { name: 'Add a bill' }).click();
  await expect(page).toHaveURL(/\/settlement\/bills\/[^/]+$/);
  await choosePayer(page, payer);
  for (const item of items) {
    await addItemHere(page, item);
  }
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page).toHaveURL(/\/assign$/);
  for (const item of items) {
    await assignItem(page, item.name, item.people);
  }
  await page.getByRole('button', { name: 'Save bill' }).click();
  await expect(page).toHaveURL(/\/settlement$/);
};

test('a party shows each bill with who paid it and how much is split', async ({
  page,
}) => {
  await openParty(page);
  // A new party starts on the payers, since every bill needs them
  await expect(page.getByRole('tab', { name: /Payers/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await addPayers(page, [
    { name: 'Ann' },
    { name: 'Bank' },
    { name: 'Cake', friends: ['Dee'] },
  ]);

  const settleUp = page.getByRole('button', { name: 'Settle up' });
  await expect(settleUp).toBeDisabled();

  await addBill(page, 'Ann', [{ name: 'Room', price: 900, people: 'all' }]);
  const room = page.getByRole('button', { name: 'Bill 1' });
  await expect(room).toContainText('Paid by Ann');
  await expect(room).toContainText('1 of 1 items split');
  await expect(room).toContainText('900.00');

  await addBill(page, 'Bank', [
    { name: 'Taxi', price: 300, people: ['Ann', 'Dee'] },
  ]);
  await expect(page.getByText('1,200.00')).toBeVisible();
  await expect(settleUp).toBeEnabled();
});

test('a bill needs who paid it before the party can settle', async ({
  page,
}) => {
  await openParty(page);
  await addPayers(page, [{ name: 'Ann' }, { name: 'Bank' }]);
  await page.getByRole('button', { name: 'Add a bill' }).click();
  await expect(
    page.getByText('Choose who paid this bill before you settle'),
  ).toBeVisible();
  await addItemHere(page, { name: 'Snacks', price: 100 });
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByRole('button', { name: 'Bill 1' })).toContainText(
    'Choose who paid',
  );
  await expect(page.getByRole('button', { name: 'Settle up' })).toBeDisabled();
});

test('deleting a bill takes it off the party', async ({ page }) => {
  await openParty(page);
  await addPayers(page, [{ name: 'Ann' }, { name: 'Bank' }]);
  await page.getByRole('button', { name: 'Add a bill' }).click();
  await page.getByRole('button', { name: 'Delete this bill' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page).toHaveURL(/\/settlement$/);
  await expect(page.getByRole('button', { name: 'Bill 1' })).toHaveCount(0);
});

test('the result settles every bill in the fewest transfers', async ({
  page,
}) => {
  await openParty(page);
  await addPayers(page, [
    { name: 'Ann' },
    { name: 'Bank' },
    { name: 'Cake', friends: ['Dee'] },
  ]);
  // ฿225 each for Ann, Bank, Cake and Dee
  await addBill(page, 'Ann', [{ name: 'Room', price: 900, people: 'all' }]);
  // ฿150 each for Ann and Dee
  await addBill(page, 'Bank', [
    { name: 'Taxi', price: 300, people: ['Ann', 'Dee'] },
  ]);
  await page.getByRole('button', { name: 'Settle up' }).click();
  await expect(page).toHaveURL(/\/settlement\/result$/);

  // Ann +525, Bank +75, and Cake owes 600 with Dee's share
  await expect(page.getByText('2 transfers settle everyone')).toBeVisible();
  await expect(
    page.getByLabel('Cake pays Ann ฿ 525.00', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByLabel('Cake pays Bank ฿ 75.00', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('*The optimal way to pay everyone back'),
  ).toBeVisible();

  // The result shares as an image, like a single bill's result
  await expect(page.getByRole('button', { name: 'Share' })).toBeVisible();

  await expect(page.getByRole('button', { name: /^Pay:/ })).toHaveCount(0);

  // Each payer's details are open, as on a single bill's result
  const cake = page.getByRole('button', { name: "Cake's details" });
  await expect(cake).toContainText('−฿ 600.00');
  const cakePanel = page.locator('.ant-collapse-item', { has: cake });
  await expect(cakePanel).toContainText('Bill 1 · Dee');
  await expect(cakePanel).toContainText('Bill 2 · Dee');
  // Cake had nothing on bill 2, only Dee did
  await expect(cakePanel.getByText('Bill 2', { exact: true })).toHaveCount(0);
  await expect(cakePanel).toContainText('Pays Ann');
  await expect(cakePanel).toContainText('Pays Bank');
  const ann = page.locator('.ant-collapse-item', {
    has: page.getByRole('button', { name: "Ann's details" }),
  });
  await expect(ann).toContainText('Paid Bill 1');
  await expect(ann).toContainText('Gets from Cake');
});

test('each payer who gets money back can add how they get paid', async ({
  page,
}) => {
  await openParty(page);
  await addPayers(page, [{ name: 'Ann' }, { name: 'Bank' }, { name: 'Cake' }]);
  await addBill(page, 'Ann', [{ name: 'Room', price: 900, people: 'all' }]);
  await addBill(page, 'Bank', [{ name: 'Taxi', price: 900, people: 'all' }]);
  await page.getByRole('button', { name: 'Settle up' }).click();

  // Only the payers who get money back have the button
  await expect(
    page.getByRole('button', { name: 'Add how Ann gets paid' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Add how Bank gets paid' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Add how Cake gets paid' }),
  ).toHaveCount(0);

  // Ann takes PromptPay
  await page.getByRole('button', { name: 'Add how Ann gets paid' }).click();
  const modal = page.getByRole('dialog');
  await modal.locator('#promptPayId').fill('0812');
  await modal.getByRole('button', { name: 'Save' }).click();
  await expect(modal.getByText(/10-digit phone number/)).toBeVisible();
  await modal.locator('#promptPayId').fill('0812345678');
  await modal.getByRole('button', { name: 'Save' }).click();
  await expect(modal).toBeHidden();
  const ann = page.getByLabel("Ann's payment details");
  await expect(ann.locator('.ant-qrcode svg')).toBeVisible();

  // Bank takes a bank account
  await page.getByRole('button', { name: 'Add how Bank gets paid' }).click();
  await modal.getByText('Bank account').click();
  await modal
    .locator('.ant-select')
    .filter({ has: page.getByRole('combobox', { name: 'Bank' }) })
    .click();
  await page
    .locator('.ant-select-item-option')
    .getByText('KBANK', { exact: true })
    .click();
  await modal.getByLabel('Account number', { exact: true }).fill('1234567890');
  await modal.getByRole('button', { name: 'Save' }).click();
  await expect(modal).toBeHidden();
  const bank = page.getByLabel("Bank's payment details");
  await expect(bank).toContainText('123-4-56789-0');

  // The party keeps them after a reload
  await page.reload();
  await expect(ann.locator('.ant-qrcode svg')).toBeVisible();
  await expect(bank).toContainText('123-4-56789-0');

  await ann.getByRole('button', { name: 'Remove' }).click();
  await expect(
    page.getByRole('button', { name: 'Add how Ann gets paid' }),
  ).toBeVisible();
});
