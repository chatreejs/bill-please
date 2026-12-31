import { DeleteOutlined } from '@ant-design/icons';
import {
  Button,
  Checkbox,
  Flex,
  Form,
  Input,
  InputNumber,
  Typography,
} from 'antd';
import Modal from 'antd/es/modal/Modal';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import styled from 'styled-components';
import { uuidv7 } from 'uuidv7';

import { useBillScope } from '@components';
import { RootState } from '@config';
import { ModalType } from '@enums';
import { IBillItem, IBillItemForm } from '@interfaces';
import { addItem, editItem, removeItem } from '@slices';
import {
  calculateService,
  calculateVat,
  currencyFormat,
  trackEvent,
} from '@utils';

const { Text } = Typography;

const FormWrapper = styled.div`
  margin-top: 1rem;
  display: flex;
  flex-direction: column;
`;

// Block typing anything except digits, dots and commas
const blockNonNumeric = (event: React.FormEvent<HTMLInputElement>) => {
  const { data } = event.nativeEvent as InputEvent;
  if (data && /[^\d.,]/.test(data)) event.preventDefault();
};

const parsePositiveNumber = (value?: string) =>
  (value ?? '').replace(/[^\d.]/g, '');

interface Props {
  mode: ModalType;
  /** The user enters a positive amount, and the form saves it as a negative price */
  isDiscount: boolean;
  isOpen: boolean;
  itemId?: string;
  onClose: () => void;
}

