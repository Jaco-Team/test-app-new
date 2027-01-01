import { analyticsUrl } from '@/site/shared/analytics/analyticsUrl';
import { isTrackingRestrictedPage } from '@/site/shared/routing/tracking';
import { useEffect, useRef } from 'react';
import { useRouter } from 'next/router';
import * as Sentry from '@sentry/nextjs';
import { useProfileStore } from '@/site/entities/session';
import {
  INTERNET_ISSUE_EVENT_NAME,
  getClientNetworkContext,
  isCustomSentryMonitoringEnabled,
  isRecoverableNavigationError,
  maybeReloadAfterChunkError,
} from '@/site/shared/monitoring/clientMonitoring';
import { hitAll, reachGoal } from '@/site/shared/analytics/metrika';

type InternetIssue = Partial<
  Record<
    | 'type'
    | 'module'
    | 'source'
    | 'code'
    | 'requestType'
    | 'status'
    | 'resourceUrl'
    | 'tagName'
    | 'message'
    | 'url',
    string | number
  >
> & {
  pageUrl?: string;
  retryable?: boolean;
  attempt?: number;
  network?: {
    online?: boolean;
    effectiveType?: string;
    downlinkMbps?: number;
    rttMs?: number;
    saveData?: boolean;
  };
};

const INTERNET_ISSUE_CUSTOM_EVENT = 'internet_issue';
const INTERNET_ISSUE_SAVE_ACTION_DEDUP_MS = 20000;

function buildInternetIssueTrackingPayload(detail: InternetIssue = {}) {
  const network = detail?.network || {};

  return {
    type: String(detail?.type || 'internet_issue').slice(0, 64),
    source: String(detail?.source || 'unknown').slice(0, 64),
    module: detail?.module ? String(detail.module).slice(0, 64) : undefined,
    requestType: detail?.requestType
      ? String(detail.requestType).slice(0, 64)
      : undefined,
    status:
      detail?.status != null ? String(detail.status).slice(0, 32) : undefined,
    code: detail?.code ? String(detail.code).slice(0, 64) : undefined,
    resourceTag: detail?.tagName
      ? String(detail.tagName).slice(0, 32)
      : undefined,
    connection: network?.effectiveType
      ? String(network.effectiveType).slice(0, 32)
      : undefined,
    online: network?.online === false ? '0' : '1',
  };
}

function buildInternetIssueSignature(detail: InternetIssue = {}) {
  return [
    detail?.type || '',
    detail?.source || '',
    detail?.module || '',
    detail?.requestType || '',
    detail?.status || '',
    detail?.code || '',
    detail?.resourceUrl || '',
    detail?.tagName || '',
  ].join('|');
}

function buildInternetIssueCustomData(detail: InternetIssue = {}) {
  const network = detail?.network || {};
  const safeEncode = (value: unknown, maxLen = 120) => {
    if (value === null || typeof value === 'undefined') {
      return '';
    }

    const normalized = String(value)
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, maxLen);
    return encodeURIComponent(normalized);
  };

  const parts = [
    `type=${safeEncode(detail?.type || 'internet_issue', 64)}`,
    `source=${safeEncode(detail?.source || 'unknown', 64)}`,
    `module=${safeEncode(detail?.module || '', 64)}`,
    `requestType=${safeEncode(detail?.requestType || '', 64)}`,
    `status=${safeEncode(detail?.status ?? '', 32)}`,
    `code=${safeEncode(detail?.code || '', 64)}`,
    `url=${safeEncode(analyticsUrl(String(detail.resourceUrl || detail.url || '')), 140)}`,
    `pageUrl=${safeEncode(analyticsUrl(detail?.pageUrl), 140)}`,
    `retryable=${safeEncode(typeof detail?.retryable === 'boolean' ? String(detail.retryable) : '', 8)}`,
    `attempt=${safeEncode(detail?.attempt || '', 8)}`,
    `online=${safeEncode(network?.online === false ? '0' : '1', 1)}`,
    `effectiveType=${safeEncode(network?.effectiveType || '', 16)}`,
    `downlink=${safeEncode(network?.downlinkMbps ?? '', 12)}`,
    `rtt=${safeEncode(network?.rttMs ?? '', 12)}`,
    `saveData=${safeEncode(network?.saveData === true ? '1' : '0', 1)}`,
  ];

  return parts.join('|').slice(0, 480);
}

