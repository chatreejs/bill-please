import { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { buildBill, goToResult } from './helpers';

const addButton = (page: Page) =>
  page.getByRole('button', { name: 'Add how you get paid' });

const dialog = (page: Page) => page.getByRole('dialog');

const save = (page: Page) =>
  dialog(page).getByRole('button', { name: 'Save' }).click();

/** Open the form, which starts on PromptPay */
const openForm = (page: Page) => addButton(page).click();

const fillPromptPay = (page: Page, id: string) =>
  page.locator('#promptPayId').fill(id);

test.beforeEach(async ({ page }) => {
  await buildBill(page, [{ name: 'Pizza', price: 300 }], [{ name: 'Alice' }]);
  await goToResult(page);
});

test('starts with a button to add how you get paid', async ({ page }) => {
  await expect(addButton(page)).toBeVisible();
  await expect(page.locator('.ant-qrcode')).toHaveCount(0);
});

test('requires a PromptPay ID', async ({ page }) => {
  await openForm(page);
  await expect(
    dialog(page).getByText('Phone number or Thai National ID'),
  ).toBeVisible();
  await save(page);
  await expect(page.getByText('This field is required')).toBeVisible();
});

test('checks the length of the PromptPay ID', async ({ page }) => {
  await openForm(page);
  await fillPromptPay(page, '08123');
  await save(page);
  await expect(page.getByText(/10-digit phone number/)).toBeVisible();
});

test('generates a PromptPay QR code', async ({ page }) => {
  await openForm(page);
  await fillPromptPay(page, '0812345678');
  await save(page);

  await expect(dialog(page)).toBeHidden();
  await expect(page.getByText('Scan QR Code to pay')).toBeVisible();
  await expect(page.locator('.ant-qrcode svg')).toBeVisible();
});

test('takes digits only in the PromptPay ID, up to 15', async ({ page }) => {
  await openForm(page);
  const input = page.locator('#promptPayId');
  await input.pressSequentially('08a1-234 5678');
  await expect(input).toHaveValue('0812345678');
  await expect(input).toHaveAttribute('inputmode', 'numeric');

  // Pasted text loses everything that is not a digit
  await input.fill('081-234-5678-90123-4567');
  await expect(input).toHaveValue('081234567890123');
});

test('remembers the PromptPay ID', async ({ page }) => {
  await openForm(page);
  await fillPromptPay(page, '0812345678');
  await save(page);
  await expect(page.getByText('Scan QR Code to pay')).toBeVisible();

  await page.reload();
  await expect(page.getByText('Scan QR Code to pay')).toBeVisible();

  await page.getByRole('button', { name: 'Change' }).click();
  await expect(page.locator('#promptPayId')).toHaveValue('0812345678');
});

test('can remove how you get paid', async ({ page }) => {
  await openForm(page);
  await fillPromptPay(page, '0812345678');
  await save(page);
  await page.getByRole('button', { name: 'Remove' }).click();
  await expect(addButton(page)).toBeVisible();

  await page.reload();
  await expect(addButton(page)).toBeVisible();
});

test('shows an ID saved by the old form, and removing it sticks', async ({
  page,
}) => {
  await page.evaluate(() =>
    localStorage.setItem('promptPayId', JSON.stringify('0812345678')),
  );
  await page.reload();
  await expect(page.getByText('Scan QR Code to pay')).toBeVisible();

  await page.getByRole('button', { name: 'Remove' }).click();
  await page.reload();
  await expect(addButton(page)).toBeVisible();
});

test('shows an account saved by the old form', async ({ page }) => {
  await page.evaluate(() =>
    localStorage.setItem(
      'bankAccount',
      JSON.stringify({ bankId: 'SCB', accountNumber: '1234567890' }),
    ),
  );
  await page.reload();
  await expect(page.locator('.bank-account-number')).toContainText(
    '123-4-56789-0',
  );
});

test.describe('bank account', () => {
  const chooseBankAccount = async (page: Page) => {
    await openForm(page);
    await dialog(page).getByText('Bank account', { exact: true }).click();
  };

  const selectBank = async (page: Page, name: string) => {
    // The selected bank covers the combobox input, so click the select box
    await page
      .locator('.ant-select')
      .filter({ has: page.getByRole('combobox', { name: 'Bank' }) })
      .click();
    await page
      .locator('.ant-select-item-option')
      .getByText(name, { exact: true })
      .click();
  };

  const accountNumber = (page: Page) =>
    page.getByLabel('Account number', { exact: true });

  const formatError = (page: Page) =>
    page.getByText('Invalid account number format');

  /** Switch to Thai. The modal's mask covers the switcher, so send the click to it */
  const switchToThai = async (page: Page) => {
    await page.getByText('English (US)').dispatchEvent('click');
    await page.getByRole('menuitem', { name: 'ภาษาไทย' }).click();
  };

  test('formats the number with dashes', async ({ page }) => {
    await chooseBankAccount(page);
    await selectBank(page, 'KBANK');
    await accountNumber(page).fill('1234567890');
    await expect(accountNumber(page)).toHaveValue('123-4-56789-0');

    await accountNumber(page).fill('123456789012345');
    await expect(accountNumber(page)).toHaveValue('123-4-56789-012345');
  });

  test('takes digits only, up to 19 characters', async ({ page }) => {
    await chooseBankAccount(page);
    await selectBank(page, 'KBANK');
    await accountNumber(page).pressSequentially('12a3-4b5678901234567890');
    await expect(accountNumber(page)).toHaveValue('123-4-56789-0123456');
    await expect(accountNumber(page)).toHaveAttribute('maxlength', '19');
  });

  test('checks the number when the box loses focus', async ({ page }) => {
    await chooseBankAccount(page);
    await selectBank(page, 'KBANK');
    await accountNumber(page).fill('12345');
    // No error while typing
    await expect(formatError(page)).toHaveCount(0);

    await accountNumber(page).blur();
    await expect(formatError(page)).toBeVisible();

    // Fixing the number clears the error
    await accountNumber(page).fill('1234567890');
    await expect(formatError(page)).toHaveCount(0);
  });

  test('shows the bank logo', async ({ page }) => {
    await chooseBankAccount(page);
    await selectBank(page, 'KBANK');
    const logo = page.locator('.ant-select-selector img');
    await expect(logo).toHaveAttribute('src', '/banks/KBANK.png');
    await expect
      .poll(() => logo.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);
  });

  test('loads a logo for every bank', async ({ page }) => {
    await chooseBankAccount(page);
    await page
      .locator('.ant-select')
      .filter({ has: page.getByRole('combobox', { name: 'Bank' }) })
      .click();
    const logos = page.locator('.ant-select-item-option img');
    await expect(logos).toHaveCount(19);
    await expect
      .poll(() =>
        logos.evaluateAll((imgs: HTMLImageElement[]) =>
          imgs.filter((img) => img.naturalWidth === 0).map((img) => img.src),
        ),
      )
      .toEqual([]);
  });

  test('offers CLICX with its logo and 10-digit numbers', async ({ page }) => {
    await chooseBankAccount(page);
    await selectBank(page, 'CLICX');
    const logo = page.locator('.ant-select-selector img');
    await expect(logo).toHaveAttribute('src', '/banks/CLICX.png');
    await expect
      .poll(() => logo.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);

    await accountNumber(page).fill('123456789');
    await accountNumber(page).blur();
    await expect(formatError(page)).toBeVisible();
    await accountNumber(page).fill('1234567890');
    await expect(formatError(page)).toHaveCount(0);
  });

  test('checks the number when a tap outside keeps the box focused', async ({
    page,
  }) => {
    await chooseBankAccount(page);
    await selectBank(page, 'KBANK');
    await accountNumber(page).fill('12345');
    await expect(accountNumber(page)).toBeFocused();

    // iPhone Safari sends the tap but leaves the box focused
    await dialog(page)
      .getByText('How you get paid')
      .dispatchEvent('pointerdown');
    await expect(accountNumber(page)).not.toBeFocused();
    await expect(formatError(page)).toBeVisible();
  });

  test('checks the number when the keyboard closes', async ({ page }) => {
    await chooseBankAccount(page);
    await selectBank(page, 'KBANK');
    await accountNumber(page).fill('12345');
    const size = page.viewportSize() ?? { width: 412, height: 839 };

    // The keyboard opens and closes, and the box keeps its focus.
    // visualViewport.height changes at once, but its resize event fires on
    // the next frame. Wait for each event. Otherwise Chrome can merge two
    // quick resizes into one that leaves the height unchanged, and the hook
    // never blurs the box.
    const resizeTo = async (height: number) => {
      await page.evaluate(() => {
        (window as { viewportResized?: Promise<void> }).viewportResized =
          new Promise((resolve) =>
            window.visualViewport?.addEventListener('resize', () => resolve(), {
              once: true,
            }),
          );
      });
      await page.setViewportSize({ ...size, height });
      await page.evaluate(
        () => (window as { viewportResized?: Promise<void> }).viewportResized,
      );
    };
    await resizeTo(size.height - 300);
    await resizeTo(size.height);
    await expect(accountNumber(page)).not.toBeFocused();
    await expect(formatError(page)).toBeVisible();
  });

  test('shows the error in the new language', async ({ page }) => {
    await chooseBankAccount(page);
    await selectBank(page, 'KBANK');
    await accountNumber(page).fill('12345');
    await accountNumber(page).blur();
    await expect(formatError(page)).toBeVisible();

    await switchToThai(page);
    await expect(page.getByText('รูปแบบเลขที่บัญชีไม่ถูกต้อง')).toBeVisible();
    await expect(formatError(page)).toHaveCount(0);
  });

  test('labels the copy button in the new language', async ({ page }) => {
    await chooseBankAccount(page);
    await selectBank(page, 'SCB');
    await accountNumber(page).fill('1234567890');
    await save(page);
    const copyButton = page.locator('.ant-typography-copy');
    await expect(copyButton).toHaveAttribute(
      'aria-label',
      'Copy account number',
    );

    await page.getByText('English (US)').click();
    await page.getByRole('menuitem', { name: 'ภาษาไทย' }).click();
    await expect(copyButton).toHaveAttribute('aria-label', 'คัดลอกเลขที่บัญชี');
  });

  test('checks the number again when the bank changes', async ({ page }) => {
    await chooseBankAccount(page);
    await selectBank(page, 'KBANK');
    await accountNumber(page).fill('1234567890');
    await accountNumber(page).blur();
    await expect(formatError(page)).toHaveCount(0);

    // GSB numbers have 12 to 15 digits
    await selectBank(page, 'GSB');
    await expect(formatError(page)).toBeVisible();
    await expect(accountNumber(page)).toHaveValue('123-4-56789-0');

    await selectBank(page, 'SCB');
    await expect(formatError(page)).toHaveCount(0);
  });

  test('requires a bank and a full account number', async ({ page }) => {
    await chooseBankAccount(page);
    await save(page);
    await expect(page.getByText('Please select a bank')).toBeVisible();
    await expect(
      page.getByText('Please enter the account number'),
    ).toBeVisible();

    await selectBank(page, 'KTB');
    await accountNumber(page).fill('12345');
    await save(page);
    await expect(formatError(page)).toBeVisible();
  });

  test('shows the saved account and remembers it', async ({ page }) => {
    await chooseBankAccount(page);
    await selectBank(page, 'SCB');
    await accountNumber(page).fill('1234567890');
    await save(page);

    await expect(page.getByText('Transfer to')).toBeVisible();
    // The closed form keeps the bank too, so look at the saved details
    await expect(page.locator('strong', { hasText: /^SCB$/ })).toBeVisible();
    await expect(page.locator('.bank-account-number')).toContainText(
      '123-4-56789-0',
    );

    await page.reload();
    // The saved account shows without the form
    await expect(page.locator('.bank-account-number')).toContainText(
      '123-4-56789-0',
    );

    await page.getByRole('button', { name: 'Change' }).click();
    await expect(accountNumber(page)).toHaveValue('123-4-56789-0');
  });
});
