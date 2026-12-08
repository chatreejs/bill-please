import {
  PlusOutlined,
  RightOutlined,
  TeamOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Card,
  Flex,
  Popconfirm,
  Tabs,
  TabsProps,
  Tag,
  Typography,
} from 'antd';
import dayjs from 'dayjs';
import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { uuidv7 } from 'uuidv7';

import {
  BillCard,
  BillScopeProvider,
  ButtonWrapper,
  CurrencySettings,
} from '@components';
import { RootState } from '@config';
import { getCurrencySymbol } from '@enums';
import { ISettlementBill } from '@interfaces';
import { addSettlementBill, resetSettlement, setPartyTitle } from '@slices';
import {
  buttonProps,
  calculateSettlement,
  canSettle,
  countSplitItems,
  currencyFormat,
  getRateToMain,
  getSettlementBillTotal,
  trackEvent,
} from '@utils';
import PayerTable from '../home/components/payer/PayerTable';
import useSettlementBillScope from './useSettlementBillScope';

const { Title, Text } = Typography;

export type PartyTab = 'bills' | 'payers';

const Party: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const party = useSelector((state: RootState) => state.settlement);
  const mainCurrency = useSelector(
    (state: RootState) => state.app.mainCurrency,
  );
  const exchangeRates = useSelector(
    (state: RootState) => state.app.exchangeRates ?? [],
  );
  const payersScope = useSettlementBillScope();
  const [activeTab, setActiveTab] = useState<PartyTab>(
    (location.state as { tab?: PartyTab } | null)?.tab ??
      (party.payers.length === 0 ? 'payers' : 'bills'),
  );

  useEffect(() => {
    if (party.title === '') {
      dispatch(setPartyTitle(dayjs().format('YYYY-MM-DD')));
    }
  }, [party.title, dispatch]);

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

  const getPayerName = (id?: string) =>
    party.payers.find((payer) => payer.id === id)?.name;

  const formatIn = (currency: string, amount: number) =>
    `${getCurrencySymbol(currency)} ${currencyFormat(amount)}`;

  const isReady = canSettle(party.payers, party.bills, settlement.missingRates);

  const addBill = () => {
    const id = uuidv7();
    trackEvent('settlement_bill_added', { bill_count: party.bills.length + 1 });
    dispatch(
      addSettlementBill({
        id,
        title: t('settlement.bill.defaultTitle', {
          number: party.bills.length + 1,
        }),
        currency: mainCurrency,
      }),
    );
    void navigate(`/settlement/bills/${id}`);
  };

  const onReset = () => {
    trackEvent('settlement_reset', {
      bill_count: party.bills.length,
      payer_count: party.payers.length,
    });
    dispatch(resetSettlement());
    setActiveTab('payers');
  };

  const billStatus = (bill: ISettlementBill) => {
    if (!bill.paidBy) {
      return { color: 'warning', text: t('settlement.party.status.noPayer') };
    }
    if (bill.items.length === 0) {
      return { color: 'warning', text: t('settlement.party.status.noItems') };
    }
    const split = countSplitItems(bill);
    return {
      color: split === bill.items.length ? 'success' : 'warning',
      text: t('settlement.party.status.split', {
        split,
        total: bill.items.length,
      }),
    };
  };

  const renderBill = (bill: ISettlementBill) => {
    const total = getSettlementBillTotal(bill);
    const rate = getRateToMain(bill.currency, mainCurrency, exchangeRates);
    const payerName = getPayerName(bill.paidBy);
    const status = billStatus(bill);
    return (
      <Card
        key={bill.id}
        size="small"
        style={{ marginBottom: 8, cursor: 'pointer' }}
        aria-label={bill.title}
        {...buttonProps(() => void navigate(`/settlement/bills/${bill.id}`))}
      >
        <Flex justify="space-between" gap={8}>
          <Text strong style={{ fontSize: 16 }}>
            {bill.title}
          </Text>
          <Flex vertical align="flex-end">
            <Text strong style={{ fontSize: 16, whiteSpace: 'nowrap' }}>
              {formatIn(bill.currency, total)}
            </Text>
            {bill.currency !== mainCurrency && rate !== undefined && (
              <Text type="secondary" style={{ whiteSpace: 'nowrap' }}>
                ≈ {formatIn(mainCurrency, total * rate)}
              </Text>
            )}
          </Flex>
        </Flex>
        <Flex
          justify="space-between"
          align="center"
          gap={8}
          style={{ marginTop: 6 }}
        >
          <Text type="secondary">
            {payerName
              ? t('settlement.party.paidBy', { name: payerName })
              : t('settlement.party.noPayer')}
          </Text>
          <Tag color={status.color} style={{ marginInlineEnd: 0 }}>
            {status.text}
          </Tag>
        </Flex>
      </Card>
    );
  };

  const tabItems: TabsProps['items'] = [
    {
      key: 'bills',
      label: t('settlement.party.tab.bills', { count: party.bills.length }),
      icon: <UnorderedListOutlined />,
      children: (
        <>
          {party.payers.length === 0 && (
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 12 }}
              message={t('settlement.party.addPayersFirst')}
            />
          )}
          {party.bills.map(renderBill)}
          <ButtonWrapper>
            <Button
              type="dashed"
              size="large"
              icon={<PlusOutlined />}
              onClick={addBill}
            >
              {t('settlement.party.addBill')}
            </Button>
          </ButtonWrapper>
        </>
      ),
    },
    {
      key: 'payers',
      label: t('settlement.party.tab.payers', {
        count: party.payers.length,
      }),
      icon: <TeamOutlined />,
      children: (
        <BillScopeProvider value={payersScope}>
          <PayerTable />
        </BillScopeProvider>
      ),
    },
  ];

  return (
    <BillCard
      top={
        <>
          <Title
            level={3}
            style={{ marginBottom: '0.5rem' }}
            editable={{
              onChange: (value) => dispatch(setPartyTitle(value)),
            }}
          >
            {party.title}
          </Title>
          <CurrencySettings />
          <Tabs
            size="large"
            items={tabItems}
            activeKey={activeTab}
            onTabClick={(key) => setActiveTab(key as PartyTab)}
            centered
          />
        </>
      }
      bottom={
        <ButtonWrapper>
          {settlement.missingRates.length > 0 && (
            <Alert
              type="warning"
              showIcon
              message={t('settlement.party.missingRates', {
                currencies: settlement.missingRates.join(', '),
                main: mainCurrency,
              })}
            />
          )}
          {party.bills.length > 0 && (
            <Flex justify="space-between" align="baseline">
              <Text type="secondary">{t('settlement.party.total')}</Text>
              <Text strong style={{ fontSize: 20 }}>
                {formatIn(mainCurrency, settlement.total)}
              </Text>
            </Flex>
          )}
          <Button
            type="primary"
            size="large"
            disabled={!isReady}
            onClick={() => void navigate('/settlement/result')}
          >
            {t('settlement.party.settleUp')}
            <RightOutlined />
          </Button>
          {!isReady && party.bills.length > 0 && (
            <Text type="secondary" style={{ textAlign: 'center' }}>
              {t('settlement.party.notReady')}
            </Text>
          )}
          {(party.bills.length > 0 || party.payers.length > 0) && (
            <Popconfirm
              title={t('settlement.party.reset.title')}
              description={t('settlement.party.reset.description')}
              onConfirm={onReset}
              okText={t('settlement.party.reset.ok')}
              cancelText={t('common.button.cancel')}
              okType="danger"
            >
              <Button color="danger" variant="link">
                {t('settlement.party.reset.button')}
              </Button>
            </Popconfirm>
          )}
        </ButtonWrapper>
      }
    />
  );
};

export default Party;
