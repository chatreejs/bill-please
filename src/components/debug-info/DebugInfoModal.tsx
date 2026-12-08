import { CopyOutlined } from '@ant-design/icons';
import { App, Button, Modal, Table } from 'antd';
import dayjs from 'dayjs';
import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import styled, { css, keyframes } from 'styled-components';

import { useApiHeartbeat } from '@hooks';
import { DeviceInfo, getBuildNumber, getDeviceInfo } from '@utils';
import packageJson from '../../../package.json';

const API_LABEL = 'API';

const beat = keyframes`
  0% {
    box-shadow: 0 0 0 0 rgba(82, 196, 26, 0.7);
    opacity: 1;
  }
  50% {
    opacity: 0.4;
  }
  100% {
    box-shadow: 0 0 0 10px rgba(82, 196, 26, 0);
    opacity: 1;
  }
`;

/** Green while the API answers, red while it doesn't, grey before the first answer */
const HeartbeatDot = styled.span<{ $alive?: boolean }>`
  display: inline-block;
  flex: none;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: ${({ $alive }) =>
    $alive === undefined ? '#bfbfbf' : $alive ? '#52c41a' : '#ff4d4f'};
  ${({ $alive }) =>
    $alive &&
    css`
      animation: ${beat} 1s ease-out;
    `}

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

interface DebugInfoModalProps {
  open: boolean;
  onClose: () => void;
}

const DebugInfoModal: React.FC<DebugInfoModalProps> = ({ open, onClose }) => {
  const { i18n } = useTranslation();
  const { message } = App.useApp();
  const [deviceInfo, setDeviceInfo] = useState<DeviceInfo>();
  const heartbeat = useApiHeartbeat(open);

  useEffect(() => {
    if (open) void getDeviceInfo().then(setDeviceInfo);
  }, [open]);

  const items = useMemo(() => {
    if (!open) return [];
    const isStandalone = window.matchMedia(
      '(display-mode: standalone)',
    ).matches;
    return [
      ['App version', `v${packageJson.version}`],
      ['Build number', getBuildNumber()],
      ['Build date', dayjs(BUILD_DATE).format('YYYY-MM-DD HH:mm:ss Z')],
      ['Environment', process.env.VITE_APP_ENV ?? 'local'],
      ['Device', deviceInfo?.device ?? '…'],
      ['OS', deviceInfo?.os ?? '…'],
      ['Browser', deviceInfo?.browser ?? '…'],
      ['Display mode', isStandalone ? 'standalone (PWA)' : 'browser'],
      ['Screen', `${window.screen.width}×${window.screen.height}`],
      ['Viewport', `${window.innerWidth}×${window.innerHeight}`],
      ['Pixel ratio', String(window.devicePixelRatio)],
      ['Touch points', String(navigator.maxTouchPoints)],
      ['App language', i18n.language],
      ['Browser language', navigator.languages.join(', ')],
      ['Timezone', Intl.DateTimeFormat().resolvedOptions().timeZone],
      ['Online', navigator.onLine ? 'yes' : 'no'],
      ['User agent', navigator.userAgent],
    ];
  }, [open, deviceInfo, i18n.language]);

  const apiStatus = (() => {
    if (!heartbeat.url) return 'not set';
    if (heartbeat.isAlive === undefined) return 'checking…';
    const time = heartbeat.checkedAt?.toISOString();
    return heartbeat.isAlive
      ? `ok · ${heartbeat.latencyMs} ms · ${time}`
      : `down · ${time}`;
  })();
  const rows = open
    ? [
        ...items,
        ['API URL', heartbeat.url ?? 'not set'],
        [API_LABEL, apiStatus],
      ]
    : items;

  const copyToClipboard = () => {
    const text = rows.map(([label, value]) => `${label}: ${value}`).join('\n');
    navigator.clipboard.writeText(text).then(
      () => void message.success('Copied debug info'),
      () => void message.error('Failed to copy'),
    );
  };

  return (
    <Modal
      title="Debug Info"
      open={open}
      onCancel={onClose}
      maskClosable={false}
      keyboard={false}
      centered
      footer={
        <Button icon={<CopyOutlined />} onClick={copyToClipboard}>
          Copy
        </Button>
      }
    >
      <Table
        size="small"
        bordered
        showHeader={false}
        pagination={false}
        rowKey="label"
        dataSource={rows.map(([label, value]) => ({ label, value }))}
        columns={[
          {
            dataIndex: 'label',
            width: 120,
            render: (label: string) => <strong>{label}</strong>,
          },
          {
            dataIndex: 'value',
            render: (value: string, row: { label: string }) =>
              row.label === API_LABEL ? (
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <HeartbeatDot
                    // A new key restarts the blink on each answer
                    key={heartbeat.beats}
                    $alive={heartbeat.isAlive}
                    data-testid="api-heartbeat"
                    data-alive={heartbeat.isAlive}
                  />
                  {value}
                </span>
              ) : (
                <span style={{ wordBreak: 'break-all' }}>{value}</span>
              ),
          },
        ]}
      />
    </Modal>
  );
};

export default DebugInfoModal;
