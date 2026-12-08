import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PaymentDetails, PaymentModal } from '@components';
import { useBrowserStorage } from '@hooks';
import { IBankAccount, IPayment } from '@interfaces';
import { trackEvent } from '@utils';

const PAYMENT_KEY = 'payment';
const LEGACY_PROMPTPAY_KEY = 'promptPayId';
const LEGACY_BANK_ACCOUNT_KEY = 'bankAccount';

/**
 * The payment that the old form saved. That form kept a PromptPay ID and a
 * bank account apart and asked which one to show on each visit. PromptPay
 * wins when both exist, because the old form listed it first.
 */
const readLegacyPayment = (): IPayment | undefined => {
  try {
    const promptPayId = JSON.parse(
      localStorage.getItem(LEGACY_PROMPTPAY_KEY) ?? 'null',
    ) as string | null;
    const bankAccount = JSON.parse(
      localStorage.getItem(LEGACY_BANK_ACCOUNT_KEY) ?? 'null',
    ) as IBankAccount | null;
    if (promptPayId) return { method: 'promptpay', promptPayId };
    if (bankAccount?.bankId && bankAccount.accountNumber) {
      return { method: 'bank', ...bankAccount };
    }
  } catch {
    // A broken old value is the same as none
  }
  return undefined;
};

/** How the person who paid the bill gets paid back, saved on this device */
const Payment: React.FC = () => {
  const { t } = useTranslation();
  // Without a saved payment, start from the old form's values
  const [legacy] = useState(readLegacyPayment);
  const [payment, setPayment] = useBrowserStorage<IPayment | undefined>(
    PAYMENT_KEY,
    legacy,
    'local',
  );
  const [isEditing, setIsEditing] = useState(false);

  // Move the old values over once, so removing the payment sticks
  useEffect(() => {
    if (payment && !localStorage.getItem(PAYMENT_KEY)) setPayment(payment);
    localStorage.removeItem(LEGACY_PROMPTPAY_KEY);
    localStorage.removeItem(LEGACY_BANK_ACCOUNT_KEY);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <PaymentDetails
        payment={payment}
        addLabel={t('result.payment.add')}
        label={t('result.payment.title')}
        onEdit={() => setIsEditing(true)}
        onRemove={() => {
          trackEvent('payment_removed', { mode: 'bill' });
          setPayment(undefined);
        }}
      />
      <PaymentModal
        open={isEditing}
        title={t('result.payment.title')}
        payment={payment}
        onSave={(next) => {
          trackEvent('payment_saved', { mode: 'bill', method: next.method });
          setPayment(next);
          setIsEditing(false);
        }}
        onCancel={() => setIsEditing(false)}
      />
    </>
  );
};

export default Payment;
