import { Steps, Typography } from 'antd';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';

import { RootState } from '@config';
import { ISettlementBill } from '@interfaces';
import { editSettlementBill } from '@slices';

const { Title, Text } = Typography;

interface Props {
  bill: ISettlementBill;
  /** 0 for the items, 1 for splitting them */
  step: 0 | 1;
}

/** The party name, the bill's editable title and the two steps of a bill */
const SettlementBillHeader: React.FC<Props> = ({ bill, step }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const party = useSelector((state: RootState) => state.settlement);
  const number = party.bills.findIndex((b) => b.id === bill.id) + 1;

  const goToStep = (next: number) => {
    if (next === step) return;
    if (next === 1 && bill.items.length === 0) return;
    void navigate(
      next === 1
        ? `/settlement/bills/${bill.id}/assign`
        : `/settlement/bills/${bill.id}`,
      { replace: true },
    );
  };

  return (
    <>
      <Text type="secondary">
        {t('settlement.bill.of', {
          party: party.title,
          number,
          count: party.bills.length,
        })}
      </Text>
      <Title
        level={3}
        style={{ marginTop: 0, marginBottom: '1rem' }}
        editable={{
          onChange: (title) =>
            dispatch(editSettlementBill({ id: bill.id, title })),
        }}
      >
        {bill.title}
      </Title>
      <Steps
        size="small"
        direction="horizontal"
        responsive={false}
        current={step}
        onChange={goToStep}
        style={{ marginBottom: '1rem' }}
        items={[
          { title: t('settlement.bill.step.items') },
          {
            title: t('settlement.bill.step.split'),
            disabled: bill.items.length === 0,
          },
        ]}
      />
    </>
  );
};

export default SettlementBillHeader;
