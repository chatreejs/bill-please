import { ArrowRightOutlined } from '@ant-design/icons';
import { Flex, Typography } from 'antd';
import React, { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import { Navigate } from 'react-router-dom';
import styled from 'styled-components';

import {
  ThemeCardDecoration,
  TicketBottom,
  TicketRemark,
  TicketSeparator,
  TicketSummary,
  TicketSummaryTitle,
  TicketTextSeparator,
  TicketTop,
  TicketWrapper,
  getCardOverhang,
} from '@components';
import { RootState } from '@config';
import { getCurrencySymbol } from '@enums';
import {
  calculateSettlement,
  canSettle,
  currencyFormat,
  getRateToMain,
  trackEvent,
} from '@utils';
import PayerSettlementList from './components/PayerSettlementList';

const { Title, Text } = Typography;

const TransferRow = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 4px;
  border-bottom: 1px solid #f0f0f0;
  font-size: 16px;
`;

const SeparatorText = styled.div`
  font-size: 14px;
  font-weight: 300;
  color: #979ca2;
`;

/** The transfers that settle a party, and each payer's details */
const SettlementResult: React.FC = () => {
  const { t } = useTranslation();
  const party = useSelector((state: RootState) => state.settlement);
  const mainCurrency = useSelector(
    (state: RootState) => state.app.mainCurrency,
  );
  const exchangeRates = useSelector(
    (state: RootState) => state.app.exchangeRates ?? [],
  );

  const settlement = useMemo(
    () =>
      calculateSettlement(
        party.payers,
        party.bills,
        mainCurrency,
        exchangeRates,
      ),
    [party.payers, party.bills, mainCurrency, exchangeRates],
  );
  const isReady = canSettle(party.payers, party.bills, settlement.missingRates);

  useEffect(() => {
    if (!isReady) return;
    trackEvent('settlement_result_viewed', {
      bill_count: party.bills.length,
      payer_count: party.payers.length,
      transfer_count: settlement.transfers.length,
      currency_count: new Set(party.bills.map((bill) => bill.currency)).size,
    });
    // Track the view once per visit, not on every change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!isReady) return <Navigate to="/settlement" replace />;

  const symbol = getCurrencySymbol(mainCurrency);
  const fmt = (amount: number) => `${symbol} ${currencyFormat(amount)}`;
  const nameOf = (id: string) =>
    party.payers.find((payer) => payer.id === id)?.name ?? '';
  const { total, service, vat } = settlement;

  // "¥ 1 = ฿ 0.20" for each other currency the bills use
  const rateNotes = [...new Set(party.bills.map((bill) => bill.currency))]
    .filter((currency) => currency !== mainCurrency)
    .map((currency) => {
      const rate = getRateToMain(currency, mainCurrency, exchangeRates) ?? 0;
      return `${getCurrencySymbol(currency)} 1 = ${symbol} ${currencyFormat(rate)}`;
    });

  return (
    <TicketWrapper style={{ paddingTop: getCardOverhang() }}>
      <TicketTop style={{ paddingTop: 20 + getCardOverhang() }}>
        <ThemeCardDecoration part="top" />
        <Flex justify="center" align="center">
          <Title level={3} style={{ marginBottom: '1rem' }}>
            {party.title}
          </Title>
        </Flex>
        <TicketSummary>
          <TicketSummaryTitle>
            <div className="title">{t('settlement.result.bills')}</div>
            <div className="value">{party.bills.length}</div>
          </TicketSummaryTitle>
          <TicketSummaryTitle className="text-right">
            <div className="title">{t('common.text.total')}</div>
            <div className="value">{fmt(total)}</div>
            {(service > 0.005 || vat > 0.005) && (
              <Flex className="sub-value" vertical>
                <Flex justify="space-between" gap={8}>
                  <span>{t('common.text.subTotal')}:</span>
                  <span>{fmt(total - service - vat)}</span>
                </Flex>
                {service > 0.005 && (
                  <Flex justify="space-between" gap={8}>
                    <span>{t('common.text.service')}:</span>
                    <span>{fmt(service)}</span>
                  </Flex>
                )}
                {vat > 0.005 && (
                  <Flex justify="space-between" gap={8}>
                    <span>{t('common.text.vat')}:</span>
                    <span>{fmt(vat)}</span>
                  </Flex>
                )}
              </Flex>
            )}
            {rateNotes.length > 0 && (
              <div className="sub-value">
                {t('settlement.result.inCurrency', { currency: mainCurrency })}
                {rateNotes.map((note) => (
                  <div key={note}>{note}</div>
                ))}
              </div>
            )}
          </TicketSummaryTitle>
        </TicketSummary>
        <TicketTextSeparator>
          <SeparatorText>
            {settlement.transfers.length > 0
              ? t('settlement.result.transfers', {
                  count: settlement.transfers.length,
                })
              : t('settlement.result.even')}
          </SeparatorText>
        </TicketTextSeparator>
        {settlement.transfers.map((transfer) => (
          <TransferRow
            key={`${transfer.fromPayerId}-${transfer.toPayerId}`}
            aria-label={t('settlement.result.transferLabel', {
              from: nameOf(transfer.fromPayerId),
              to: nameOf(transfer.toPayerId),
              amount: fmt(transfer.amount),
            })}
          >
            <Flex align="center" gap={6} flex={1} wrap>
              <span>{nameOf(transfer.fromPayerId)}</span>
              <ArrowRightOutlined style={{ color: 'rgba(0, 0, 0, 0.45)' }} />
              <span>{nameOf(transfer.toPayerId)}</span>
            </Flex>
            <Text strong style={{ fontSize: 16, whiteSpace: 'nowrap' }}>
              {fmt(transfer.amount)}
            </Text>
          </TransferRow>
        ))}
        {settlement.transfers.length > 0 && (
          <TicketRemark>{t('settlement.result.optimal')}</TicketRemark>
        )}
      </TicketTop>
      <TicketSeparator />
      <TicketBottom>
        <ThemeCardDecoration part="bottom" />
        <SeparatorText style={{ marginBottom: 8 }}>
          {t('settlement.result.details')}
        </SeparatorText>
        <PayerSettlementList settlement={settlement} />
        <TicketRemark>
          *S: {t('common.text.service')}, V: {t('common.text.vat')}
        </TicketRemark>
      </TicketBottom>
    </TicketWrapper>
  );
};

export default SettlementResult;
