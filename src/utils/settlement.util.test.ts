import { describe, expect, it } from 'vitest';

import {
  IBillItem,
  IBillItemMapping,
  IPayer,
  ISettlementBill,
} from '@interfaces';
import {
  calculateSettlement,
  canSettle,
  getRateToMain,
  isSettlementBillReady,
  settleBalances,
} from './settlement.util';

const item = (id: string, price: number, quantity = 1): IBillItem => ({
  id,
  name: id,
  price,
  quantity,
  service: 0,
  servicePercentage: 0,
  vat: 0,
  vatPercentage: 0,
  total: price * quantity,
});

const map = (itemId: string, ...payerIds: string[]): IBillItemMapping => ({
  itemId,
  shares: payerIds.map((payerId) => ({ payerId, weight: 1 })),
});

const payers: IPayer[] = [
  { id: 'ann', name: 'Ann' },
  { id: 'bank', name: 'Bank' },
  { id: 'cake', name: 'Cake' },
  { id: 'dew', name: 'Dew' },
  { id: 'earth', name: 'Earth', friend: [{ id: 'fah', name: 'Fah' }] },
];
const everyone = ['ann', 'bank', 'cake', 'dew', 'earth'];

// The sample trip from the mockups
const beachDay: ISettlementBill = {
  id: 'a',
  title: 'Beach day',
  currency: 'THB',
  paidBy: 'ann',
  items: [
    item('sunscreen', 120, 2),
    item('chairs', 220),
    item('snorkel', 150),
    item('water', 20, 5),
    item('kayak', 90, 4),
  ],
  itemMapping: [
    map('sunscreen', ...everyone),
    map('chairs', ...everyone),
    map('snorkel', 'ann', 'bank', 'cake'),
    map('water', ...everyone),
    map('kayak', 'bank', 'dew', 'earth', 'fah'),
  ],
};
const nightMarket: ISettlementBill = {
  id: 'b',
  title: 'Night market',
  currency: 'THB',
  paidBy: 'bank',
  items: [item('prints', 240), item('hammock', 210), item('keychain', 75, 3)],
  itemMapping: [
    map('prints', 'ann', 'cake', 'dew'),
    map('hammock', 'bank', 'earth'),
    map('keychain', 'ann', 'cake', 'earth'),
  ],
};
// ¥1,500 at 1 THB = 5 JPY is ฿300
const airportBus: ISettlementBill = {
  id: 'c',
  title: 'Airport bus',
  currency: 'JPY',
  paidBy: 'cake',
  items: [item('bus', 1500)],
  itemMapping: [map('bus', ...everyone)],
};
const rates = [{ currency: 'JPY', rate: 5 }];

describe('getRateToMain', () => {
  it('is 1 for the main currency', () => {
    expect(getRateToMain('THB', 'THB', [])).toBe(1);
  });

  it('inverts the rate from currency settings', () => {
    expect(getRateToMain('JPY', 'THB', rates)).toBeCloseTo(0.2);
  });

  it('is undefined without a rate', () => {
    expect(getRateToMain('USD', 'THB', rates)).toBeUndefined();
  });
});

describe('calculateSettlement', () => {
  const result = calculateSettlement(
    payers,
    [beachDay, nightMarket, airportBus],
    'THB',
    rates,
  );
  const net = (payerId: string) =>
    result.balances.find((b) => b.payerId === payerId)!.net;

  it('adds every bill up in the main currency', () => {
    expect(result.total).toBeCloseTo(2045);
    expect(result.missingRates).toEqual([]);
  });

  it('nets what each payer paid against their share', () => {
    expect(net('ann')).toBeCloseTo(693);
    expect(net('bank')).toBeCloseTo(258);
    expect(net('cake')).toBeCloseTo(-77);
    expect(net('dew')).toBeCloseTo(-342);
    expect(net('earth')).toBeCloseTo(-532);
  });

  it("counts a friend's items in their payer's share", () => {
    const earth = result.balances.find((b) => b.payerId === 'earth')!;
    // Earth's own ฿442 and Fah's ฿90 of the kayak
    expect(earth.share).toBeCloseTo(532);
    expect(result.balances.some((b) => b.payerId === 'fah')).toBe(false);
  });

  it('settles in 4 transfers', () => {
    expect(result.transfers).toEqual([
      { fromPayerId: 'earth', toPayerId: 'ann', amount: 532 },
      { fromPayerId: 'dew', toPayerId: 'bank', amount: 258 },
      { fromPayerId: 'dew', toPayerId: 'ann', amount: 84 },
      { fromPayerId: 'cake', toPayerId: 'ann', amount: 77 },
    ]);
  });

  it('adds up the service charge and VAT in the main currency', () => {
    const withCharges = calculateSettlement(
      payers,
      [
        {
          ...airportBus,
          items: [{ ...item('bus', 1000), service: 100, vat: 77, total: 1177 }],
        },
      ],
      'THB',
      rates,
    );
    expect(withCharges.total).toBeCloseTo(235.4);
    expect(withCharges.service).toBeCloseTo(20);
    expect(withCharges.vat).toBeCloseTo(15.4);
    expect(result.service).toBe(0);
    expect(result.vat).toBe(0);
  });

  it('leaves out a bill whose currency has no rate', () => {
    const withoutRate = calculateSettlement(
      payers,
      [beachDay, airportBus],
      'THB',
      [],
    );
    expect(withoutRate.missingRates).toEqual(['JPY']);
    expect(withoutRate.total).toBeCloseTo(1070);
  });
});

describe('settleBalances', () => {
  it('needs no transfer when everyone is even', () => {
    expect(
      settleBalances([
        { payerId: 'a', net: 0 },
        { payerId: 'b', net: 0 },
      ]),
    ).toEqual([]);
  });

  it('rounds to cents', () => {
    expect(
      settleBalances([
        { payerId: 'a', net: 100 / 3 },
        { payerId: 'b', net: -100 / 3 },
      ]),
    ).toEqual([{ fromPayerId: 'b', toPayerId: 'a', amount: 33.33 }]);
  });
});

describe('canSettle', () => {
  const bills = [beachDay, nightMarket];

  it('settles ready bills with 2 payers or more', () => {
    expect(canSettle(payers, bills, [])).toBe(true);
  });

  it('needs 2 payers', () => {
    expect(canSettle(payers.slice(0, 1), bills, [])).toBe(false);
  });

  it('needs a rate for every currency', () => {
    expect(canSettle(payers, bills, ['JPY'])).toBe(false);
  });

  it('needs every bill ready', () => {
    expect(canSettle(payers, [{ ...beachDay, paidBy: undefined }], [])).toBe(
      false,
    );
  });
});

describe('isSettlementBillReady', () => {
  it('needs a payer', () => {
    expect(isSettlementBillReady({ ...beachDay, paidBy: undefined })).toBe(
      false,
    );
  });

  it('needs every item split', () => {
    expect(
      isSettlementBillReady({
        ...beachDay,
        itemMapping: beachDay.itemMapping.slice(1),
      }),
    ).toBe(false);
  });

  it('is ready with a payer and every item split', () => {
    expect(isSettlementBillReady(beachDay)).toBe(true);
  });
});
