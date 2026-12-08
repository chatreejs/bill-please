import {
  ICurrencyExchangeRate,
  IPayer,
  ISettlementBalance,
  ISettlementBill,
  ISettlementResult,
  ISettlementTransfer,
} from '@interfaces';
import { calculateExpenses, getBillItemTotal } from './expense.util';

/**
 * How much one unit of `currency` is in the main currency. Currency settings
 * store rates as 1 main = rate × target, so this is 1 / rate. Undefined when
 * there is no rate.
 */
export const getRateToMain = (
  currency: string,
  mainCurrency: string,
  exchangeRates: ICurrencyExchangeRate[],
): number | undefined => {
  if (currency === mainCurrency) return 1;
  const rate = exchangeRates.find((r) => r.currency === currency)?.rate;
  return rate && rate > 0 ? 1 / rate : undefined;
};

/** The bill's total with service charge and VAT, in the bill's currency */
export const getSettlementBillTotal = (bill: ISettlementBill): number =>
  bill.items.reduce((sum, item) => sum + getBillItemTotal(item), 0);

/** How many items have at least one person on them */
export const countSplitItems = (bill: ISettlementBill): number =>
  bill.items.filter((item) =>
    bill.itemMapping.some(
      (mapping) => mapping.itemId === item.id && mapping.shares.length > 0,
    ),
  ).length;

/** A bill is ready to settle when it has a payer and items, and every item is split */
export const isSettlementBillReady = (bill: ISettlementBill): boolean =>
  !!bill.paidBy &&
  bill.items.length > 0 &&
  countSplitItems(bill) === bill.items.length;

/**
 * A party can settle when it has 2 payers or more and at least one bill,
 * every bill is ready, and every bill's currency has a rate.
 */
export const canSettle = (
  payers: IPayer[],
  bills: ISettlementBill[],
  missingRates: string[],
): boolean =>
  payers.length >= 2 &&
  bills.length > 0 &&
  bills.every(isSettlementBillReady) &&
  missingRates.length === 0;

const toCents = (amount: number) => Math.round(amount * 100);

/**
 * The transfers that bring every balance to zero. The payer who owes the most
 * pays the payer who gets back the most, until one of them reaches zero, and
 * this repeats. Each transfer clears at least one payer, so there are at most
 * as many transfers as payers minus one. Amounts are in cents, so a balance
 * can stay off by a cent.
 */
export const settleBalances = (
  balances: Pick<ISettlementBalance, 'payerId' | 'net'>[],
): ISettlementTransfer[] => {
  const creditors = balances
    .map((b) => ({ payerId: b.payerId, cents: toCents(b.net) }))
    .filter((b) => b.cents > 0);
  const debtors = balances
    .map((b) => ({ payerId: b.payerId, cents: -toCents(b.net) }))
    .filter((b) => b.cents > 0);

  const transfers: ISettlementTransfer[] = [];
  // The sort is stable, so payers with equal amounts keep their order
  const byCents = (a: { cents: number }, b: { cents: number }) =>
    b.cents - a.cents;
  while (creditors.length > 0 && debtors.length > 0) {
    creditors.sort(byCents);
    debtors.sort(byCents);
    const creditor = creditors[0];
    const debtor = debtors[0];
    const cents = Math.min(creditor.cents, debtor.cents);
    transfers.push({
      fromPayerId: debtor.payerId,
      toPayerId: creditor.payerId,
      amount: cents / 100,
    });
    creditor.cents -= cents;
    debtor.cents -= cents;
    if (creditor.cents === 0) creditors.shift();
    if (debtor.cents === 0) debtors.shift();
  }
  return transfers;
};

/**
 * Settle a party in the main currency. Each payer's share counts their
 * friends' items, and their net is what they paid minus that share. The
 * result skips a bill whose currency has no rate and lists the currency in
 * `missingRates`.
 */
export const calculateSettlement = (
  payers: IPayer[],
  bills: ISettlementBill[],
  mainCurrency: string,
  exchangeRates: ICurrencyExchangeRate[],
): ISettlementResult => {
  const missingRates = new Set<string>();
  const balances: ISettlementBalance[] = payers.map((payer) => ({
    payerId: payer.id,
    paid: 0,
    share: 0,
    net: 0,
  }));
  let total = 0;
  let service = 0;
  let vat = 0;

  bills.forEach((bill) => {
    const rate = getRateToMain(bill.currency, mainCurrency, exchangeRates);
    if (rate === undefined) {
      missingRates.add(bill.currency);
      return;
    }
    const billTotal = getSettlementBillTotal(bill) * rate;
    total += billTotal;
    bill.items.forEach((item) => {
      service += (item.service ?? 0) * rate;
      vat += (item.vat ?? 0) * rate;
    });

    calculateExpenses(payers, bill.items, bill.itemMapping).forEach(
      (expense) => {
        const balance = balances.find((b) => b.payerId === expense.payerId);
        if (balance) balance.share += expense.total * rate;
      },
    );

    const payer = balances.find((b) => b.payerId === bill.paidBy);
    if (payer) payer.paid += billTotal;
  });

  balances.forEach((balance) => {
    balance.net = balance.paid - balance.share;
  });

  return {
    balances,
    transfers: settleBalances(balances),
    total,
    service,
    vat,
    missingRates: [...missingRates],
  };
};
