import {
  createSlice,
  current,
  isAnyOf,
  PayloadAction,
  UnknownAction,
} from '@reduxjs/toolkit';

import {
  IBillState,
  IPayment,
  ISettlementBill,
  ISettlementState,
} from '@interfaces';
import billReducer, {
  addPayer,
  editPayer,
  removeAllPayers,
  removePayer,
  removePayers,
} from './BillSlice';

/** Bill actions that change the payers, which every bill of a party shares */
export const isPayerAction = isAnyOf(
  addPayer,
  editPayer,
  removePayer,
  removePayers,
  removeAllPayers,
);

const toBillState = (
  state: ISettlementState,
  bill: ISettlementBill,
): IBillState => ({
  title: bill.title,
  items: bill.items,
  payers: state.payers,
  itemMapping: bill.itemMapping,
});

const initialState: ISettlementState = {
  title: '',
  payers: [],
  bills: [],
};

const settlementSlice = createSlice({
  name: 'settlement',
  initialState,
  reducers: {
    setPartyTitle(state, action: PayloadAction<string>) {
      state.title = action.payload;
    },
    addSettlementBill(
      state,
      action: PayloadAction<Pick<ISettlementBill, 'id' | 'title' | 'currency'>>,
    ) {
      state.bills.push({ ...action.payload, items: [], itemMapping: [] });
    },
    editSettlementBill(
      state,
      action: PayloadAction<
        Pick<ISettlementBill, 'id'> &
          Partial<Pick<ISettlementBill, 'title' | 'currency' | 'paidBy'>>
      >,
    ) {
      const bill = state.bills.find((b) => b.id === action.payload.id);
      if (bill) Object.assign(bill, action.payload);
    },
    removeSettlementBill(state, action: PayloadAction<string>) {
      state.bills = state.bills.filter((bill) => bill.id !== action.payload);
    },
    resetSettlement() {
      return initialState;
    },
    setPayerPayment(
      state,
      action: PayloadAction<{ payerId: string; payment: IPayment }>,
    ) {
      state.payments = {
        ...state.payments,
        [action.payload.payerId]: action.payload.payment,
      };
    },
    removePayerPayment(state, action: PayloadAction<string>) {
      if (state.payments) delete state.payments[action.payload];
    },
    /**
     * Run an item or mapping action of the bill slice on one bill of the
     * party, so a party bill behaves like the single bill.
     */
    applyToSettlementBill(
      state,
      action: PayloadAction<{ billId: string; action: UnknownAction }>,
    ) {
      const plain = current(state);
      const index = plain.bills.findIndex(
        (bill) => bill.id === action.payload.billId,
      );
      if (index === -1) return;
      const next = billReducer(
        toBillState(plain, plain.bills[index]),
        action.payload.action,
      );
      const bill = state.bills[index];
      bill.title = next.title;
      bill.items = next.items;
      bill.itemMapping = next.itemMapping;
    },
    /**
     * Run a payer action of the bill slice on the party's payers, and take a
     * removed payer or friend off the items of every bill.
     */
    applyToSettlementPayers(state, action: PayloadAction<UnknownAction>) {
      const plain = current(state);
      const emptyBill: ISettlementBill = {
        id: '',
        title: '',
        currency: '',
        items: [],
        itemMapping: [],
      };
      state.payers = billReducer(
        toBillState(plain, emptyBill),
        action.payload,
      ).payers;
      const payerIds = state.payers.map((payer) => payer.id);
      plain.bills.forEach((bill, index) => {
        const draft = state.bills[index];
        draft.itemMapping = billReducer(
          toBillState(plain, bill),
          action.payload,
        ).itemMapping;
        if (draft.paidBy && !payerIds.includes(draft.paidBy)) {
          draft.paidBy = undefined;
        }
      });
      // A removed payer's payment details go with them
      Object.keys(state.payments ?? {}).forEach((payerId) => {
        if (!payerIds.includes(payerId)) delete state.payments![payerId];
      });
    },
  },
});

export default settlementSlice.reducer;
export const {
  setPartyTitle,
  addSettlementBill,
  editSettlementBill,
  removeSettlementBill,
  resetSettlement,
  setPayerPayment,
  removePayerPayment,
  applyToSettlementBill,
  applyToSettlementPayers,
} = settlementSlice.actions;
