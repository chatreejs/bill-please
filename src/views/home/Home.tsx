import {
  RightOutlined,
  UnorderedListOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Button, Popconfirm, Tabs, TabsProps, Typography } from 'antd';
import dayjs from 'dayjs';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';

import { BillCard, ButtonWrapper, CurrencySettings } from '@components';
import { RootState } from '@config';
import { removeAllItems, removeAllPayers, setTitle } from '@slices';
import { trackEvent } from '@utils';
import ItemTable from './components/item/ItemTable';
import PayerTable from './components/payer/PayerTable';

const Home: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const billTitle = useSelector((state: RootState) => state.bill.title);
  const billItems = useSelector((state: RootState) => state.bill.items);
  const billPayers = useSelector((state: RootState) => state.bill.payers);
  const dispatch = useDispatch();
  const [activeTab, setActiveTab] = useState<string>('item');
  const [isNextButtonDisabled, setIsNextButtonDisabled] =
    useState<boolean>(true);
  const [isShowResetBill, setIsShowResetBill] = useState<boolean>(false);

  const tabItems: TabsProps['items'] = [
    {
      key: 'item',
      label: t('home.tab.itemList', { count: billItems.length }),
      icon: <UnorderedListOutlined />,
      children: <ItemTable />,
    },
    {
      key: 'payer',
      label: t('home.tab.payerList', { count: billPayers.length }),
      icon: <UserOutlined />,
      children: <PayerTable />,
    },
  ];

  const onTabClick = (key: string) => {
    if (key !== activeTab) {
      trackEvent('home_tab_switched', { tab: key });
    }
    setActiveTab(key);
  };

  const onResetBill = () => {
    trackEvent('bill_reset', {
      item_count: billItems.length,
      payer_count: billPayers.length,
    });
    dispatch(setTitle(''));
    dispatch(removeAllItems());
    dispatch(removeAllPayers());
  };

  useEffect(() => {
    if (billItems.length > 0 && billPayers.length > 0) {
      setIsNextButtonDisabled(false);
    } else {
      setIsNextButtonDisabled(true);
    }
  }, [billItems, billPayers]);

  useEffect(() => {
    if (billTitle === '') {
      dispatch(setTitle(dayjs().format('YYYY-MM-DD')));
    }
  }, [billTitle, dispatch]);

  useEffect(() => {
    if (billItems.length === 0 && billPayers.length === 0) {
      setIsShowResetBill(false);
    } else {
      setIsShowResetBill(true);
    }
  }, [billItems, billPayers]);

  return (
    <BillCard
      top={
        <>
          <Typography.Title
            level={3}
            style={{ marginBottom: '0.5rem' }}
            editable={{
              onChange: (value) => {
                if (value !== billTitle) {
                  trackEvent('bill_title_edited');
                }
                dispatch(setTitle(value));
              },
            }}
          >
            {billTitle}
          </Typography.Title>
          <CurrencySettings />
          <Tabs
            size="large"
            defaultActiveKey="1"
            items={tabItems}
            onTabClick={onTabClick}
            activeKey={activeTab}
            centered
          />
        </>
      }
      bottom={
        <ButtonWrapper>
          <Button
            type="primary"
            size="large"
            onClick={() => {
              trackEvent('bill_step_items_completed', {
                item_count: billItems.length,
                payer_count: billPayers.length,
                has_friends: billPayers.some(
                  (payer) => (payer.friend?.length ?? 0) > 0,
                ),
              });
              void navigate('/mapping', {
                replace: true,
              });
            }}
            disabled={isNextButtonDisabled}
          >
            {t('common.button.next')}
            <RightOutlined />
          </Button>
          {isShowResetBill && (
            <Popconfirm
              title={t('home.reset.title')}
              description={t('home.reset.description')}
              onConfirm={onResetBill}
              okText={t('home.reset.ok')}
              cancelText={t('home.reset.cancel')}
              okType="danger"
            >
              <Button color="danger" variant="link">
                {t('home.reset.button')}
              </Button>
            </Popconfirm>
          )}
        </ButtonWrapper>
      }
    />
  );
};

export default Home;
