import type { Id } from '@/site/entities/session/model/contracts';
import { useCallback, useEffect, useRef, useState } from 'react';
import * as Sentry from '@sentry/nextjs';
import { ProfileNotice } from '@stories/widgets/profile/ui/ProfileNotice';

import { api } from '@/site/shared/api/client';
import { useHeaderStoreNew, useProfileStore } from '@/site/entities/session';

import {
  clearPendingSecurityNoticeAck,
  hasPendingSecurityNoticeAck,
  isSecurityNoticeAccountRoute,
  markSecurityNoticeAckPending,
  normalizeSecurityNotice,
} from '../model/noticeModel';

export default function SecurityIncidentNotice({
  city,
  pathname,
}: {
  city: string;
  pathname: string;
}) {
  const [dismissedKey, setDismissedKey] = useState('');
  const acknowledgementAttemptsRef = useRef(new Set<string>());
  const [acknowledged, setAcknowledged] = useState(() => new Set<string>());

  const [isAuth, token] = useHeaderStoreNew((state) => [
    state.isAuth,
    state.token,
  ]);
  const [
    userInfo,
    securityNotice,
    securityNoticeUserId,
    markSecurityNoticeRead,
  ] = useProfileStore((state) => [
    state.userInfo,
    state.securityNotice,
    state.securityNoticeUserId,
    state.markSecurityNoticeRead,
  ]);

  const userId = userInfo?.id;
  const notice = normalizeSecurityNotice(securityNotice);
  const noticeId = notice?.id;
  const isNoticePending = notice?.pending === true;
  const isAccountRoute = isSecurityNoticeAccountRoute(pathname);
  const isCurrentUserNotice =
    String(securityNoticeUserId || '') === String(userId || '');

  const acknowledgeNotice = useCallback(
    ({
      noticeId,
      accountId,
      requestToken,
    }: {
      noticeId: string;
      accountId: Id;
      requestToken: string;
    }) => {
      const attemptKey = `${accountId}:${noticeId}`;

      if (acknowledgementAttemptsRef.current.has(attemptKey)) return;
      acknowledgementAttemptsRef.current.add(attemptKey);

      void api('profile', {
        type: 'set_security_notice_read',
        city_id: city,
        user_id: requestToken,
        notice_id: noticeId,
        __disableRetry: true,
      }).then((response) => {
        if (response?.st === false) {
          acknowledgementAttemptsRef.current.delete(attemptKey);

          Sentry.captureMessage('Security notice acknowledgement failed', {
            level: 'warning',
            tags: {
              kind: 'security_notice_ack_failed',
              notice_id: noticeId,
            },
            extra: {
              city: city || null,
              accountId: String(accountId),
              responseText: response?.text || null,
            },
          });
          return;
        }

        setAcknowledged((previous) => new Set(previous).add(attemptKey));
        clearPendingSecurityNoticeAck(accountId, noticeId);
        markSecurityNoticeRead(noticeId, accountId);
      });
    },
    [city, markSecurityNoticeRead]
  );

  const noticeKey = userId && noticeId ? `${userId}:${noticeId}` : '';
  const eligible =
    isAccountRoute &&
    isAuth === 'auth' &&
    isCurrentUserNotice &&
    Boolean(token && noticeKey);
  const confirmed = acknowledged.has(noticeKey);
  const retry = Boolean(
    eligible &&
    isNoticePending &&
    userId &&
    noticeId &&
    hasPendingSecurityNoticeAck(userId, noticeId)
  );
  const open =
    eligible &&
    isNoticePending &&
    !confirmed &&
    !retry &&
    dismissedKey !== noticeKey;

  useEffect(() => {
    if (!eligible || !noticeId || !userId || !token) return;
    if (!isNoticePending) {
      clearPendingSecurityNoticeAck(userId, noticeId);
    } else if (confirmed) {
      markSecurityNoticeRead(noticeId, userId);
    } else if (retry) {
      void acknowledgeNotice({
        noticeId,
        accountId: userId,
        requestToken: token,
      });
    }
  }, [
    eligible,
    noticeId,
    userId,
    token,
    isNoticePending,
    confirmed,
    retry,
    markSecurityNoticeRead,
    acknowledgeNotice,
  ]);

  const closeNotice = useCallback(() => {
    if (!open || !isNoticePending || !noticeId || !userId || !token) return;

    markSecurityNoticeAckPending(userId, noticeId);
    setDismissedKey(noticeKey);

    acknowledgeNotice({
      noticeId,
      accountId: userId,
      requestToken: token,
    });
  }, [
    acknowledgeNotice,
    isNoticePending,
    noticeId,
    noticeKey,
    open,
    token,
    userId,
  ]);

  return <ProfileNotice open={open} closeNotice={closeNotice} />;
}
