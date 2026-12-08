import { Flex, Form, Input, InputRef, Modal, Segmented, Select } from 'antd';
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import styled from 'styled-components';

import { useBlurOnKeyboardClose, useRevalidateOnLanguageChange } from '@hooks';
import { IPayment } from '@interfaces';
import {
  ACCOUNT_NUMBER_MAX_LENGTH,
  allowDigitsOnly,
  BANKS,
  formatAccountNumber,
  getBank,
  getBankName,
  isValidAccountNumber,
  toDigits,
  trackEvent,
} from '@utils';
import BankBadge from './BankBadge';

const BankName = styled.span`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

type Method = IPayment['method'];

interface PaymentForm {
  promptPayId?: string;
  bankId?: string;
  accountNumber?: string;
}

interface Props {
  open: boolean;
  title: string;
  /** What is saved now, to start the form from */
  payment?: IPayment;
  onSave: (payment: IPayment) => void;
  onCancel: () => void;
}

/**
 * Adds or changes where someone gets paid, as a PromptPay ID or a bank
 * account. Split a bill and Net Settlement both use it.
 */
const PaymentModal: React.FC<Props> = ({
  open,
  title,
  payment,
  onSave,
  onCancel,
}) => {
  const { t, i18n } = useTranslation();
  const [form] = Form.useForm<PaymentForm>();
  const [method, setMethod] = useState<Method>('promptpay');
  const numberInputRef = useRef<InputRef>(null);
  useRevalidateOnLanguageChange(form);
  useBlurOnKeyboardClose(
    () => numberInputRef.current?.input,
    open && method === 'bank',
  );

  // Start from what is saved, each time the modal opens
  useEffect(() => {
    if (!open) return;
    form.resetFields();
    setMethod(payment?.method ?? 'promptpay');
    if (payment?.method === 'promptpay') {
      form.setFieldsValue({ promptPayId: payment.promptPayId });
    } else if (payment?.method === 'bank') {
      form.setFieldsValue({
        bankId: payment.bankId,
        accountNumber: formatAccountNumber(payment.accountNumber),
      });
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = () => {
    const fields: (keyof PaymentForm)[] =
      method === 'promptpay' ? ['promptPayId'] : ['bankId', 'accountNumber'];
    form
      .validateFields(fields)
      .then((values) => {
        onSave(
          method === 'promptpay'
            ? { method, promptPayId: toDigits(values.promptPayId ?? '') }
            : {
                method,
                bankId: values.bankId ?? '',
                accountNumber: toDigits(values.accountNumber ?? ''),
              },
        );
      })
      .catch(() => {
        trackEvent('form_validation_failed', { form: 'payment' });
      });
  };

  return (
    <Modal
      open={open}
      title={title}
      okText={t('common.button.save')}
      cancelText={t('common.button.cancel')}
      onOk={save}
      onCancel={onCancel}
    >
      <Flex vertical gap={16} style={{ marginTop: 8 }}>
        <Segmented<Method>
          block
          value={method}
          onChange={setMethod}
          options={[
            { value: 'promptpay', label: 'PromptPay' },
            { value: 'bank', label: t('result.payment.bankAccount.label') },
          ]}
        />
        <Form form={form} layout="vertical" requiredMark={false}>
          {method === 'promptpay' ? (
            <Form.Item
              name="promptPayId"
              label={t('result.payment.promptPay.inputLabel')}
              // A phone number has 10 digits, a national ID 13, an e-wallet ID 15.
              // Cut here, not with maxLength, so pasted dashes do not use up the limit
              normalize={(value: string) => toDigits(value).slice(0, 15)}
              rules={[
                {
                  required: true,
                  message: t('result.payment.promptPay.inputError'),
                },
                {
                  pattern: /^(\d{10}|\d{13}|\d{15})$/,
                  message: t('result.payment.promptPay.formatError'),
                },
              ]}
            >
              <Input
                inputMode="numeric"
                autoComplete="off"
                onKeyDown={allowDigitsOnly}
              />
            </Form.Item>
          ) : (
            <>
              <Form.Item
                name="bankId"
                label={t('result.payment.bankAccount.bankLabel')}
                rules={[
                  {
                    required: true,
                    message: t('result.payment.bankAccount.bankError'),
                  },
                ]}
              >
                <Select
                  placeholder={t('result.payment.bankAccount.bankPlaceholder')}
                  // The list is short, so render every bank, not only the ones in view
                  virtual={false}
                  onChange={() => {
                    // Check what is already typed against the new bank's digit range
                    if (form.getFieldValue('accountNumber')) {
                      void form.validateFields(['accountNumber']);
                    }
                  }}
                  options={BANKS.map((bank) => ({
                    value: bank.id,
                    label: (
                      <Flex align="center" gap={8} style={{ minWidth: 0 }}>
                        <BankBadge bank={bank} size={22} />
                        <BankName>{getBankName(bank, i18n.language)}</BankName>
                      </Flex>
                    ),
                  }))}
                />
              </Form.Item>
              <Form.Item
                name="accountNumber"
                label={t('result.payment.bankAccount.numberLabel')}
                // Check on blur, so the error does not show while the number is half typed
                validateTrigger="onBlur"
                normalize={(value: string) => formatAccountNumber(value)}
                rules={[
                  {
                    required: true,
                    message: t('result.payment.bankAccount.numberError'),
                  },
                  ({ getFieldValue }) => ({
                    // Read the bank from the form, because a bank change validates
                    // before the component renders with the new bank
                    validator: (_, value: string | undefined) => {
                      const bank = getBank(getFieldValue('bankId') as string);
                      return !value ||
                        !bank ||
                        isValidAccountNumber(value, bank)
                        ? Promise.resolve()
                        : Promise.reject(
                            new Error(
                              t('result.payment.bankAccount.numberFormatError'),
                            ),
                          );
                    },
                  }),
                ]}
              >
                <Input
                  ref={numberInputRef}
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={ACCOUNT_NUMBER_MAX_LENGTH}
                  onKeyDown={allowDigitsOnly}
                  onChange={() => {
                    // Once an error shows, clear it as soon as the number is fixed
                    if (form.getFieldError('accountNumber').length > 0) {
                      void form.validateFields(['accountNumber']);
                    }
                  }}
                  placeholder="XXX-X-XXXXX-X"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                />
              </Form.Item>
            </>
          )}
        </Form>
      </Flex>
    </Modal>
  );
};

export default PaymentModal;
