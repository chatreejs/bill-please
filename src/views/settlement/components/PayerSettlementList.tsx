import { Collapse, Divider, Flex, Tag } from 'antd';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import styled from 'styled-components';

import { PaymentDetails, PaymentModal } from '@components';
import { RootState } from '@config';
import { getCurrencySymbol } from '@enums';
import { IExpense, ISettlementResult } from '@interfaces';
import { removePayerPayment, setPayerPayment } from '@slices';
import {
  calculateExpenses,
  currencyFormat,
  getPastelColor,
  getRateToMain,
  trackEvent,
} from '@utils';
import ExpenseItemList from '../../result/components/expense/ExpenseItemList';

const StyledCollapse = styled(Collapse)`
  span.ant-collapse-header-text {
    flex: 1 !important;
  }
`;

const Row = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`;

const PayerText = styled.div`
  font-size: 14px;
  font-weight: 600;
  color: #000;
`;

const BillText = styled(Row)`
  font-size: 13px;
  font-weight: 600;
  color: rgba(0, 0, 0, 0.65);
  margin-bottom: 2px;
`;

const FriendWrapper = styled.div`
  padding-left: 1rem;
`;

const SummaryText = styled(Row)`
  font-size: 13px;

  &.strong {
    font-weight: 600;
  }
