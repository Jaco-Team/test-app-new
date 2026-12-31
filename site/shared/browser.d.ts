import type ymaps from 'yandex-maps';
import type { CheckoutWidgetConstructor } from '@/site/shared/lib/checkoutWidgetLoader';

type Connection = {
  effectiveType?: string;
  downlink?: number;
  rtt?: number;
  saveData?: boolean;
};

type TrackingPayload = Record<string, unknown> & {
  url?: string;
  referrer?: string;
};

declare global {
  interface Navigator {
    connection?: Connection;
    mozConnection?: Connection;
    webkitConnection?: Connection;
    userAgentData?: { mobile?: boolean };
  }

  interface Window {
    ymaps?: typeof ymaps;
    YooMoneyCheckoutWidget?: CheckoutWidgetConstructor;
    ym?: (id: number, event: string, ...args: unknown[]) => void;
    tgp?: (
      action: string,
      event: string,
      params?: Record<string, unknown>
    ) => void;
    _tmr?: Record<string, unknown>[];
    ymDataLayer?: unknown[];
    dataLayer?: unknown[];
    umami?: {
      track: (
        name: string,
        data?: Record<string, string | number | boolean>
      ) => Promise<unknown> | undefined;
    };
    __jacoUmamiBeforeSend?: (
      type: string,
      payload: TrackingPayload
    ) => TrackingPayload | null;
    __JACO_YMAPS_FAILED?: boolean;
    __JACO_YM_USER_ID_TIMER?: number;
    __JACO_SENTRY_HANDLERS_INSTALLED?: boolean;
    __JACO_CHUNK_SENTRY_CACHE?: Record<string, number>;
    __JACO_INTERNET_ISSUE_CACHE?: Record<string, number>;
    __jacoCancelEarlyCategoryClick?: () => void;
    __jacoHomeCategorySelection?: { city: string; target: string };
  }

  interface MouseEvent {
    __jacoEarlyCategoryClick?: boolean;
  }
}
