import type { SiteAuthProps } from './SiteAuth';
import React, { useEffect } from 'react';
import dynamic from 'next/dynamic';
import * as Sentry from '@sentry/nextjs';

import { useHeaderStoreNew } from '@/site/entities/session';
import {
  beginAuthFlow,
  endAuthFlow,
  trackAuthClientEvent,
} from '@/site/shared/api/client';
import { importWithRetry } from '@/site/shared/lib/importWithRetry';
import { getClientNetworkContext } from '@/site/shared/monitoring/clientMonitoring';
import { trackUmami } from '@/site/shared/analytics/umami';

import { AuthBoundary } from '@/storefront/features/auth/ui/auth-modal/AuthFallback';
import { Dialog, useMediaQuery } from '@/storefront/shared/ui/PageMaterial';
import { BREAKPOINTS } from '@/site/shared/lib/breakpoints';
import { SiteStyles } from '@/site/shared/ui/SiteStyles';

const SiteAuth = dynamic<SiteAuthProps>(() =>
  importWithRetry(() => import('./SiteAuth'), { retries: 1, delayMs: 400 })
);

function reportError(error: Error, info: React.ErrorInfo) {
  const { typeLogin } = useHeaderStoreNew.getState();
  trackAuthClientEvent('modal_error', {
    screen: ['loginCode', 'resetCode'].includes(typeLogin) ? 'otp' : 'start',
    outcome: 'error',
  });
  Sentry.withScope((scope) => {
    scope.setTag('surface', 'auth-modal');
    scope.setTag('auth_type', typeLogin || 'unknown');
    scope.setContext('network', getClientNetworkContext());
    scope.setExtra('componentStack', info?.componentStack || null);
    Sentry.captureException(error);
  });
}

export default function ModalAuth({ city }: { city: string }) {
  const lastUmamiScreen = React.useRef('');
  const authModalWasOpen = React.useRef(false);
  const isMobileAuth = useMediaQuery(
    `screen and (max-width: ${BREAKPOINTS.mobileMax}px)`
  );

  const [
    openAuthModal,
    closeModalAuth,
    typeLogin,
    navigate,
    isAuth,
    yandexAuthCheck,
  ] = useHeaderStoreNew((state) => [
    state?.openAuthModal,
    state?.closeModalAuth,
    state?.typeLogin,
    state?.navigate,
    state?.isAuth,
    state?.yandexAuthCheck,
  ]);

  useEffect(() => {
    if (openAuthModal && !authModalWasOpen.current) {
      const flowId = beginAuthFlow();
      trackAuthClientEvent('auth_screen_opened', {
        flow_id: flowId,
        screen: 'start',
      });
    } else if (!openAuthModal && authModalWasOpen.current) {
      trackAuthClientEvent('modal_closed', {
        screen: ['loginCode', 'resetCode'].includes(lastUmamiScreen.current)
          ? 'otp'
          : 'start',
      });
      endAuthFlow();
    }

    authModalWasOpen.current = openAuthModal;
  }, [openAuthModal, typeLogin]);

  // Umami: каждый показанный экран окна авторизации и закрытие окна (docs/AUTH_METRICS.md).
  useEffect(() => {
    if (openAuthModal) {
      if (lastUmamiScreen.current !== typeLogin) {
        trackUmami('auth_screen', { screen: typeLogin });
        lastUmamiScreen.current = typeLogin;
      }
    } else if (lastUmamiScreen.current) {
      trackUmami('auth_close', {
        screen: lastUmamiScreen.current,
        authorized: isAuth === 'auth',
      });
      lastUmamiScreen.current = '';
    }
  }, [openAuthModal, typeLogin, isAuth]);

  useEffect(() => {
    const search = window.location.search;
    const checkItem = search.split('?code=');

    if (checkItem[1]) {
      window.history.replaceState(null, '', window?.location.pathname);

      yandexAuthCheck(checkItem[1]);
    }
  }, [yandexAuthCheck]);

  useEffect(() => {
    if (openAuthModal && isAuth === 'auth' && typeLogin !== 'resetDone')
      closeModalAuth();
  }, [openAuthModal, isAuth, typeLogin, closeModalAuth]);

  if (!openAuthModal) return null;
  const retry = () => navigate('start');

  return (
    <SiteStyles group="auth">
      <AuthBoundary
        mobile={isMobileAuth}
        unavailable={false}
        onClose={closeModalAuth}
        onRetry={retry}
        onError={reportError}
        renderFallback={(content) => (
          <Dialog open onClose={closeModalAuth}>
            {content}
          </Dialog>
        )}
      >
        <SiteAuth
          city={city}
          screen={typeLogin}
          onError={reportError}
          onRetry={retry}
        />
      </AuthBoundary>
    </SiteStyles>
  );
}
