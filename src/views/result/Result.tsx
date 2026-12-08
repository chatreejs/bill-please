import { Flex, Select, Typography } from 'antd';
import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';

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
import { setDisplayCurrency } from '@slices';
import { currencyFormat, getTotalBucket, trackEvent } from '@utils';
import ExpenseList from './components/ExpenseList';
import Payment from './components/Payment';

const Result: React.FC = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const billTitle = useSelector((state: RootState) => state.bill.title);
  const billItems = useSelector((state: RootState) => state.bill.items);
  const billPayers = useSelector((state: RootState) => state.bill.payers);
  const mainCurrency = useSelector(
    (state: RootState) => state.app.mainCurrency,
  );
  const displayCurrency = useSelector(
    (state: RootState) => state.app.displayCurrency,
  );
  const exchangeRates = useSelector(
    (state: RootState) => state.app.exchangeRates ?? [],
  );

  const [total, setTotal] = useState(0);
  const [service, setService] = useState(0);
  const [vat, setVat] = useState(0);

  const conversionRate = useMemo(() => {
    if (displayCurrency === mainCurrency) return 1;
    return exchangeRates.find((r) => r.currency === displayCurrency)?.rate ?? 1;
  }, [displayCurrency, mainCurrency, exchangeRates]);

  const currencySymbol = useMemo(
    () => getCurrencySymbol(displayCurrency),
    [displayCurrency],
  );

  const displayCurrencyOptions = useMemo(() => {
    const options = [
      {
        value: mainCurrency,
        label: `${mainCurrency} (${getCurrencySymbol(mainCurrency)})`,
      },
    ];
    exchangeRates.forEach((r) => {
      options.push({
        value: r.currency,
        label: `${r.currency} (${getCurrencySymbol(r.currency)})`,
      });
    });
    return options;
  }, [mainCurrency, exchangeRates]);

  const fmt = (amount: number) =>
    `${currencySymbol} ${currencyFormat(amount * conversionRate)}`;

  useEffect(() => {
    let total = 0;
    let service = 0;
    let vat = 0;
    billItems.forEach((item) => {
      total += item.total ?? 0;
      service += item.service ?? 0;
      vat += item.vat ?? 0;
    });
    setTotal(total);
    setService(service);
    setVat(vat);
  }, [billItems]);

  useEffect(() => {
    const total = billItems.reduce((sum, item) => sum + (item.total ?? 0), 0);
    trackEvent('bill_result_viewed', {
      item_count: billItems.length,
      payer_count: billPayers.length,
      has_service: billItems.some((item) => (item.service ?? 0) > 0),
      has_vat: billItems.some((item) => (item.vat ?? 0) > 0),
      main_currency: mainCurrency,
      total_bucket: getTotalBucket(total),
    });
  }, []);

  return (
    // Room above the card so the share image keeps the whole decoration,
    // and below its top edge so it clears the title
    <TicketWrapper style={{ paddingTop: getCardOverhang() }}>
      <TicketTop style={{ paddingTop: 20 + getCardOverhang() }}>
        <ThemeCardDecoration part="top" />
        <Flex justify="center" align="center">
          <Typography.Title level={3} style={{ marginBottom: '1rem' }}>
            {billTitle}
          </Typography.Title>
        </Flex>
        {displayCurrencyOptions.length > 1 && (
          <Flex justify="flex-end" style={{ marginBottom: '0.5rem' }}>
            <Select
              size="small"
              value={displayCurrency}
              options={displayCurrencyOptions}
              onChange={(value) => {
                trackEvent('display_currency_changed', {
                  currency: value,
                  is_main: value === mainCurrency,
                });
                dispatch(setDisplayCurrency(value));
              }}
              style={{ minWidth: 90 }}
            />
          </Flex>
        )}
        <TicketSummary>
          <TicketSummaryTitle>
            <div className="title">{t('result.people')}</div>
            <div className="value">{billPayers.length}</div>
          </TicketSummaryTitle>
          <TicketSummaryTitle className="text-right">
            <div className="title">{t('common.text.total')}</div>
            <div className="value">{total <= 0 ? 0 : fmt(total)}</div>
            {(service > 0 || vat > 0) && (
              <Flex className="sub-value" vertical>
                <Flex justify="space-between">
                  <span>{t('common.text.subTotal')}:</span>
                  <span>{fmt(total - service - vat)}</span>
                </Flex>
                {service > 0 && (
                  <Flex justify="space-between">
                    <span>{t('common.text.service')}:</span>
                    <span>{fmt(service)}</span>
                  </Flex>
                )}
                {vat > 0 && (
                  <Flex justify="space-between">
                    <span>{t('common.text.vat')}:</span>
                    <span>{fmt(vat)}</span>
                  </Flex>
                )}
              </Flex>
            )}
          </TicketSummaryTitle>
        </TicketSummary>
        <TicketTextSeparator>
          <div style={{ fontSize: 14, fontWeight: 300, color: '#979ca2' }}>
            {t('result.expenseList')}
          </div>
        </TicketTextSeparator>
        <ExpenseList
          conversionRate={conversionRate}
          currencySymbol={currencySymbol}
        />
        <TicketRemark>
          *S: {t('common.text.service')}, V: {t('common.text.vat')}
        </TicketRemark>
      </TicketTop>
      <TicketSeparator />
      <TicketBottom>
        <ThemeCardDecoration part="bottom" />
        <Payment />
      </TicketBottom>
    </TicketWrapper>
  );
};

export default Result;