export function useSiteMonitoring(trackingRestricted: boolean) {
  const router = useRouter();
  const previousPageUrlRef = useRef('');

  useEffect(() => {
    const handleRouteChangeError = (
      error: Error & { cancelled?: boolean },
      url: string
    ) => {
      if (error?.cancelled || !isRecoverableNavigationError(error)) {
        return;
      }

      Sentry.withScope((scope) => {
        scope.setTag('kind', 'chunk_load_error');
        scope.setTag('source', 'routeChangeError');
        scope.setContext('connectivity', getClientNetworkContext());
        scope.setExtra('failedRoute', url);
        Sentry.captureException(error);
      });

      maybeReloadAfterChunkError({
        source: 'routeChangeError',
        failedRoute: url,
      });
    };

    router.events.on('routeChangeError', handleRouteChangeError);

    return () => {
      router.events.off('routeChangeError', handleRouteChangeError);
    };
  }, [router.events]);

  useEffect(() => {
    if (trackingRestricted || typeof window === 'undefined') {
      return undefined;
    }

    const initialUrl = window.location.href;
    if (previousPageUrlRef.current !== initialUrl) {
      previousPageUrlRef.current = initialUrl;
      hitAll(initialUrl, {
        title: document.title,
        referer: document.referrer || undefined,
      });
    }

    const handleRouteChangeComplete = (url: string) => {
      if (isTrackingRestrictedPage(url)) return;
      const nextUrl = new URL(url, window.location.origin).toString();
      const referer =
        previousPageUrlRef.current || document.referrer || undefined;

      window.setTimeout(() => {
        if (isTrackingRestrictedPage(window.location.pathname)) return;
        hitAll(nextUrl, {
          title: document.title,
          referer,
        });
      }, 0);

      previousPageUrlRef.current = nextUrl;
    };

    router.events.on('routeChangeComplete', handleRouteChangeComplete);

    return () => {
      router.events.off('routeChangeComplete', handleRouteChangeComplete);
    };
  }, [trackingRestricted, router.events]);

  useEffect(() => {
    if (
      trackingRestricted ||
      typeof window === 'undefined' ||
      !isCustomSentryMonitoringEnabled()
    ) {
      return undefined;
    }

    const lastIssue = new Map<string, number>();
    const onInternetIssue = (event: Event) => {
      if (
        !(event instanceof CustomEvent) ||
        isTrackingRestrictedPage(window.location.pathname)
      )
        return;
      const detail: InternetIssue = event.detail || {};
      const signature = buildInternetIssueSignature(detail);
      const now = Date.now();
      const previousTs = lastIssue.get(signature) ?? 0;

      if (now - previousTs < INTERNET_ISSUE_SAVE_ACTION_DEDUP_MS) {
        return;
      }

      for (const [key, time] of lastIssue) {
        if (now - time >= INTERNET_ISSUE_SAVE_ACTION_DEDUP_MS)
          lastIssue.delete(key);
      }
      lastIssue.set(signature, now);

      const ymPayload = buildInternetIssueTrackingPayload(detail);
      reachGoal(INTERNET_ISSUE_CUSTOM_EVENT, ymPayload);

      useProfileStore
        .getState()
        .saveUserActions(
          INTERNET_ISSUE_CUSTOM_EVENT,
          buildInternetIssueCustomData(detail)
        );
    };

    window.addEventListener(INTERNET_ISSUE_EVENT_NAME, onInternetIssue);

    return () => {
      window.removeEventListener(INTERNET_ISSUE_EVENT_NAME, onInternetIssue);
    };
  }, [trackingRestricted]);
}
