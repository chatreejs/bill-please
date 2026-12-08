import { RightOutlined } from '@ant-design/icons';
import { Alert, Button, Flex, Popconfirm, Select, Typography } from 'antd';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import { Navigate, useNavigate, useParams } from 'react-router-dom';

import { BillCard, BillScopeProvider, ButtonWrapper } from '@components';
import { RootState } from '@config';
import { getCurrencySymbol } from '@enums';
import { editSettlementBill, removeSettlementBill } from '@slices';
import { trackEvent } from '@utils';
import ItemTable from '../home/components/item/ItemTable';
import SettlementBillHeader from './components/SettlementBillHeader';
import useSettlementBillScope from './useSettlementBillScope';

const { Text } = Typography;

/** Step 1 of a party bill: its currency, who paid it and its items */
const SettlementBill: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { billId } = useParams<{ billId: string }>();
  const party = useSelector((state: RootState) => state.settlement);
  const mainCurrency = useSelector(
    (state: RootState) => state.app.mainCurrency,
  );
  const exchangeRates = useSelector(
    (state: RootState) => state.app.exchangeRates ?? [],
  );
  const scope = useSettlementBillScope(billId);
  const bill = party.bills.find((b) => b.id === billId);

  if (!bill) return <Navigate to="/settlement" replace />;

  // The main currency, the ones with a rate, and the bill's own even if
  // its rate was removed since
  const currencies = [
    ...new Set([
      mainCurrency,
      ...exchangeRates.map((r) => r.currency),
      bill.currency,
    ]),
  ];

  const deleteBill = () => {
    trackEvent('settlement_bill_deleted', { item_count: bill.items.length });
    dispatch(removeSettlementBill(bill.id));
    void navigate('/settlement', { replace: true });
  };

  return (
    <BillScopeProvider value={scope}>
      <BillCard
        top={
          <>
            <SettlementBillHeader bill={bill} step={0} />
            <Flex
              justify="space-between"
              align="center"
              gap={8}
              style={{ marginBottom: '0.75rem' }}
            >
              <label htmlFor="settlement-bill-currency">
                {t('settlement.bill.currency')}
              </label>
              <Select
                id="settlement-bill-currency"
                value={bill.currency}
                style={{ minWidth: 112 }}
                options={currencies.map((code) => ({
                  value: code,
                  label: `${code} (${getCurrencySymbol(code)})`,
                }))}
                onChange={(currency: string) =>
                  dispatch(editSettlementBill({ id: bill.id, currency }))
                }
              />
            </Flex>
            <div style={{ marginBottom: '1rem' }}>
              <div id="settlement-bill-payer" style={{ marginBottom: 8 }}>
                {t('settlement.bill.whoPaid')}
              </div>
              {party.payers.length > 0 ? (
                // A dropdown with search, so a big group still fits
                <Select
                  id="settlement-bill-paid-by"
                  aria-labelledby="settlement-bill-payer"
                  showSearch
                  optionFilterProp="label"
                  placeholder={t('settlement.bill.choosePayerPlaceholder')}
                  value={bill.paidBy}
                  onChange={(paidBy: string) =>
                    dispatch(editSettlementBill({ id: bill.id, paidBy }))
                  }
                  options={party.payers.map((payer) => ({
                    value: payer.id,
                    label: payer.name,
                  }))}
                  style={{ width: '100%' }}
                />
              ) : (
                <Alert
                  type="info"
                  showIcon
                  message={t('settlement.party.addPayersFirst')}
                  action={
                    <Button
                      size="small"
                      onClick={() =>
                        void navigate('/settlement', {
                          replace: true,
                          state: { tab: 'payers' },
                        })
                      }
                    >
                      {t('settlement.bill.addPayers')}
                    </Button>
                  }
                />
              )}
            </div>
            <ItemTable />
          </>
        }
        bottom={
          <ButtonWrapper>
            <Button
              type="primary"
              size="large"
              disabled={bill.items.length === 0}
              onClick={() =>
                void navigate(`/settlement/bills/${bill.id}/assign`, {
                  replace: true,
                })
              }
            >
              {t('common.button.next')}
              <RightOutlined />
            </Button>
            {!bill.paidBy && party.payers.length > 0 && (
              <Text type="secondary" style={{ textAlign: 'center' }}>
                {t('settlement.bill.choosePayer')}
              </Text>
            )}
            <Popconfirm
              title={t('settlement.bill.delete.title')}
              description={t('settlement.bill.delete.description')}
              onConfirm={deleteBill}
              okText={t('common.button.delete')}
              cancelText={t('common.button.cancel')}
              okType="danger"
            >
              <Button color="danger" variant="link">
                {t('settlement.bill.delete.button')}
              </Button>
            </Popconfirm>
          </ButtonWrapper>
        }
      />
    </BillScopeProvider>
  );
};

export default SettlementBill;
