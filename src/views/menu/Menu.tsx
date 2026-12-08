import {
  FileTextOutlined,
  RightOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import { Card, Divider, Flex, Tag, Typography } from 'antd';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import styled from 'styled-components';

import { BillCard } from '@components';
import { RootState } from '@config';
import { buttonProps, trackEvent } from '@utils';

const { Title, Text } = Typography;

const ModeIcon = styled.div<{ $active?: boolean }>`
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 8px;
  font-size: 20px;
  color: ${({ $active }) => ($active ? '#fff' : 'var(--app-primary)')};
  background: ${({ $active }) =>
    $active ? 'var(--app-primary)' : 'var(--app-primary-tint)'};
`;

const ModeCard = styled(Card)`
  cursor: pointer;
  margin-bottom: 12px;
`;

type Mode = 'bill' | 'settlement';

const Menu: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const bill = useSelector((state: RootState) => state.bill);
  const party = useSelector((state: RootState) => state.settlement);

  const open = (mode: Mode, source: 'menu' | 'continue') => {
    trackEvent('menu_mode_selected', { mode, source });
    void navigate(mode === 'bill' ? '/bill' : '/settlement');
  };

  const hasBill = bill.items.length > 0 || bill.payers.length > 0;
  const hasParty = party.bills.length > 0 || party.payers.length > 0;

  const modes = [
    {
      mode: 'bill' as const,
      icon: <FileTextOutlined />,
      title: t('menu.splitBill.title'),
      description: t('menu.splitBill.description'),
    },
    {
      mode: 'settlement' as const,
      icon: <TeamOutlined />,
      title: t('menu.settlement.title'),
      description: t('menu.settlement.description'),
      tag: t('menu.new'),
    },
  ];

  const recent = [
    hasBill && {
      mode: 'bill' as const,
      title: bill.title,
      detail: t('menu.billSummary', {
        items: bill.items.length,
        payers: bill.payers.length,
      }),
    },
    hasParty && {
      mode: 'settlement' as const,
      title: party.title,
      detail: t('menu.partySummary', {
        bills: party.bills.length,
        payers: party.payers.length,
      }),
    },
  ].filter((entry) => !!entry);

  return (
    <BillCard
      top={
        <>
          <Title level={3} style={{ marginBottom: '0.25rem' }}>
            {t('menu.title')}
          </Title>
          <Text italic>{t('menu.description')}</Text>
          <div style={{ marginTop: '1rem' }}>
            {modes.map((mode) => (
              <ModeCard
                key={mode.mode}
                size="small"
                {...buttonProps(() => open(mode.mode, 'menu'))}
              >
                <Flex gap={14} align="center">
                  <ModeIcon $active={mode.mode === 'settlement'}>
                    {mode.icon}
                  </ModeIcon>
                  <Flex vertical flex={1} gap={2}>
                    <Flex align="center" gap={6} wrap>
                      <Text strong style={{ fontSize: 16 }}>
                        {mode.title}
                      </Text>
                      {mode.tag && (
                        <Tag color="purple" bordered={false}>
                          {mode.tag}
                        </Tag>
                      )}
                    </Flex>
                    <Text type="secondary">{mode.description}</Text>
                  </Flex>
                  <RightOutlined style={{ color: 'rgba(0, 0, 0, 0.45)' }} />
                </Flex>
              </ModeCard>
            ))}
          </div>
          {recent.length > 0 && (
            <>
              <Divider plain>{t('menu.continue')}</Divider>
              {recent.map((entry) => (
                <ModeCard
                  key={entry.mode}
                  size="small"
                  aria-label={`${t('menu.continue')}: ${entry.title}`}
                  {...buttonProps(() => open(entry.mode, 'continue'))}
                >
                  <Flex align="center" justify="space-between" gap={8}>
                    <Flex vertical>
                      <Text strong>{entry.title}</Text>
                      <Text type="secondary">{entry.detail}</Text>
                    </Flex>
                    <RightOutlined style={{ color: 'rgba(0, 0, 0, 0.45)' }} />
                  </Flex>
                </ModeCard>
              ))}
            </>
          )}
        </>
      }
      bottom={null}
    />
  );
};

export default Menu;