const ItemListModal: React.FC<Props> = ({
  mode,
  isDiscount,
  isOpen,
  itemId,
  onClose,
}) => {
  const { t } = useTranslation();
  const defaultVatPercentage = useSelector(
    (state: RootState) => state.app.vatPercentage,
  );
  const {
    bill: { items: billItems },
    dispatch,
  } = useBillScope();
  const [form] = Form.useForm<IBillItemForm>();
  const [isVat, setIsVat] = useState(false);
  const [isService, setIsService] = useState(false);
  // Whether to show the quantity, service charge and VAT fields. A discount hides
  // them unless it already has a value for one, as a scanned receipt item can
  const [hasDetails, setHasDetails] = useState(true);
  const [approxVat, setApproxVat] = useState(0);
  const [approxService, setApproxService] = useState(0);

  const initialValues: IBillItemForm = {
    name: '',
    quantity: isDiscount ? 1 : undefined,
    price: undefined,
    isVat: false,
    isService: false,
    vatPercentage: defaultVatPercentage,
    servicePercentage: 10,
  };

  const onFormValuesChange = (
    changedValues: IBillItemForm,
    values: IBillItemForm,
  ) => {
    if ('isVat' in changedValues) {
      const isVat = changedValues.isVat!;
      setIsVat(isVat);
      form.setFieldsValue({ vatPercentage: isVat ? defaultVatPercentage : 0 });
    }
    if ('isService' in changedValues) {
      const isService = changedValues.isService!;
      setIsService(isService);
      form.setFieldsValue({ servicePercentage: isService ? 10 : 0 });
    }
    const vatPercentage = form.getFieldValue('vatPercentage') as number;
    const servicePercentage = form.getFieldValue('servicePercentage') as number;
    const price = isDiscount ? -values.price! : values.price!;
    const approxVat = calculateVat(
      price,
      form.getFieldValue('quantity') as number,
      servicePercentage,
      vatPercentage,
    );
    const approxService = price * values.quantity! * (servicePercentage / 100);
    setApproxVat(isNaN(approxVat) ? 0 : approxVat);
    setApproxService(isNaN(approxService) ? 0 : approxService);
  };

  const saveItem = () => {
    form
      .validateFields()
      .then(() => {
        const formData = form.getFieldsValue(true) as IBillItemForm;
        trackEvent(mode === ModalType.Create ? 'item_added' : 'item_edited', {
          has_service: !!formData.isService,
          has_vat: !!formData.isVat,
          is_discount: isDiscount,
          quantity: formData.quantity!,
        });
        const price = isDiscount ? -formData.price! : formData.price!;
        const quantity = formData.quantity!;
        const servicePercentage = formData.isService
          ? formData.servicePercentage!
          : 0;
        const vatPercentage = formData.isVat ? formData.vatPercentage! : 0;
        const item: IBillItem = {
          id: mode === ModalType.Create ? uuidv7() : itemId!,
          name: formData.name,
          quantity,
          price,
          vat: formData.isVat
            ? calculateVat(price, quantity, servicePercentage, vatPercentage)
            : 0,
          vatPercentage,
          service: calculateService(price, quantity, servicePercentage),
          servicePercentage,
        };
        dispatch(mode === ModalType.Create ? addItem(item) : editItem(item));
        onClose();
      })
      .catch(() => {
        trackEvent('form_validation_failed', { form: 'item' });
      });
  };

  const deleteItem = () => {
    trackEvent('item_deleted');
    dispatch(removeItem(itemId!));
    onClose();
  };

  useEffect(() => {
    if (isOpen) {
      if (mode === ModalType.Edit && itemId) {
        const item = billItems.find((item) => item.id === itemId)!;
        form.setFieldsValue({
          name: item.name,
          quantity: item.quantity,
          price: Math.abs(item.price),
          isVat: item.vatPercentage > 0,
          isService: item.servicePercentage > 0,
          vatPercentage: item.vatPercentage,
          servicePercentage: item.servicePercentage,
        });
        setHasDetails(
          !isDiscount ||
            item.quantity !== 1 ||
            item.servicePercentage > 0 ||
            item.vatPercentage > 0,
        );
        setIsService(item.servicePercentage > 0);
        setIsVat(item.vatPercentage > 0);
        setApproxService(
          calculateService(item.price, item.quantity, item.servicePercentage),
        );
        setApproxVat(
          calculateVat(
            item.price,
            item.quantity,
            item.servicePercentage,
            item.vatPercentage,
          ),
        );
      } else {
        form.setFieldsValue(initialValues);
        setHasDetails(!isDiscount);
        setIsVat(false);
        setIsService(false);
        setApproxVat(defaultVatPercentage);
        setApproxService(10);
      }
    }

    return () => {
      form.resetFields();
      setIsVat(false);
    };
  }, [isOpen, mode, itemId, isDiscount]);

  return (
    <Modal
      title={
        mode === ModalType.Create
          ? t(`home.itemList.modal.title.${isDiscount ? 'addDiscount' : 'add'}`)
          : t(
              `home.itemList.modal.title.${isDiscount ? 'editDiscount' : 'edit'}`,
            )
      }
      open={isOpen}
      onOk={saveItem}
      onCancel={onClose}
      okText={t('common.button.save')}
      cancelText={t('common.button.cancel')}
      forceRender
    >
      <FormWrapper>
        <Form
          name="itemListForm"
          form={form}
          layout="vertical"
          size="large"
          onValuesChange={onFormValuesChange}
        >
          <Form.Item
            name="name"
            label={t(
              `home.itemList.modal.form.${isDiscount ? 'discountName' : 'name'}`,
            )}
            rules={[
              {
                required: true,
                message: t(
                  `home.itemList.modal.form.${isDiscount ? 'discountNameError' : 'nameError'}`,
                ),
              },
            ]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            name="price"
            label={t(
              `home.itemList.modal.form.${isDiscount ? 'discountPrice' : 'price'}`,
            )}
            rules={[
              {
                required: true,
                message: t(
                  `home.itemList.modal.form.${isDiscount ? 'discountPriceError' : 'priceError'}`,
                ),
              },
              // The item table opens a price of 0 as a normal item, not a discount
              ...(isDiscount
                ? [
                    {
                      validator: (_: unknown, value?: number) =>
                        value === 0
                          ? Promise.reject(
                              new Error(
                                t(
                                  'home.itemList.modal.form.discountPriceError',
                                ),
                              ),
                            )
                          : Promise.resolve(),
                    },
                  ]
                : []),
            ]}
          >
            <InputNumber<number>
              min={0}
              inputMode="decimal"
              parser={(value) =>
                parsePositiveNumber(value) as unknown as number
              }
              onBeforeInput={blockNonNumeric}
              style={{ width: '100%' }}
            />
          </Form.Item>
          {hasDetails && (
            <>
              <Form.Item
                name="quantity"
                label={t('home.itemList.modal.form.quantity')}
                rules={[
                  {
                    required: true,
                    message: t('home.itemList.modal.form.quantityError'),
                  },
                ]}
              >
                <InputNumber min={1} style={{ width: '100%' }} />
              </Form.Item>
              <Flex gap={6}>
                <Form.Item
                  name="isService"
                  valuePropName="checked"
                  style={{ marginBottom: 6, maxWidth: '50vw' }}
                >
                  <Checkbox>
                    {t('home.itemList.modal.form.isService')} (%)
                  </Checkbox>
                </Form.Item>
                {isService && (
                  <>
                    <Form.Item
                      name="servicePercentage"
                      style={{ marginBottom: 6 }}
                    >
                      <InputNumber style={{ width: '3.5rem' }} />
                    </Form.Item>
                    <Form.Item style={{ marginBottom: 6 }}>
                      <Text type="secondary">
                        ≈ {currencyFormat(approxService)}
                      </Text>
                    </Form.Item>
                  </>
                )}
              </Flex>
              <Flex gap={6}>
                <Form.Item
                  name="isVat"
                  valuePropName="checked"
                  style={{ maxWidth: '50vw' }}
                >
                  <Checkbox>{t('home.itemList.modal.form.isVat')} (%)</Checkbox>
                </Form.Item>
                {isVat && (
                  <>
                    <Form.Item name="vatPercentage">
                      <InputNumber style={{ width: '3.5rem' }} />
                    </Form.Item>
                    <Form.Item>
                      <Text type="secondary">
                        ≈ {currencyFormat(approxVat)}
                      </Text>
                    </Form.Item>
                  </>
                )}
              </Flex>
            </>
          )}
        </Form>
        {mode === ModalType.Edit && (
          <Button
            type="primary"
            size="middle"
            icon={<DeleteOutlined />}
            onClick={() => deleteItem()}
            danger
          >
            {t('home.itemList.modal.form.delete')}
          </Button>
        )}
      </FormWrapper>
    </Modal>
  );
};

export default ItemListModal;
