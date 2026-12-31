# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.12.0] - 2026-12-31

### Added

- Split many bills, tagged New: settle several bills, each paid by a different payer, in the fewest transfers:
  - Add the group's payers once, then add each bill with who paid it, its currency and its items, and split the items as in a single bill
  - Each bill can have its own currency, and the totals convert to the main currency with the rates in currency settings
  - The result shows the total with service charge and VAT, the transfers that settle everyone, and each payer's items, share, bills paid and transfers
  - A payer who gets money back can add a PromptPay ID or a bank account, and the shared bill image shows it
- The app opens on a menu to pick Split a bill or Split many bills, and to continue the bill or the group in progress
- "Add Discount" button on the items tab: enter a name and a positive amount, and the app takes it off the bill
- The items and payers tabs show how many there are, as in "Items (3)" and "Payers (4)"
- Debug Info shows whether the bill-please-api service is up, with its latency and the time of the last check, updated every 5 seconds

### Changed

- The result page has one "Add how you get paid" button, which opens a form for a PromptPay ID or a bank account, with Change and Remove once saved:
  - A PromptPay ID must have 10 digits (phone), 13 (Thai National ID) or 15 (e-wallet)
  - A PromptPay ID or bank account saved by the old form shows as before
- The item price takes positive numbers only, and an item that already has a negative price opens as a discount
- Split a bill moved to `/bill`

### Fixed

- The shared or downloaded bill image shows the ticket's thin dashed line in Safari, instead of thick grey bars
- Page views reach Google Analytics again, after none were recorded since 0.10.0

## [0.11.2] - 2026-11-23

### Added

