import { PlusOutlined, TagOutlined } from '@ant-design/icons';
import { App, Button, Flex, Popconfirm, Table, Tooltip } from 'antd';
import Column from 'antd/es/table/Column';
import { TableRowSelection } from 'antd/es/table/interface';
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import styled, { keyframes } from 'styled-components';

import {
  ActionButtonWrapper,
  ButtonWrapper,
  TableCard,
  useBillScope,
} from '@components';
import { ModalType } from '@enums';
import { useReceiptScannerStatus, useTurnstile } from '@hooks';
import { IBillItem, IReceiptScanProgress } from '@interfaces';
import { addItems, removeAllItems, removeItems } from '@slices';
import {
  currencyFormat,
  getReceiptScanFailureReason,
  receiptItemToBillItem,
  scanReceipt,
  trackEvent,
} from '@utils';
import AiButton from './AiButton';
import ItemListModal from './ItemListModal';
import ReceiptImportModal from './ReceiptImportModal';
import TurnstileVerifying from './TurnstileVerifying';

const revealButton = keyframes`
  from {
    opacity: 0;
    transform: translateY(-4px) scale(0.98);
  }
  to {
    opacity: 1;
    transform: none;
  }
`;

const RevealWrapper = styled.div`
  display: flex;
  flex-direction: column;
  animation: ${revealButton} 0.35s ease-out;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

// A disabled button fires no mouse events, so the Tooltip attaches to this wrapper.
// pointer-events: none on the button lets taps and hovers reach it.
const TooltipTarget = styled.div`
  display: flex;
  flex-direction: column;

  & > button:disabled {
    pointer-events: none;
  }
`;

// The widget's iframe must stay in the DOM for Cloudflare to run, so hide the
// container instead of removing it, unless the visitor has to tap the widget
const TurnstileContainer = styled.div<{ $isVisible: boolean }>`
  display: flex;
  justify-content: center;
  ${({ $isVisible }) =>
    !$isVisible &&
    `
    height: 0;
    overflow: hidden;
    visibility: hidden;
  `}

  &:empty {
    display: none;
  }
`;

const SummaryContainer = styled.div`
  margin-bottom: 0.5rem;
  padding: 0 8px;
  font-size: 12px;
