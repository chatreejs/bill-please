import React from 'react';

import { BillScopeContext, IBillScope } from './billScopeContext';

/** Makes the item, payer and mapping components inside work on `value` */
const BillScopeProvider: React.FC<{
  value: IBillScope;
  children: React.ReactNode;
}> = ({ value, children }) => (
  <BillScopeContext.Provider value={value}>
    {children}
  </BillScopeContext.Provider>
);

export default BillScopeProvider;
