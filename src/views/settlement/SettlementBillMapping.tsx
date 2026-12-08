import React from 'react';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import { Navigate, useNavigate, useParams } from 'react-router-dom';

import { BillScopeProvider } from '@components';
import { RootState } from '@config';
import BillItemMapping from '../bill-item-mapping/BillItemMapping';
import SettlementBillHeader from './components/SettlementBillHeader';
import useSettlementBillScope from './useSettlementBillScope';

/** Step 2 of a party bill: the mapping page, on this bill */
const SettlementBillMapping: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { billId } = useParams<{ billId: string }>();
  const bill = useSelector((state: RootState) =>
    state.settlement.bills.find((b) => b.id === billId),
  );
  const scope = useSettlementBillScope(billId);

  if (!bill) return <Navigate to="/settlement" replace />;

  return (
    <BillScopeProvider value={scope}>
      <BillItemMapping
        header={<SettlementBillHeader bill={bill} step={1} />}
        submitLabel={t('settlement.bill.save')}
        onSubmit={() => void navigate('/settlement', { replace: true })}
      />
    </BillScopeProvider>
  );
};

export default SettlementBillMapping;