`;

const ItemTable: React.FC = () => {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const {
    bill: { items: billItems },
    dispatch,
  } = useBillScope();

  const [isShowCheckbox, setIsShowCheckbox] = useState<boolean>(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);

  const [isModalVisible, setIsModalVisible] = useState<boolean>(false);
  const [modalMode, setModalMode] = useState<ModalType>(ModalType.Create);
  const [isDiscount, setIsDiscount] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState<string>();

  // The server pushes each change of its LLM queue, so the button re-enables
  // without a page reload as soon as the queue has room again
  const { status: scannerStatus, isHealthy: isReceiptApiHealthy } =
    useReceiptScannerStatus();
  const isReceiptScannerBusy = scannerStatus?.busy === true;
  // True when the status stream is open and the server's OCR and LLM are up.
  // Older servers don't send `available`, so a missing value counts as up
  const isReceiptScannerAvailable =
    isReceiptApiHealthy && scannerStatus?.available !== false;

  // Only offer "Add from bill" to visitors who pass Turnstile
  const {
    containerRef: turnstileRef,
    getToken: getTurnstileToken,
    status: turnstileStatus,
    isWidgetVisible: isTurnstileVisible,
  } = useTurnstile('receipt_scan');

  // Count how often visitors find "Add from bill" disabled by a full queue,
  // once each time the button turns busy
  useEffect(() => {
    if (turnstileStatus !== 'passed' || !isReceiptScannerBusy || isScanning) {
      return;
    }
    trackEvent('receipt_scanner_busy_shown', {
      active: scannerStatus?.queue?.active ?? 0,
      waiting: scannerStatus?.queue?.waiting ?? 0,
    });
    // Track the change to busy, not every status event that repeats it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReceiptScannerBusy, turnstileStatus]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const scanRequestRef = useRef(0);
  // Aborts the scan request, so the server stops OCR and the LLM too
  const scanAbortRef = useRef<AbortController>(undefined);
  useEffect(() => () => scanAbortRef.current?.abort(), []);
  // When the current scan started, for duration_ms in analytics
  const scanStartedAtRef = useRef(0);
  const scanDurationMs = () =>
    Math.round(performance.now() - scanStartedAtRef.current);
  const [isImportModalVisible, setIsImportModalVisible] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [scannedItems, setScannedItems] = useState<IBillItem[]>([]);
  const [scanProgress, setScanProgress] = useState<IReceiptScanProgress>();
  const [scanId, setScanId] = useState(0);

  const [total, setTotal] = useState(0);
  const [service, setService] = useState(0);
  const [vat, setVat] = useState(0);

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

  const toggleCheckbox = () => {
    setIsShowCheckbox(!isShowCheckbox);
    setSelectedRowKeys([]);
  };

  const onSelectChange = (newSelectedRowKeys: React.Key[]) => {
    setSelectedRowKeys(newSelectedRowKeys);
  };

  const rowSelection: TableRowSelection<IBillItem> = {
    selectedRowKeys,
    onChange: onSelectChange,
  };

  const deleteItemList = () => {
    trackEvent('items_bulk_deleted', {
      count: selectedRowKeys.length || billItems.length,
      is_all:
        selectedRowKeys.length === 0 ||
        selectedRowKeys.length === billItems.length,
    });
    if (selectedRowKeys.length === 0) {
      dispatch(removeAllItems());
      setSelectedRowKeys([]);
    } else if (selectedRowKeys?.length > 0) {
      const idList = selectedRowKeys.map((key) => key.toString());
      dispatch(removeItems(idList));
      setSelectedRowKeys([]);
    }
    toggleCheckbox();
  };

  const openModal = (mode: ModalType, isDiscount: boolean, id?: string) => {
    setIsDiscount(isDiscount);
    setModalMode(mode);
    setIsModalVisible(true);
    setSelectedItemId(id);
  };

  const closeModal = () => {
    setIsModalVisible(false);
    setSelectedItemId(undefined);
  };

  const onReceiptSelected = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    // Reset so selecting the same file again still fires onChange
    event.target.value = '';
    if (!file) return;

    const requestId = ++scanRequestRef.current;
    scanAbortRef.current?.abort();
    const scanAbort = new AbortController();
    scanAbortRef.current = scanAbort;
    scanStartedAtRef.current = performance.now();
    trackEvent('receipt_scan_started', {
      file_type: file.type || 'unknown',
      file_size_kb: Math.round(file.size / 1024),
    });
    setScannedItems([]);
    setScanProgress(undefined);
    setScanId(requestId);
    setIsScanning(true);

    // Verify before opening the modal so a managed challenge, if Cloudflare
    // asks for one, shows under the buttons instead of behind the modal mask
    let turnstileToken: string | undefined;
    try {
      turnstileToken = await getTurnstileToken();
    } catch {
      if (requestId !== scanRequestRef.current) return;
      trackEvent('receipt_scan_failed', {
        reason: 'turnstile',
        duration_ms: scanDurationMs(),
      });
      void message.error(t('home.itemList.importModal.verifyError'));
      setIsScanning(false);
      return;
    }
    if (requestId !== scanRequestRef.current) return;

    setIsImportModalVisible(true);
    try {
      const receiptItems = await scanReceipt(
        file,
        turnstileToken,
        (next) => {
          if (requestId === scanRequestRef.current) setScanProgress(next);
        },
        scanAbort.signal,
      );
      // Ignore results from a scan the user already cancelled
      if (requestId !== scanRequestRef.current) return;
      trackEvent('receipt_scan_succeeded', {
        count: receiptItems.length,
        duration_ms: scanDurationMs(),
      });
      setScannedItems(receiptItems.map(receiptItemToBillItem));
    } catch (error) {
      if (requestId !== scanRequestRef.current) return;
      const reason = getReceiptScanFailureReason(error);
      const isBusy = reason === 'busy';
      const isUnavailable = reason === 'unavailable';
      trackEvent('receipt_scan_failed', {
        reason,
        duration_ms: scanDurationMs(),
      });
      void message.error(
        t(
          isBusy
            ? 'home.itemList.importModal.busy'
            : isUnavailable
              ? 'home.itemList.importModal.unavailable'
              : 'home.itemList.importModal.error',
        ),
      );
      setIsImportModalVisible(false);
    } finally {
      if (requestId === scanRequestRef.current) setIsScanning(false);
    }
  };

  const closeImportModal = () => {
    if (isScanning) {
      trackEvent('receipt_scan_cancelled', { duration_ms: scanDurationMs() });
    }
    scanRequestRef.current++;
    scanAbortRef.current?.abort();
    setIsScanning(false);
    setIsImportModalVisible(false);
  };

  const importScannedItems = (items: IBillItem[]) => {
    trackEvent('receipt_items_imported', {
      count: items.length,
      scanned_count: scannedItems.length,
    });
    dispatch(addItems(items));
    closeImportModal();
  };

  return (
    <>
      {billItems.length > 0 && (
        <ActionButtonWrapper>
          {isShowCheckbox && (
            <Popconfirm
              title={t('home.itemList.popup.deleteTitle')}
              description={
                selectedRowKeys.length === 0
                  ? t('home.itemList.popup.deleteAll')
                  : t('home.itemList.popup.deleteSelected', {
                      count: selectedRowKeys.length,
                    })
              }
              onConfirm={deleteItemList}
              okText={t('common.button.ok')}
              cancelText={t('common.button.cancel')}
            >
              <Button danger>
                {selectedRowKeys.length > 0
                  ? t('home.itemList.button.deleteSelected')
                  : t('home.itemList.button.deleteAll')}
              </Button>
            </Popconfirm>
          )}
          <Button type="default" onClick={toggleCheckbox}>
            {isShowCheckbox
              ? t('common.button.cancel')
              : t('home.itemList.button.select')}
          </Button>
        </ActionButtonWrapper>
      )}
      {billItems.length > 0 && (
        <>
          <TableCard>
            <Table
              dataSource={billItems}
              pagination={false}
              size="small"
              rowSelection={isShowCheckbox ? rowSelection : undefined}
              rowKey={(record) => record.id}
              onRow={(record) => {
                return {
                  onClick: () => {
                    openModal(ModalType.Edit, record.price < 0, record.id);
                  },
                };
              }}
            >
              <Column
                title={t('home.itemList.table.name')}
                key="name"
                dataIndex="name"
              />
              <Column
                title={t('common.text.quantity')}
                key="quantity"
                dataIndex="quantity"
                align="right"
              />
              <Column
                title={t('home.itemList.table.price')}
                key="total"
                dataIndex="total"
                align="right"
                render={(price: number) => {
                  return currencyFormat(price);
                }}
              />
            </Table>
          </TableCard>
          <SummaryContainer>
            <Flex vertical>
              {(service > 0 || vat > 0) && (
                <Flex justify="space-between">
                  <span>{t('common.text.subTotal')}:</span>
                  <span>{currencyFormat(total - service - vat)}</span>
                </Flex>
              )}
              {service > 0 && (
                <Flex justify="space-between">
                  <span>{t('common.text.service')}:</span>
                  <span>{currencyFormat(service)}</span>
                </Flex>
              )}
              {vat > 0 && (
                <Flex justify="space-between">
                  <span>{t('common.text.vat')}:</span>
                  <span>{currencyFormat(vat)}</span>
                </Flex>
              )}
              <Flex justify="space-between">
                <span>
                  <b>{t('common.text.total')}:</b>
                </span>
                <span>
                  <b>{currencyFormat(total)}</b>
                </span>
              </Flex>
            </Flex>
          </SummaryContainer>
        </>
      )}
      <ButtonWrapper>
        <Button
          type="dashed"
          size="large"
          icon={<PlusOutlined />}
          onClick={() => openModal(ModalType.Create, false)}
        >
          {t('home.itemList.button.add')}
        </Button>
        <Button
          type="dashed"
          size="large"
          icon={<TagOutlined />}
          onClick={() => openModal(ModalType.Create, true)}
        >
          {t('home.itemList.button.addDiscount')}
        </Button>
        {(turnstileStatus === 'verifying' ||
          turnstileStatus === 'interactive') && (
          <TurnstileVerifying
            isInteractive={turnstileStatus === 'interactive'}
          />
        )}
        {turnstileStatus === 'passed' && (
          <RevealWrapper>
            <Tooltip
              title={
                !isReceiptScannerAvailable
                  ? t('home.itemList.importModal.unavailable')
                  : isReceiptScannerBusy && !isScanning
                    ? t('home.itemList.importModal.busy')
                    : undefined
              }
            >
              <TooltipTarget data-testid="add-from-bill-target">
                <AiButton
                  size="large"
                  loading={isScanning}
                  disabled={!isReceiptScannerAvailable || isReceiptScannerBusy}
                  onClick={() => fileInputRef.current?.click()}
                  block
                  badge={t('home.itemList.button.beta')}
                >
                  {t('home.itemList.button.addFromBill')}
                </AiButton>
              </TooltipTarget>
            </Tooltip>
          </RevealWrapper>
        )}
        {/* image/* lets mobile browsers offer both camera and photo library */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(event) => void onReceiptSelected(event)}
        />
      </ButtonWrapper>
      <TurnstileContainer ref={turnstileRef} $isVisible={isTurnstileVisible} />
      <ItemListModal
        mode={modalMode}
        isDiscount={isDiscount}
        isOpen={isModalVisible}
        itemId={selectedItemId}
        onClose={closeModal}
      />
      <ReceiptImportModal
        isOpen={isImportModalVisible}
        isLoading={isScanning}
        scanId={scanId}
        progress={scanProgress}
        items={scannedItems}
        onConfirm={importScannedItems}
        onClose={closeImportModal}
      />
    </>
  );
};

export default ItemTable;
