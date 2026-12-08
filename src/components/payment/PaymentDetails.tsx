import { PlusOutlined } from '@ant-design/icons';
import { Button, Flex, QRCode, Typography } from 'antd';
import generatePayload from 'promptpay-qr';
import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import styled from 'styled-components';

import { IPayment } from '@interfaces';
import {
  formatAccountNumber,
  getBank,
  getBankName,
  trackError,
  trackEvent,
} from '@utils';
import { TextButton } from '../ui/TextButton';
import BankBadge from './BankBadge';
import PromptPayLogo from '/src/assets/images/PromptPay-logo.png';
import ThaiQRPayment from '/src/assets/images/thai-qr-payment.png';

const { Text } = Typography;

const PaymentWrapper = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 16px;
  background: #fefefe;
  border-radius: 16px;
  box-shadow: 0 0 3px 0 rgba(0, 0, 0, 0.1);
`;

/** ShareBill leaves the add, change and remove buttons out of the image */
const ACTION_CLASS = 'payment-action';

interface Props {
  payment?: IPayment;
  /** The text above the QR or the account. It defaults to "Scan QR Code to pay" or "Transfer to" */
  heading?: string;
  /** The button shown while there is no payment */
  addLabel: string;
  /** The details' name for screen readers */
  label?: string;
  onEdit: () => void;
  onRemove: () => void;
}

/**
 * Where someone gets paid, as a PromptPay QR or a bank account with a copy
 * button, or a button to add it. Split a bill and Net Settlement both use it.
 */
const PaymentDetails: React.FC<Props> = ({
  payment,
  heading,
  addLabel,
  label,
  onEdit,
  onRemove,
}) => {
  const { t, i18n } = useTranslation();

  const qrPayload = useMemo(() => {
    if (payment?.method !== 'promptpay') return undefined;
    try {
      return generatePayload(payment.promptPayId, {});
    } catch (error) {
      trackError('promptpay', error);
      return undefined;
    }
  }, [payment]);

  if (!payment) {
    return (
      <Button
        className={ACTION_CLASS}
        type="dashed"
        block
        icon={<PlusOutlined />}
        onClick={onEdit}
      >
        {addLabel}
      </Button>
    );
  }

  const bank = payment.method === 'bank' ? getBank(payment.bankId) : undefined;

  return (
    <PaymentWrapper aria-label={label}>
      <Text>
        {heading ??
          (payment.method === 'promptpay'
            ? t('result.payment.qr.scanToPay')
            : t('result.payment.bankAccount.transferTo'))}
      </Text>
      {payment.method === 'promptpay' && qrPayload && (
        <>
          <img src={ThaiQRPayment} alt="ThaiQRPayment" style={{ width: 140 }} />
          <img src={PromptPayLogo} alt="PromptPay" style={{ width: 60 }} />
          <QRCode type="svg" bordered={false} value={qrPayload} size={160} />
        </>
      )}
      {payment.method === 'bank' && bank && (
        <>
          <Flex align="center" gap={8}>
            <BankBadge bank={bank} size={32} />
            <Text strong>{getBankName(bank, i18n.language)}</Text>
          </Flex>
          <Text
            // antd keeps the copy button's label from the first render, so
            // mount it again when the language changes
            key={i18n.language}
            className="bank-account-number"
            style={{ fontSize: 22, fontVariantNumeric: 'tabular-nums' }}
            copyable={{
              text: payment.accountNumber,
              tooltips: [
                t('result.payment.bankAccount.copy'),
                t('result.payment.bankAccount.copied'),
              ],
              onCopy: () =>
                trackEvent('bank_account_copied', { bank: payment.bankId }),
            }}
          >
            {formatAccountNumber(payment.accountNumber)}
          </Text>
        </>
      )}
      <Flex className={ACTION_CLASS} gap={16}>
        <TextButton onClick={onEdit}>{t('result.payment.change')}</TextButton>
        <TextButton onClick={onRemove}>{t('result.payment.remove')}</TextButton>
      </Flex>
    </PaymentWrapper>
  );
};

export default PaymentDetails;
