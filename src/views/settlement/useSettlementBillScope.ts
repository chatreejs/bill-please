import { UnknownAction } from '@reduxjs/toolkit';
import { useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import { IBillScope } from '@components';
import { RootState } from '@config';
import {
  applyToSettlementBill,
  applyToSettlementPayers,
  isPayerAction,
} from '@slices';

/**
 * A bill scope for one bill of the party, so the item, payer and mapping
 * components edit it. Its payers are the party's payers. Without a bill id
 * only payer changes apply, which the payers tab uses.
 */
const useSettlementBillScope = (billId?: string): IBillScope => {
  const party = useSelector((state: RootState) => state.settlement);
  const mainCurrency = useSelector(
    (state: RootState) => state.app.mainCurrency,
  );
  const dispatch = useDispatch();
  const bill = party.bills.find((b) => b.id === billId);

  return useMemo(
    () => ({
      bill: {
        title: bill?.title ?? party.title,
        items: bill?.items ?? [],
        payers: party.payers,
        itemMapping: bill?.itemMapping ?? [],
      },
      currency: bill?.currency ?? mainCurrency,
      dispatch: (action: UnknownAction) => {
        if (isPayerAction(action)) {
          dispatch(applyToSettlementPayers(action));
        } else if (billId) {
          dispatch(applyToSettlementBill({ billId, action }));
        }
      },
    }),
    [bill, billId, party.title, party.payers, mainCurrency, dispatch],
  );
};

export default useSettlementBillScope;
