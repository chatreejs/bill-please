import { describe, expect, it } from 'vitest';

import { ISettlementState } from '@interfaces';
import { addItem, addBillItemMapping, removePayer } from './BillSlice';
import settlementReducer, {
  addSettlementBill,
  applyToSettlementBill,
  applyToSettlementPayers,
  editSettlementBill,
  removePayerPayment,
  removeSettlementBill,
  resetSettlement,
  setPayerPayment,
} from './SettlementSlice';

const state = (): ISettlementState => ({
  title: 'Trip',
  payers: [
    { id: 'a', name: 'Ann', friend: [{ id: 'f', name: 'Fah' }] },
    { id: 'b', name: 'Bank' },
  ],
  bills: [
    {
      id: 'one',
      title: 'Hotel',
      currency: 'THB',
      paidBy: 'a',
      items: [],
      itemMapping: [
        {
          itemId: 'room',
          shares: [
            { payerId: 'a', weight: 1 },
            { payerId: 'f', weight: 1 },
            { payerId: 'b', weight: 2 },
          ],
        },
      ],
    },
    {
      id: 'two',
      title: 'Taxi',
      currency: 'JPY',
      paidBy: 'b',
      items: [],
      itemMapping: [
        {
          itemId: 'ride',
          shares: [
            { payerId: 'a', weight: 1 },
            { payerId: 'b', weight: 1 },
          ],
        },
      ],
    },
  ],
});

describe('settlement slice', () => {
  it('adds a bill with no items', () => {
    const next = settlementReducer(
      state(),
      addSettlementBill({ id: 'three', title: 'Shop', currency: 'THB' }),
    );
    expect(next.bills[2]).toEqual({
      id: 'three',
      title: 'Shop',
      currency: 'THB',
      items: [],
      itemMapping: [],
    });
  });

  it('sets who paid a bill', () => {
    const next = settlementReducer(
      state(),
      editSettlementBill({ id: 'one', paidBy: 'b' }),
    );
    expect(next.bills[0].paidBy).toBe('b');
  });

  it('removes a bill', () => {
    const next = settlementReducer(state(), removeSettlementBill('one'));
    expect(next.bills.map((bill) => bill.id)).toEqual(['two']);
  });

  it('runs item and mapping actions on one bill only', () => {
    let next = settlementReducer(
      state(),
      applyToSettlementBill({
        billId: 'two',
        action: addItem({
          id: 'tip',
          name: 'Tip',
          quantity: 1,
          price: 100,
          service: 0,
          servicePercentage: 0,
          vat: 0,
          vatPercentage: 0,
        }),
      }),
    );
    next = settlementReducer(
      next,
      applyToSettlementBill({
        billId: 'two',
        action: addBillItemMapping({
          itemId: 'tip',
          shares: [{ payerId: 'b', weight: 1 }],
        }),
      }),
    );
    expect(next.bills[0].items).toEqual([]);
    expect(next.bills[1].items).toHaveLength(1);
    expect(next.bills[1].items[0].total).toBe(100);
    expect(next.bills[1].itemMapping).toHaveLength(2);
  });

  it('takes a removed payer and their friends off every bill', () => {
    const next = settlementReducer(
      state(),
      applyToSettlementPayers(removePayer('a')),
    );
    expect(next.payers.map((payer) => payer.id)).toEqual(['b']);
    // Bank is alone on both items now, so the weight goes back to 1
    expect(next.bills[0].itemMapping[0].shares).toEqual([
      { payerId: 'b', weight: 1 },
    ]);
    expect(next.bills[1].itemMapping[0].shares).toEqual([
      { payerId: 'b', weight: 1 },
    ]);
  });

  it('clears who paid a bill when that payer leaves', () => {
    const next = settlementReducer(
      state(),
      applyToSettlementPayers(removePayer('a')),
    );
    expect(next.bills[0].paidBy).toBeUndefined();
    expect(next.bills[1].paidBy).toBe('b');
  });

  it("keeps each payer's payment details", () => {
    let next = settlementReducer(
      state(),
      setPayerPayment({
        payerId: 'a',
        payment: { method: 'promptpay', promptPayId: '0812345678' },
      }),
    );
    next = settlementReducer(
      next,
      setPayerPayment({
        payerId: 'b',
        payment: { method: 'bank', bankId: 'kbank', accountNumber: '1' },
      }),
    );
    expect(Object.keys(next.payments!)).toEqual(['a', 'b']);
    next = settlementReducer(next, removePayerPayment('b'));
    expect(next.payments).toEqual({
      a: { method: 'promptpay', promptPayId: '0812345678' },
    });
  });

  it("drops a removed payer's payment details", () => {
    const withPayment = settlementReducer(
      state(),
      setPayerPayment({
        payerId: 'a',
        payment: { method: 'promptpay', promptPayId: '0812345678' },
      }),
    );
    const next = settlementReducer(
      withPayment,
      applyToSettlementPayers(removePayer('a')),
    );
    expect(next.payments).toEqual({});
    expect(settlementReducer(withPayment, resetSettlement()).payments).toBe(
      undefined,
    );
  });
});