- Seasonal app themes: Loy Krathong, Christmas, New Year, Chinese New Year, Songkran and Halloween ([#76](https://github.com/chatreejs/bill-please/pull/76)):
  - Each theme sets its own main color, page background, browser bar color, logo color and "Add from bill" button gradient
  - Particles drift behind the app: rising lanterns, snow, confetti, gold glints, water drops or bats
  - The logo wears an accessory: a Santa hat, a party hat, a witch hat or a full moon
  - The bill card gets string lights, bunting, a red envelope frame with a 福 seal, or waves with a floating krathong, and the shared bill image keeps them
  - Particles hide and lights stop moving when the phone asks for reduced motion
  - The Halloween theme uses colors from the Dracula palette
- The theme changes without a new release, through the `app-theme` Vercel flag, and shows on the visit after a change

### Changed

- Upgrade dependencies:
  - @vercel/flags-core: added at 1.11.0
  - @vercel/functions: added at 3.11.3

## [0.11.1] - 2026-11-13

### Changed

- Closing the "Add from bill" window during a scan now stops the scan on the server too, so it no longer keeps reading a receipt nobody will use
- Bump GitHub Actions:
  - actions/setup-node: 6 → 7
  - actions/upload-artifact: 5 → 7
- Upgrade dependencies:
  - i18next-http-backend: 4.0.2 → 4.0.10

### Fixed

- The Cloudflare "Verify you are human" box no longer appears under the "Add from bill" button while you aren't scanning, such as after leaving the app open or coming back to it:
  - The check runs again only when you pick a photo, and asks for a tap only then
  - The "Success!" box disappears after you tap the check
  - The box uses the light theme even when the phone is in dark mode
  - When a check fails during a scan, the error shows at once instead of after 60 seconds, and the button stays so you can try again

## [0.11.0] - 2026-11-06

### Added

- Add items from a receipt photo with the "Add from bill" button on the items tab:
  - Take or pick a photo, and the bill-please-mcp service reads each item's name, price, quantity, service charge and VAT
  - Review the scanned items in a preview and choose which ones to add to the bill
  - While scanning, an animated image shows the current step ("Reading receipt image", "Extracting items", "Found N items") and the time since the scan started
  - The button is disabled, with a tooltip saying why, while the scanning service is unreachable, down or busy, and turns back on by itself as soon as the service is ready
  - The button has a gradient sparkle style
- Cloudflare Turnstile bot check before receipt scanning:
  - Runs in the background when the items tab opens, and asks for a click only when Cloudflare needs one
  - The "Add from bill" button appears once the check passes
- Split an item unevenly between payers:
  - In the payer popup, set each person's count or ratio with − and + buttons
  - A note says whether the numbers add up to the item's quantity or work as a ratio, and the popup shows the item's total with service charge and VAT
  - The mapping page shows ×N next to a payer whose share is above 1
  - Bills saved before this version split equally as before
- Bank account as a payment method on the result page:
  - Pick a Thai bank, including CLICX, ICBC (Thai), TCRB and SME D Bank, and enter the account number
  - The account number box takes digits only, formats them as XXX-X-XXXXX-XXXXXXX and checks the digit count for the chosen bank
  - The account is saved on the device for next time
- Link previews in LINE, Facebook, X and Discord, with a description and preview image
- Anonymous analytics for receipt scans: the outcome, the failure reason, the duration and how often the scanner is busy (no photos or bill contents are sent)

### Changed

- The PromptPay ID box opens the number keypad and takes digits only, up to 15
- Ask "how do you want to get paid" instead of naming the payment method
- Reword the Thai message shown when bill scanning is unavailable
- Screen reader and keyboard support:
  - The item cards on the mapping page and the payers in the payer popup work with Tab, Enter and Space, and a screen reader says whether each payer is selected
  - The back button and the button that deletes a friend have names a screen reader can read
  - The "change" links on the result page, the PromptPay logo and the language switcher are buttons that the keyboard can reach
  - The page language follows the app language, so a screen reader reads Thai text with a Thai voice
- Mention Cloudflare Turnstile in the privacy policy
- Upgrade dependencies:
  - eslint: 9.9.0 → 9.39.5
  - typescript-eslint: 7.18.0 → 8.72.1
  - eslint-plugin-react-hooks: 4.6.2 → 5.2.0
  - @types/react-dom: 18.3.5 → 19.3.0
  - fast-uri: 3.1.8 → 3.1.9
  - follow-redirects: 1.16.0 → 1.16.1

### Fixed

- Pre-release builds (e.g. 0.11.0-beta.1) never offered the final release in the update prompt
- A payer left alone on an item kept showing a leftover ×N share
- The shared bill image had blank space where the hidden copy and change buttons were
- An exchange rate form left open while the base currency changed could save a rate like "1 JPY = 10 JPY", and such rates are now removed ([#71](https://github.com/chatreejs/bill-please/issues/71))

## [0.10.1] - 2026-10-11

### Changed

- Show the current and latest version in the update prompt title
- Show the "Buy me a coffee" Ko-fi button only on the result page

### Fixed

- Update prompt not appearing for new releases, because the latest version was read from the wrong GitHub tag (e.g. v0.9.1 instead of v0.10.0)

## [0.10.0] - 2026-10-10

### Added

- Anonymous usage analytics to help improve the app (no bill titles, item or payer names, or PromptPay IDs are sent):
  - Track progress through the bill flow and feature usage (items, payers, mapping, currency, payment, sharing, language, PWA install and updates)
  - Report app errors and form validation failures
- Hidden debug info modal, opened by tapping the Bill Please logo 10 times quickly:
  - Shows app version, build number, environment, device, OS, browser, screen size, language and timezone
  - Copy button to paste the details into a bug report

### Changed

- Record a page view on every page instead of only the home page
- Rename share and download analytics events to the standard GA4 names
- Upgrade dependencies:
  - react-router-dom: 6.30.0 → 7.18.4
  - i18next-http-backend: 3.0.6 → 4.0.2
  - @babel/core: 7.26.9 → 7.29.7
  - @babel/plugin-transform-modules-systemjs: 7.25.9 → 7.29.8
  - browserslist: 4.24.4 → 4.29.0
  - workbox-build: 7.3.0 → 7.4.1
  - serialize-javascript: 6.0.2 → 7.1.2
  - js-yaml: 4.1.0 → 4.3.2
  - nanoid: 3.3.8 → 3.3.19
  - fast-uri: 3.0.6 → 3.1.8
  - flatted: 3.3.3 → 3.4.4
  - picomatch: 2.3.1 → 2.3.2, 4.0.3 → 4.0.7
  - minimatch: 3.1.2 → 3.1.5
  - brace-expansion: 1.1.11 → 1.1.21
  - source-map-js: 1.2.1 → 1.2.2

## [0.9.1] - 2026-09-19

### Added

- "Buy me a coffee" Ko-fi button in the footer

### Changed

- Upgrade dependencies:
  - browserslist: 4.24.4 → 4.28.9

### Fixed

- Backfill the default currency for users created before v0.9.0

## [0.9.0] - 2026-09-01

### Added

- Currency and exchange rate support:
  - Set a base currency for the bill
  - Add per-bill exchange rates and switch the display currency on the result page
- Terms of Service page (`/tos`), available in English and Thai and linked from the footer
- Privacy Policy page (`/privacy`), available in English and Thai and linked from the footer

### Changed

- Refine UX writing across the mapping and result pages
- Bump GitHub Actions:
  - actions/checkout: 6 → 7
- Upgrade dependencies:
  - axios: 1.15.0 → 1.18.0
  - vite: 6.4.2 → 6.4.3
  - js-yaml: 4.1.1 → 4.3.2
  - nanoid: 3.3.8 → 3.3.18
  - fast-uri: 3.0.6 → 3.1.6
  - form-data: 4.0.5 → 4.0.6
  - @babel/core: 7.26.9 → 7.29.7
  - i18next-http-backend: 3.0.2 → 3.0.5

## [0.8.0] - 2026-04-21

### Added

- Add bill summary
- Add item quantity to mapping page
- Add react query hook

### Changed

- Update service charge and VAT input style
- Update store key
- Upgrade dependencies:
  - axios: 1.12.0 → 1.15.0
  - vite: 6.4.1 → 6.4.2
  - lodash: 4.17.21 → 4.18.1
  - flatted: 3.3.3 → 3.4.2
  - follow-redirects: 1.15.9 → 1.16.0

### Fixed

- Fix version checking logic

## [0.7.3] - 2025-11-30

### Changed

- Upgrade dependencies:
  - axios: 1.8.2 → 1.12.0 ([#24](https://github.com/chatreejs/bill-please/pull/24))
  - vite: 6.2.7 → 6.4.1
  - js-yaml: 4.1.0 → 4.1.1
  - form-data: 4.0.2 → 4.0.4 ([#21](https://github.com/chatreejs/bill-please/pull/21))
- Bump GitHub Actions:
  - actions/checkout: 4 → 6
  - github/codeql-action: 3 → 4

### Fixed

- Update setup instructions to reflect correct project name

### Added

- Add CodeQL badge to documentation

## [0.7.2] - 2025-06-11

### Added

- Add remark text for service charge and VAT.
- Add vercel speed insights.

### Fixed

- Fix payer and price not display correctly

### Changed

- Item quantity in result page is divided by payer count.

## [0.7.1] - 2025-03-06

### Changed

- Upgrade dependencies: react, react-dom, vite-tsconfig-paths

## [0.7.0] - 2025-03-06

### Added

- Check for update mechanism.

## [0.6.0] - 2025-03-06

### Added

- Clear bill button

### Changed

- Upgrade dependencies: vite, @fontsource, vite-plugin-pwa, i18n

## [0.5.1] - 2025-01-16

### Added

- English translation.
- Thai translation.

### Fixed

- Fix missing service charge, VAT, and subtotal in the receipt.
- Fix item mapping label missing when de-select all payer.

## [0.5.0] - 2025-01-16

### Added

- Service charge calculation for each item.
- VAT calculation for each item.
- Total amount calculation for each item.
- Display service charge, VAT, and total amount for each item.

## [0.4.5] - 2024-09-09

**Full Changelog**: https://github.com/chatreejs/bill-please/commits/v0.4.5

[0.12.0]: https://github.com/chatreejs/bill-please/compare/v0.11.2...v0.12.0
[0.11.2]: https://github.com/chatreejs/bill-please/compare/v0.11.1...v0.11.2
[0.11.1]: https://github.com/chatreejs/bill-please/compare/v0.11.0...v0.11.1
[0.11.0]: https://github.com/chatreejs/bill-please/compare/v0.10.1...v0.11.0
[0.10.1]: https://github.com/chatreejs/bill-please/compare/v0.10.0...v0.10.1
[0.10.0]: https://github.com/chatreejs/bill-please/compare/v0.9.1...v0.10.0
[0.9.1]: https://github.com/chatreejs/bill-please/compare/v0.9.0...v0.9.1
[0.9.0]: https://github.com/chatreejs/bill-please/compare/v0.8.0...v0.9.0
[0.8.0]: https://github.com/chatreejs/bill-please/compare/v0.7.3...v0.8.0
[0.7.3]: https://github.com/chatreejs/bill-please/compare/v0.7.2...v0.7.3
[0.7.2]: https://github.com/chatreejs/bill-please/compare/v0.7.1...v0.7.2
[0.7.1]: https://github.com/chatreejs/bill-please/compare/v0.7.0...v0.7.1
[0.7.0]: https://github.com/chatreejs/bill-please/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/chatreejs/bill-please/compare/v0.5.1...v0.6.0
[0.5.1]: https://github.com/chatreejs/bill-please/compare/v0.5.0...v0.5.1
[0.5.0]: https://github.com/chatreejs/bill-please/compare/v0.4.5...v0.5.0
[0.4.5]: https://github.com/chatreejs/bill-please/releases/tag/v0.4.5
