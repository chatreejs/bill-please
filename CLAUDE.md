# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

The project uses **Bun** (pinned in `.tool-versions` / `packageManager`) as the package manager and script runner only — do not use npm or yarn, or commit a `package-lock.json` / `yarn.lock`. Tools still run on Node (`bun run` honors their `#!/usr/bin/env node` shebangs). Always use `bun run test`, never `bun test`: `bun test` starts Bun's built-in test runner instead of Vitest.

```bash
bun install               # install deps from bun.lock
bun run start             # dev server on localhost:3000
bun run build             # tsc + vite build → build/
bun run lint              # eslint + tsc type-check
bun run check-types       # tsc --noemit only
bun run format:write      # prettier auto-fix
bun run test              # vitest run (unit tests) — NOT `bun test`
bun run test:watch        # vitest in watch mode
bun run test:e2e          # playwright e2e tests (starts vite on :3100)
bun run test:e2e:ui       # playwright UI mode
```

Unit tests use Vitest (`vitest.config.ts`, node environment) and live next to the code as `src/**/*.test.ts`. Import the module under test directly (e.g. `./expense.util`) rather than via `@utils`, so the barrel does not pull in browser-only code.

E2E tests use Playwright (`playwright.config.ts`, Pixel 7 Chromium) and live in `e2e/*.spec.ts`; shared steps are in `e2e/helpers.ts`. Import `test` and `expect` from `./fixtures`, not `@playwright/test`. The fixtures stub GitHub (`githubTags`) and the receipt backend (`receiptApi`, at `http://api.test`), and block every other external host, so no test reaches the network. The config starts two Vite servers with GA disabled. Port 3100 has no Turnstile site key (project `mobile-chrome`). Port 3101 has one (project `turnstile`), and only `turnstile.spec.ts` runs there, against a fake Cloudflare script. On a new machine, run `bunx playwright install chromium` once.

