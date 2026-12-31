import { useCallback, useEffect, useRef, useState } from 'react';
import * as Sentry from '@sentry/nextjs';
import { ProfileNotice } from '@stories/widgets/profile/ui/ProfileNotice';

import { api } from '@/components/api';
import { useHeaderStoreNew, useProfileStore } from '@/components/store';

import {
  clearPendingSecurityNoticeAck,
  hasPendingSecurityNoticeAck,
  isSecurityNoticeAccountRoute,
  markSecurityNoticeAckPending,
  normalizeSecurityNotice,
} from './securityIncidentNotice';

export default function SecurityIncidentNotice({ city, pathname }) {
  const [open, setOpen] = useState(false);
  const acknowledgementAttemptsRef = useRef(new Set());
  const acknowledgedNoticesRef = useRef(new Set());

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
    async ({ noticeId, accountId, requestToken }) => {
      const attemptKey = `${accountId}:${noticeId}`;

      if (acknowledgementAttemptsRef.current.has(attemptKey)) return;
      acknowledgementAttemptsRef.current.add(attemptKey);

      const response = await api('profile', {
        type: 'set_security_notice_read',
        city_id: city,
        user_id: requestToken,
        notice_id: noticeId,
        __disableRetry: true,
      });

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

      acknowledgedNoticesRef.current.add(attemptKey);
      clearPendingSecurityNoticeAck(accountId, noticeId);
      markSecurityNoticeRead(noticeId, accountId);
    },
    [city, markSecurityNoticeRead]
  );

  useEffect(() => {
    if (
      !isAccountRoute ||
      isAuth !== 'auth' ||
      !token ||
      !userId ||
      !isCurrentUserNotice ||
      !noticeId
    ) {
      setOpen(false);
      return;
    }

    if (!isNoticePending) {
      clearPendingSecurityNoticeAck(userId, noticeId);
      setOpen(false);
      return;
    }

    const noticeKey = `${userId}:${noticeId}`;
    if (acknowledgedNoticesRef.current.has(noticeKey)) {
      markSecurityNoticeRead(noticeId, userId);
      setOpen(false);
      return;
    }

    if (hasPendingSecurityNoticeAck(userId, noticeId)) {
      setOpen(false);
      acknowledgeNotice({
        noticeId,
        accountId: userId,
        requestToken: token,
      });
      return;
    }

    setOpen(true);
  }, [
    acknowledgeNotice,
    isAccountRoute,
    isAuth,
    isCurrentUserNotice,
    isNoticePending,
    markSecurityNoticeRead,
    noticeId,
    token,
    userId,
  ]);

  const closeNotice = useCallback(() => {
    if (!open || !isNoticePending || !noticeId || !userId || !token) return;

    markSecurityNoticeAckPending(userId, noticeId);
    setOpen(false);

    acknowledgeNotice({
      noticeId,
      accountId: userId,
      requestToken: token,
    });
  }, [acknowledgeNotice, isNoticePending, noticeId, open, token, userId]);

  return <ProfileNotice open={open} closeNotice={closeNotice} />;
}
