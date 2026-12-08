# Backlog

Planned work and feature ideas for Bill Please. When an idea ships, move it to [CHANGELOG.md](./CHANGELOG.md) and delete it here.

Each idea states the problem, a rough proposal, and the code it would change. Proposals are starting points, not specs.

Every item has a status and a size. The status is idea, exploring, in progress, parked, or done. Size S fits in an evening, M fits in a weekend, and L needs design or backend work.

## Now

### 1. Net Settlement

In progress, size L. Built on `feature/net-settlement` from the [mockups](https://claude.ai/artifact/1Vdh3dSXu34rZMYGhrA6Gs). Not built yet: the per-payer totals strip under the split items, and a PromptPay QR with the transfer amount, since `PromptPayQRCode` has no amount and saves one ID per device.

On a trip or a day out, a group runs up several bills, such as a hotel, a shop and a taxi, and a different person pays each one. Payer 1 pays bill A and Payer 2 pays bill B, but Payers 1 to 5 all share items on both. Today each bill is split on its own, so everyone pays back every bill's payer, and money goes both ways between the same two people.

Net Settlement is an advanced mode, chosen from a new menu on the home page. The group adds payers once, then adds bills. For each bill they record who paid it and map each item to the payers who share it, with the same shares and weights as the current mapping page. The app then adds up, for each payer, what they paid minus their share of every bill. It settles those balances in as few transfers as it can: the biggest debtor pays the biggest creditor, and so on until everyone is at zero. That takes at most one transfer fewer than the number of payers.

Example from the mockups: 5 friends, Earth's friend Fah, and 3 bills (a beach day, a night market and an airport bus). Ann paid ฿1,070, Bank ฿675 and Cake ¥1,250, which is ฿300 at ¥1 = ฿0.24, so ฿2,045 in all. Fah's ฿90 counts in Earth's share. The balances come to Ann +693, Bank +258, Cake −77, Dew −342 and Earth −532. Four transfers settle it (Earth → Ann ฿532, Dew → Bank ฿258, Dew → Ann ฿84, Cake → Ann ฿77), where paying back each bill on its own takes 12.

Routes in the mockups:

| Route                          | Screen                                                                                                             |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| `/`                            | Home menu: "Split a bill" (the current flow) or "Net Settlement" (Advanced), and the bill or party in progress     |
| `/settlement`                  | Party: name, payers, the list of bills with who paid and how many items are mapped, the trip total and "Settle up" |
| `/settlement/bills/:id`        | One bill, step 1: who paid the bill, and its items, with "Add from bill"                                           |
| `/settlement/bills/:id/assign` | One bill, step 2: split items, choosing who pays for each item with weights, and each payer's share of this bill   |
| `/settlement/result`           | The transfers, then each payer's items, share, paid bills and transfers, and share as an image                     |
| `/settlement/result` (sheet)   | Pay one transfer: how the amount adds up across bills, and the creditor's PromptPay QR or bank account             |

Decisions:

1. A party is its own state, next to the current single bill. Each bill in it can reuse `IBillState` and add `paidBy`.
2. One payer per bill.
3. All bills share the party's payers.
4. Payers can bring friends, as in the current split. A friend's share counts in their payer's balance, so when Payer B owes ฿100 and B's friend B-1 owes ฿50, Payer B owes ฿150. Transfers are only between payers.
5. "Add from bill" scans receipts on each bill, with a Turnstile check each time, as on Home.
6. No paid ticks on transfers.
7. Each bill keeps its own currency. Balances and transfers convert to the main currency with the rates in `CurrencySettings`.
8. The result shares as an image, like the current Result page. There is no "copy as text".

It adds routes in `src/config/routes.tsx`, views under `src/views/settlement`, a `settlement` slice with a redux-persist migration in `src/config/migrations.ts`, and a settlement function in `@utils` with Vitest tests next to `expense.util.test.ts`. It reuses `calculateExpenses` for each bill's shares, which already adds friends into their payer's total, plus `BillItemMappingModal`, `ReceiptImportModal`, `Payment`, `CurrencySettings` and `ShareBill`, and changes Home to show the new menu.
