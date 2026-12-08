import { UnknownAction } from '@reduxjs/toolkit';
import { createContext, useContext } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import { RootState } from '@config';
import { IBillState } from '@interfaces';

/**
 * The bill that the item, payer and mapping components work on. Outside a
 * BillScopeProvider it is the single bill in the `bill` slice. Net
 * Settlement provides one bill of the party instead, so the same components
 * edit it.
 */
export interface IBillScope {
  bill: IBillState;
  /** The currency of the bill's prices */
  currency: string;
  /** Takes the bill slice's actions and applies them to this bill */
  dispatch: (action: UnknownAction) => void;
}

export const BillScopeContext = createContext<IBillScope | null>(null);

export const useBillScope = (): IBillScope => {
  const scope = useContext(BillScopeContext);
  const bill = useSelector((state: RootState) => state.bill);
  const mainCurrency = useSelector(
    (state: RootState) => state.app.mainCurrency,
  );
  const dispatch = useDispatch();
  return scope ?? { bill, currency: mainCurrency, dispatch };
};