`;

interface Props {
  settlement: ISettlementResult;
}

/**
 * Each payer's part of every bill, item by item with service and VAT, in the
 * main currency, then what they paid, their balance and their transfers.
 * A payer who gets money back shows where to send it.
 */
const PayerSettlementList: React.FC<Props> = ({ settlement }) => {
  const { t } = useTranslation();
  const party = useSelector((state: RootState) => state.settlement);
  const mainCurrency = useSelector(
    (state: RootState) => state.app.mainCurrency,
  );
  const exchangeRates = useSelector(
    (state: RootState) => state.app.exchangeRates ?? [],
  );
  const symbol = getCurrencySymbol(mainCurrency);
  const fmt = (amount: number) => `${symbol} ${currencyFormat(amount)}`;
  const nameOf = (id: string) =>
    party.payers.find((payer) => payer.id === id)?.name ?? '';

  // Each bill's expenses, split as on a single bill's result
  const dispatch = useDispatch();
  const [editingPayerId, setEditingPayerId] = useState<string>();

  const bills = useMemo(
    () =>
      party.bills.map((bill) => ({
        bill,
        rate: getRateToMain(bill.currency, mainCurrency, exchangeRates) ?? 0,
        expenses: calculateExpenses(party.payers, bill.items, bill.itemMapping),
      })),
    [party.bills, party.payers, mainCurrency, exchangeRates],
  );

  const renderBill = (
    title: string,
    rate: number,
    expense: IExpense,
  ): React.ReactNode => {
    const ownTotal =
      expense.total -
      (expense.friend ?? []).reduce((sum, friend) => sum + friend.total, 0);
    return (
      <>
        {ownTotal > 0.005 && (
          <>
            <BillText>
              <span>{title}</span>
              <span>{fmt(ownTotal * rate)}</span>
            </BillText>
            <ExpenseItemList
              expense={expense}
              conversionRate={rate}
              currencySymbol={symbol}
            />
          </>
        )}
        {expense.friend
          ?.filter((friend) => friend.total > 0)
          .map((friend) => (
            <FriendWrapper key={friend.payerId}>
              <BillText>
                <span>
                  {t('settlement.result.friendBill', {
                    bill: title,
                    name: friend.payerName,
                  })}
                </span>
                <span>{fmt(friend.total * rate)}</span>
              </BillText>
              <ExpenseItemList
                expense={friend}
                conversionRate={rate}
                currencySymbol={symbol}
              />
            </FriendWrapper>
          ))}
      </>
    );
  };

  const items = settlement.balances.map((balance) => {
    const name = nameOf(balance.payerId);
    const net = Math.round(balance.net * 100) / 100;
    const paidBills = party.bills
      .filter((bill) => bill.paidBy === balance.payerId)
      .map((bill) => bill.title);
    const pays = settlement.transfers.filter(
      (transfer) => transfer.fromPayerId === balance.payerId,
    );
    const gets = settlement.transfers.filter(
      (transfer) => transfer.toPayerId === balance.payerId,
    );

    return {
      key: balance.payerId,
      collapsible: 'header' as const,
      label: (
        <Row aria-label={t('settlement.result.payerLabel', { name })}>
          <PayerText>{name}</PayerText>
          <Tag
            bordered={false}
            color={net > 0 ? 'green' : net < 0 ? 'red' : 'default'}
            style={{ marginInlineEnd: 0, fontWeight: 600 }}
          >
            {net > 0 ? '+' : net < 0 ? '−' : ''}
            {fmt(Math.abs(net))}
          </Tag>
        </Row>
      ),
      children: (
        <Flex vertical gap={8}>
          {bills.map(({ bill, rate, expenses }) => {
            const expense = expenses.find((e) => e.payerId === balance.payerId);
            if (!expense || expense.total <= 0) return null;
            return (
              <div key={bill.id}>{renderBill(bill.title, rate, expense)}</div>
            );
          })}
          <Divider dashed style={{ margin: '4px 0' }} />
          <SummaryText>
            <span>{t('settlement.result.share')}</span>
            <span>{fmt(balance.share)}</span>
          </SummaryText>
          {balance.paid > 0 && (
            <SummaryText>
              <span>
                {t('settlement.result.paid', { bills: paidBills.join(', ') })}
              </span>
              <span>−{fmt(balance.paid)}</span>
            </SummaryText>
          )}
          {pays.map((transfer) => (
            <SummaryText className="strong" key={transfer.toPayerId}>
              <span style={{ color: getPastelColor('red').color }}>
                {t('settlement.result.paysTo', {
                  name: nameOf(transfer.toPayerId),
                })}
              </span>
              <span style={{ color: getPastelColor('red').color }}>
                {fmt(transfer.amount)}
              </span>
            </SummaryText>
          ))}
          {gets.map((transfer) => (
            <SummaryText className="strong" key={transfer.fromPayerId}>
              <span style={{ color: getPastelColor('green').color }}>
                {t('settlement.result.getsFrom', {
                  name: nameOf(transfer.fromPayerId),
                })}
              </span>
              <span style={{ color: getPastelColor('green').color }}>
                {fmt(transfer.amount)}
              </span>
            </SummaryText>
          ))}
          {pays.length === 0 && gets.length === 0 && (
            <SummaryText className="strong">
              <span>{t('settlement.result.settled')}</span>
            </SummaryText>
          )}
          {gets.length > 0 && (
            <PaymentDetails
              payment={party.payments?.[balance.payerId]}
              heading={t('settlement.result.payment.payTo', { name })}
              addLabel={t('settlement.result.payment.add', { name })}
              label={t('settlement.result.payment.label', { name })}
              onEdit={() => setEditingPayerId(balance.payerId)}
              onRemove={() => {
                trackEvent('payment_removed', { mode: 'settlement' });
                dispatch(removePayerPayment(balance.payerId));
              }}
            />
          )}
        </Flex>
      ),
    };
  });

  return (
    <>
      <StyledCollapse
        bordered={false}
        style={{
          width: '100%',
          backgroundColor: 'white',
          boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1)',
        }}
        defaultActiveKey={settlement.balances.map((balance) => balance.payerId)}
        items={items}
      />
      <PaymentModal
        open={!!editingPayerId}
        title={t('settlement.result.payment.title', {
          name: editingPayerId ? nameOf(editingPayerId) : '',
        })}
        payment={editingPayerId ? party.payments?.[editingPayerId] : undefined}
        onSave={(payment) => {
          if (!editingPayerId) return;
          trackEvent('payment_saved', {
            mode: 'settlement',
            method: payment.method,
          });
          dispatch(setPayerPayment({ payerId: editingPayerId, payment }));
          setEditingPayerId(undefined);
        }}
        onCancel={() => setEditingPayerId(undefined)}
      />
    </>
  );
};

export default PayerSettlementList;
