import ReactGA from 'react-ga4';

type AnalyticsEvent =
  // Funnel
  | 'bill_step_items_completed'
  | 'bill_step_mapping_completed'
  | 'bill_result_viewed'
  | 'bill_reset'
  | 'navigate_back'
  | 'menu_mode_selected'
  // Net Settlement
  | 'settlement_bill_added'
  | 'settlement_bill_deleted'
  | 'settlement_reset'
  | 'settlement_result_viewed'
  // Bill editing
  | 'item_added'
  | 'item_edited'
  | 'item_deleted'
  | 'items_bulk_deleted'
  | 'receipt_scan_started'
  | 'receipt_scan_succeeded'
  | 'receipt_scan_failed'
  | 'receipt_scan_cancelled'
  | 'receipt_scanner_busy_shown'
  | 'receipt_items_imported'
  | 'payer_added'
  | 'payer_edited'
  | 'payer_deleted'
  | 'payers_bulk_deleted'
  | 'bill_title_edited'
  | 'home_tab_switched'
  // Mapping
  | 'mapping_select_all'
  | 'mapping_uneven_split'
  // Currency
  | 'currency_settings_opened'
  | 'main_currency_changed'
  | 'exchange_rate_added'
  | 'exchange_rate_removed'
  | 'display_currency_changed'
  // Payment & sharing
  | 'payment_saved'
  | 'payment_removed'
  | 'bank_account_copied'
  | 'share'
  | 'bill_image_downloaded'
  | 'share_failed'
  // App
  | 'language_changed'
  | 'language_detected'
  | 'update_prompt_shown'
  | 'update_accepted'
  | 'app_installed_pwa'
  | 'app_launched'
  // Errors
  | 'app_error'
  | 'form_validation_failed';

type AnalyticsParams = Record<string, string | number | boolean>;

const PAGE_TITLES: Record<string, string> = {
  '/': 'Home',
  '/mapping': 'Mapping',
  '/result': 'Result',
  '/tos': 'Terms of Service',
  '/privacy': 'Privacy',
};

let isInitialized = false;

// Lazily initialize so events fired before App mounts are not lost.
// Never pass personal data (bill title, item/payer names, PromptPay ID, bank account number) here.
const ensureInitialized = (): boolean => {
  if (isInitialized) return true;
  const gaMeasurementId = process.env.VITE_APP_GA_MEASUREMENT_ID;
  if (!gaMeasurementId) return false;
  ReactGA.initialize(gaMeasurementId, {
    gtagOptions: {
      // trackPageView sends every page view, the first one included. Without
      // this, gtag also sends one on init and the first page counts twice
      send_page_view: false,
      // Only set debug_mode in dev, because GA treats any value, even false,
      // as debug. The GA4 "Developer traffic" data filter drops debug events
      ...(import.meta.env.DEV ? { debug_mode: true } : {}),
    },
  });
  isInitialized = true;
  return true;
};

export const trackEvent = (name: AnalyticsEvent, params?: AnalyticsParams) => {
  if (!ensureInitialized()) return;
  ReactGA.event(name, params);
};

export const trackPageView = (path: string) => {
  if (!ensureInitialized()) return;
  // react-ga4 names the hit 'pageview' and sends it to GA4 as page_view. It
  // drops any other name with "Send command doesn't exist"
  ReactGA.send({
    hitType: 'pageview',
    page: path,
    title: PAGE_TITLES[path] ?? path,
  });
};

// GA4 truncates event parameter values longer than 100 characters.
const MAX_PARAM_LENGTH = 100;

export const trackError = (source: string, error: unknown, fatal = false) => {
  const message = error instanceof Error ? error.message : String(error);
  trackEvent('app_error', {
    error_source: source,
    error_message: message.slice(0, MAX_PARAM_LENGTH),
    fatal,
  });
};

export const getTotalBucket = (total: number): string => {
  if (total < 500) return '<500';
  if (total < 2000) return '500-2k';
  if (total < 10000) return '2k-10k';
  return '>10k';
};