Commits must follow [Conventional Commits](https://www.conventionalcommits.org/) — enforced by commitlint via husky.

## Architecture

Bill Please is a mobile-first PWA (max-width 420px) that splits restaurant bills among a group. All state is client-side; there is no backend.

### Data flow

The app opens on **`/` (Menu)**, which offers two flows and lists the bill or party in progress to continue. **Split a bill** is three pages connected by a linear flow:

1. **`/bill` (Home)** — User enters a bill title, adds items (`IBillItem`) and payers (`IPayer`) via tabbed tables. `CurrencySettings` here sets the base currency and exchange rates.
2. **`/mapping` (BillItemMapping)** — User assigns which payers split each item (`IBillItemMapping`).
3. **`/result` (Result)** — Computes per-payer expenses and shows totals, breakdown, and payment options. A display-currency `Select` appears when exchange rates exist.

**Net Settlement**, called "Split many bills" (หารหลายบิล) in the UI and tagged New, settles several bills, each paid by a different payer, in the fewest transfers:

1. **`/settlement` (Party)** — The party's title, `CurrencySettings`, a Payers tab (the payer table, friends included) and a Bills tab listing each bill with who paid it, its total and how many items are split. "Settle up" turns on when `canSettle` holds: 2 payers or more, every bill with a payer and every item split, and a rate for every bill's currency.
2. **`/settlement/bills/:billId` (SettlementBill)** — The bill's currency, who paid it (one payer, never a friend, from a searchable dropdown) and its items, with the item table and "Add from bill".
3. **`/settlement/bills/:billId/assign` (SettlementBillMapping)** — The mapping page on this bill, with the bill's steps as its header.
4. **`/settlement/result` (SettlementResult)** — The ticket layout of the Result page (`Ticket` in `@components`): the total with subtotal, service charge and VAT, the transfers, then `PayerSettlementList`, an open section per payer like `ExpenseList` with their items on each bill (S and V per item), their friends' items, their share, the bills they paid and their transfers. Each payer who gets money back has "Add how X gets paid": the shared `PaymentModal` and `PaymentDetails` (see Payment), kept per payer in `settlement.payments`. The QR has no amount, since several payers may send different amounts. It shares as an image like `/result`, and `ShareBill` names the file after the party. The UI says "payer" (คนจ่าย), never "member".

Routes are defined in `src/config/routes.tsx`; unknown paths redirect to `/`. `BackButton` goes to each page's parent in its flow (`getParentRoute`) and back in history elsewhere. E2E tests open the single bill with `page.goto('/bill')`.

### State management

Redux Toolkit + `redux-persist` (key `bp-store`, localStorage). Three slices:

- **`bill`** — title, items (`IBillItem[]`), payers (`IPayer[]`), itemMapping (`IBillItemMapping[]`). Payers support a `friend` array (sub-payers); removing a payer also cleans their friends from `itemMapping`.
- **`app`** — vatPercentage (default 7%), mainCurrency, displayCurrency, exchangeRates (`ICurrencyExchangeRate[]`). Setting `mainCurrency` resets displayCurrency and clears exchange rates. `addExchangeRate` ignores a rate for `mainCurrency`, and `CurrencySettings` closes its add rate form when the base currency changes (#71).

- **`settlement`** — the Net Settlement party: title, payers (shared by every bill) and bills (`ISettlementBill`: title, currency, `paidBy`, items, itemMapping). `payments` (optional, by payer id) keeps how each payer gets paid; `setPayerPayment` and `removePayerPayment` change it, and removing a payer drops theirs. `applyToSettlementBill` runs a `bill` slice action on one bill, and `applyToSettlementPayers` runs a payer action on the payers and every bill's mappings, so a party bill behaves like the single bill. A store saved before this slice has no `settlement` key and rehydrates with the initial state, so it needs no migration.

`RootState` and `AppDispatch` are exported from `@config`.

### Bill scope

`ItemTable`, `ItemListModal`, `PayerTable`, `PayerListModal`, `BillItemMapping`, `BillItemMappingModal` and `ItemPriceLine` read and change their bill through `useBillScope()` (`@components`), never `state.bill`. Outside a `BillScopeProvider` it is the `bill` slice with `mainCurrency`. The settlement pages provide `useSettlementBillScope(billId)`, which sends payer actions to `applyToSettlementPayers` and the rest to `applyToSettlementBill`, and gives the bill's own currency.

### Currency / exchange rates

`mainCurrency` is the bill's base currency. Users add exchange rates (1 main = N target, `ICurrencyExchangeRate`) via `CurrencySettings` on Home. All amounts are computed and stored in `mainCurrency`. On the Result page a `conversionRate` multiplier is derived from the selected `displayCurrency` (1 when it equals `mainCurrency`) and, with a `currencySymbol`, is threaded down as props through `ExpenseList` → `ExpenseItemList`, which format display values via a local `fmt` helper (`symbol + currencyFormat(amount * conversionRate)`). Supported currencies are the fixed `CURRENCIES` array in `@enums/currency.ts`; use `getCurrencySymbol(code)` for the symbol.

### Settlement calculation

`calculateSettlement` (`@utils/settlement.util.ts`) runs `calculateExpenses` on each bill, so a friend's share counts in their payer's, converts it to `mainCurrency` with `getRateToMain` (1 main = rate × target, so a bill amount is divided by the rate), and nets what each payer paid against their share. `settleBalances` then has the biggest debtor pay the biggest creditor, in cents, until one side runs out, which takes at most one transfer fewer than the payers. It also adds up the service charge and VAT in the main currency. A bill whose currency has no rate is left out and listed in `missingRates`. `getPastelColor` (`colors.util.ts`) gives the light tint and deep shade of an antd preset color, for avatars and amounts. Transfers have no paid ticks and the result has no "copy as text": both were decided against.

### Expense calculation

`calculateExpenses` (`@utils/expense.util.ts`, rendered by `ExpenseList` on the Result page) computes each payer's share by iterating `billPayers`, finding all `IBillItemMapping` entries where that payer (or their friends) are listed, then proportionally splitting item cost (price × quantity), service, and VAT across the assigned payers.

### Receipt import ("Add from bill")

`ItemTable` opens a hidden `<input type="file" accept="image/*">` and sends the photo to the sibling backend **bill-please-api** (`../bill-please-api`, Bun + Elysia) via `scanReceipt` in `@utils/receipt.util.ts`: resized to ≤1600px JPEG, `POST {VITE_APP_BILL_PLEASE_API_URL}/api/receipts/scan`. The button is disabled unless the `GET /api/receipts/status` Server-Sent Events stream is open, while its latest `status` event says `busy: true` because the server's LLM queue is full, and while it says `available: false` because the server's OCR or LLM is down (a missing `available`, from an older backend, counts as up). `useReceiptScannerStatus` (`@hooks`) keeps an `EventSource` on `getReceiptScannerStatusUrl()`; the server sends a `status` event on connect, on each queue change and when OCR or the LLM goes down or comes back. The hook closes the stream while the tab is hidden. When a stream drops, `EventSource` reconnects by itself and the hook keeps the last status for 10 s. When the server refuses the stream with an error status, or an older backend answers JSON, the hook opens a new one after 5 s. The tooltip says `home.itemList.importModal.unavailable` ("ระบบอ่านบิลไม่สามารถใช้งานได้ชั่วคราว") when the stream is down or `available` is false, and otherwise `home.itemList.importModal.busy` ("AI กำลังทำงานอย่างหนัก โปรดรอสักครู่") when busy, and the button turns back on by itself as soon as the server pushes the change. The tooltip hangs on a `TooltipTarget` wrapper, because a disabled button gets no pointer events; on phones it opens on tap. A scan that still gets the busy 503 shows the busy message, and one that gets the `scanner_unavailable` 503 shows the unavailable message.

Bill-scan analytics events (GA4 via `trackEvent`, no personal data):

| Event                        | Params                                                                                                                                                                                                                                                                    |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `receipt_scan_started`       | `file_type`, `file_size_kb`                                                                                                                                                                                                                                               |
| `receipt_scan_succeeded`     | `count`, `duration_ms`                                                                                                                                                                                                                                                    |
| `receipt_scan_failed`        | `reason` (`turnstile` client-side, or `getReceiptScanFailureReason`: `busy`, `unavailable`, `unreadable`, `rate_limited`, `turnstile_rejected`, `turnstile_unavailable`, `too_large`, `unsupported_type`, `timeout`, `network`, `server_error`, `unknown`), `duration_ms` |
| `receipt_scan_cancelled`     | `duration_ms` (the user closed the modal while scanning)                                                                                                                                                                                                                  |
| `receipt_scanner_busy_shown` | `active`, `waiting` (once each time the button turns busy)                                                                                                                                                                                                                |
| `receipt_items_imported`     | `count`, `scanned_count`                                                                                                                                                                                                                                                  |

The scan asks for `Accept: text/event-stream`, and bill-please-api streams Server-Sent Events: `progress` (`IReceiptScanProgress`: `stage` `ocr`, `queue` with `position`, or `llm` with `items`), then `result` or `error` (`{ status, code?, error }`). `scanReceipt` uses the axios XHR adapter with `responseType: 'text'`, parses `responseText` with `parseServerSentEvents` in `onDownloadProgress`, adds the `upload` stage from `onUploadProgress`, and throws a stream error as `ReceiptScanError`, which `getReceiptScanFailureReason` maps like the HTTP status. A plain JSON answer from an older backend still works. `ReceiptScanProgress` in the modal shows an image icon with a scan bar that sweeps across it and turns it into pixels, a shimmering line for the current step and the time since the scan started. The animation is CSS keyframes copied from the 21st.dev `analyzing-image` loader. The modal hides its add button while scanning, and it keys `ReceiptScanProgress` by scan because a closed antd Modal keeps its children mounted, which would carry the old timer into the next scan. The step line says "Reading receipt image" for `upload` and `ocr`, "Extracting items" for `queue` and `llm` before the first item, then "Found N items". Playwright's `route.fulfill` can't stream, so e2e only checks a whole SSE body. The status mock answers one `status` event with `retry: 500`, so `EventSource` reconnects and picks up `setBusy` / `setHealthy` / `setAvailable` changes.

The backend's busy 503, or busy error event, has `code: 'scanner_busy'`, and its 503 for a down OCR or LLM has `code: 'scanner_unavailable'`; any other 503 is the Turnstile siteverify one. The response (`IReceiptScanResult`, per-item `servicePercentage` / `vatPercentage`) is sanitized by `normalizeReceiptItems`, converted by `receiptItemToBillItem` (`@utils/bill.util.ts`, shares `calculateService` / `calculateVat` with `ItemListModal`), previewed in `ReceiptImportModal`, then appended with the `addItems` action. Keep `src/interfaces/receipt.ts` in sync with the backend's zod schema.

Scans are gated by Cloudflare Turnstile: `useTurnstile` (`@hooks`) runs an invisible check when `ItemTable` mounts (a managed challenge, if any, shows under the buttons). The hook exposes `status` (`verifying` / `interactive` / `passed` / `failed`): while verifying, `TurnstileVerifying` shows an animated placeholder in the button slot, and the "Add from bill" button fades in only on `passed`. On `failed` neither shows. Each scan takes the current single-use token via `getToken()`. When there is none (used or expired), it runs a new challenge and waits. Nothing runs in the background (`refresh-expired: 'never'`, `retry: 'never'`), so a challenge that needs a tap only shows right after the user picks a photo, and `isWidgetVisible` hides the container except while Cloudflare wants a tap (it otherwise leaves a "Success!" box behind). The widget uses `theme: 'light'`. `scanReceipt` sends the token as the `cf-turnstile-response` form field. With `VITE_APP_TURNSTILE_SITE_KEY` unset the check is skipped and the button always shows.

### Payment methods

Both results use the same payment components in `@components/payment`. `PaymentDetails` shows an "Add how you get paid" button, or the saved `IPayment` (a PromptPay ID or a bank account, digits only) as a PromptPay QR or a bank and account number with a copy button, with Change and Remove. `PaymentModal` adds or changes it, with a PromptPay or Bank account switch. A PromptPay ID must have 10 (phone), 13 (national ID) or 15 (e-wallet) digits, the lengths `promptpay-qr` tells apart. `ShareBill` leaves `.payment-action` (add, change, remove) out of the image. `Payment` on the Result page keeps one `IPayment` on the device under the localStorage key `payment`; it moves the old form's `promptPayId` or `bankAccount` keys over once (PromptPay first) and deletes them. Net Settlement keeps one per payer in its slice. Analytics sends `payment_saved` and `payment_removed` with the mode and method. Banks come from `src/config/banks.json`: each has an `id`, a Bank of Thailand `code`, `name` per language, an `icon` (logos are in `public/banks/{id}.png`, taken from the ISC-licensed `thai-banks-logo` package, except CLICX's and SMED's, which are their App Store icons, and precached by the PWA), a fallback badge `color`, and `minDigits` / `maxDigits`. Every bank shares `accountNumberMask` (`XXX-X-XXXXX-XXXXXXX`, each `X` one digit), so the box takes digits only and stops at 19 characters. `@utils/bank.util.ts` formats the number into the mask, and `isValidAccountNumber` checks the digit count against the bank's range. The form checks the number on blur and again when the bank changes, and shows `numberFormatError`. Analytics never gets the PromptPay ID or the account number.

### Accessibility

An element that acts as a button but isn't one, such as an antd `Card` or `Tag`, spreads `buttonProps(onPress)` from `@utils` to get a button role, a Tab stop and Enter and Space keys. A toggle also sets `aria-pressed`. Underlined text links that do something are `TextButton` from `@components`. Give every icon-only button an `aria-label`. `src/i18n.ts` keeps `<html lang>` in step with the app language. `e2e/a11y.spec.ts` runs axe against WCAG 2.1 A and AA, with `color-contrast` and `meta-viewport` off until the theme's grey text and the footer pass contrast and the inputs are 16px, so `maximum-scale=1` can leave `index.html`. E2E tests find mapping cards with `mappingCard` and payer toggles with `payerToggle` by role.

### Theming

`src/config/theme.ts` (`@config`) holds the app themes: `default`, `loy-krathong`, `christmas`, `new-year`, `chinese-new-year`, `songkran` and `halloween` (colors from the Dracula palette). `resolveAppTheme` picks one from a `?theme=` URL parameter, then the `bp-theme` cookie, then `default`, and `main.tsx` calls `applyAppTheme` before the first render. That sets `data-theme` on `<html>`, the browser bar color and CSS variables (`--app-primary`, `--app-background`, `--app-primary-tint`, `--app-primary-shimmer`, `--app-logo`, `--app-ai-gradient-1..3`). Styled components use those variables instead of hard-coded teal, and antd's `colorPrimary` comes from `APP_THEME_COLORS[getAppTheme()]`. The theme is fixed for the visit.

The `app-theme` Vercel flag (a string flag with one variant per theme) picks the theme in production. `middleware.ts` is Vercel Routing Middleware. It evaluates the flag with `@vercel/flags-core`, using the project's OIDC token, and sets the `bp-theme` cookie on page loads and on `GET /api/theme`. When evaluation fails it leaves the cookie alone. The service worker answers page loads from its cache after the first visit, so production builds call `refreshAppTheme()` after the first render, and a flag change shows on the visit after that. Vite doesn't run the middleware, so locally use `?theme=`.

Each seasonal theme gets decorations from `src/components/theme-decorations/`, mapped per theme in `ThemeDecorations.tsx`: `ThemeSky` (behind `MainWrapper`: `Particles` of snow, rising lanterns, confetti, gold glints, water drops or bats, and `GoldLattice` for Chinese New Year), `ThemeLogoDecoration` (`SantaHat`, `PartyHat`, `WitchHat` or `FullMoon` on the logo) and `ThemeCardDecoration` (on `BillCard`: a `Garland` of lights (Halloween passes its own bulb colors) or bunting, `RiverKrathong` waves with a floating krathong for Loy Krathong, or the Chinese New Year `RedEnvelope` gold frame and 福 seal). The Result page's ticket passes `part="top"` and `part="bottom"`, and adds `getCardOverhang()` above the card so the share image keeps the seal. Particles hide and garlands stop moving under `prefers-reduced-motion`. A new theme needs a name in `APP_THEMES`, its colors in `APP_THEME_COLORS` and, optionally, entries in the three maps.

### Path aliases

Defined in `tsconfig.json` and resolved by `vite-tsconfig-paths`:

| Alias         | Path             |
| ------------- | ---------------- |
| `@components` | `src/components` |
| `@config`     | `src/config`     |
| `@interfaces` | `src/interfaces` |
| `@enums`      | `src/enums`      |
| `@hooks`      | `src/hooks`      |
| `@slices`     | `src/slices`     |
| `@utils`      | `src/utils`      |
| `@views`      | `src/views`      |

### i18n

Translations are loaded at runtime via `i18next-http-backend` from `/public/locales/{lang}/translation.json`. Supported languages: `en`, `th`. Fallback is `en`.

### Key libraries

- **UI**: Ant Design 5 + styled-components (layout/custom styles)
- **Routing**: React Router v6
- **Data fetching**: TanStack Query (used for GitHub version check only)
- **Share**: `modern-screenshot` captures `#bill-ref-element` for the share sheet
- **Payment**: `promptpay-qr` for Thai PromptPay QR generation
- **Analytics**: `react-ga4` initialized with `VITE_APP_GA_MEASUREMENT_ID` env var
