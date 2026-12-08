import { IBillItem } from './bill-item';
import { IBillItemMapping } from './bill-item-mapping';
import { IPayer } from './payer';
import { IPayment } from './payment';

/** One bill of a party. One payer paid all of it */
export interface ISettlementBill {
  id: string;
  title: string;
  /** The currency of the bill's prices. Settling converts it to the main currency */
  currency: string;
  /** The id of the payer who paid the bill. A friend can't pay a bill */
  paidBy?: string;
  items: IBillItem[];
  itemMapping: IBillItemMapping[];
}

/** A group of payers and the bills they share */
export interface ISettlementState {
  title: string;
  /** Every bill shares these payers. A payer can bring friends, as in a single bill */
  payers: IPayer[];
  bills: ISettlementBill[];
  /**
   * Each payer's PromptPay ID or bank account, by payer id. A party saved
   * before payments existed has none, so it is optional.
   */
  payments?: Record<string, IPayment>;
}

/** One payer's totals across every bill, in the main currency */
export interface ISettlementBalance {
  payerId: string;
  /** The total of the bills this payer paid */
  paid: number;
  /** The payer's items and their friends' items on every bill */
  share: number;
  /** paid minus share. Above 0 the payer gets money back, below 0 they owe */
  net: number;
}

/** One transfer from a payer who owes to a payer who gets money back */
export interface ISettlementTransfer {
  fromPayerId: string;
  toPayerId: string;
  /** In the main currency */
  amount: number;
}

export interface ISettlementResult {
  balances: ISettlementBalance[];
  transfers: ISettlementTransfer[];
  /** Every bill, in the main currency */
  total: number;
  /** The service charge of every bill, in the main currency */
  service: number;
  /** The VAT of every bill, in the main currency */
  vat: number;
  /** The bill currencies that have no exchange rate to the main currency */
  missingRates: string[];
}
