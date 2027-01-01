import { PaymentStatusView } from '@/storefront/pages/service/ui/PaymentStatusView';
import { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { useHydrated } from '@/storefront/shared/lib/useHydrated';
import {
  type CheckoutWidgetConstructor,
  CARD_SCRIPT_TIMEOUT_MS,
  CHECKOUT_WIDGET_SCRIPT_CONTEXT,
  ensureYooMoneyCheckoutWidget,
  getPaymentWidgetErrorCode,
} from '@/site/shared/lib/checkoutWidgetLoader';
import {
  beginPaymentFlow,
  endPaymentFlow,
  getPaymentFlowId,
  trackPaymentClientEvent,
} from '@/site/shared/api/client';

export default function OnlyPayPage() {
  const searchParams = useSearchParams();
  const token = searchParams?.get('token');
  if (!token || token.length <= 8) return null;
  return <PaymentForm key={token} token={token} />;
}

function PaymentForm({ token }: { token: string }) {
  const hydrated = useHydrated();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<
    'loading' | 'ready' | 'complete' | 'error'
  >('loading');

  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    let failed = false;
    let succeeded = false;
    let checkout: InstanceType<CheckoutWidgetConstructor> | undefined;
    let renderDeadline: ReturnType<typeof setTimeout> | undefined;
    const destroyWidget = () => {
      const current = checkout;
      checkout = undefined;
      try {
        current?.destroy();
      } catch {}
    };
    const paymentFlowId =
      getPaymentFlowId({ create: false }) || beginPaymentFlow();
    const eventBase = {
      payment_flow_id: paymentFlowId,
      payment_action: 'widget',
      payment_method: 'pay_page',
    };
    const fail = (event: string, reason: string, details = {}) => {
      if (cancelled || failed || succeeded) return;
      failed = true;
      setState('error');
      trackPaymentClientEvent(event, {
        ...eventBase,
        ...details,
        outcome: 'error',
        reason,
      });
      endPaymentFlow();
    };
    const scriptStartedAt = Date.now();
    let scriptFailure = 'script_error';
    trackPaymentClientEvent('widget_script_started', {
      ...eventBase,
      ...CHECKOUT_WIDGET_SCRIPT_CONTEXT,
      outcome: 'pending',
    });
    (async () => {
      const Widget = await ensureYooMoneyCheckoutWidget(
        CARD_SCRIPT_TIMEOUT_MS,
        (reason) => {
          scriptFailure = reason;
        }
      );
      if (cancelled) return;
      if (!Widget) {
        fail('widget_script_failed', scriptFailure, {
          ...CHECKOUT_WIDGET_SCRIPT_CONTEXT,
          duration_ms: Date.now() - scriptStartedAt,
        });
        return;
      }
      trackPaymentClientEvent('widget_script_loaded', {
        ...eventBase,
        ...CHECKOUT_WIDGET_SCRIPT_CONTEXT,
        duration_ms: Date.now() - scriptStartedAt,
        outcome: 'success',
      });
      try {
        checkout = new Widget({
          confirmation_token: token,
          error_callback: (error) =>
            fail('widget_error', 'widget_callback', {
              provider_error_code: getPaymentWidgetErrorCode(error),
            }),
        });
        if (failed) {
          destroyWidget();
          return;
        }
        trackPaymentClientEvent('widget_constructed', {
          ...eventBase,
          outcome: 'success',
        });
        checkout.on('success', () => {
          if (cancelled || failed || succeeded) return;
          succeeded = true;
          clearTimeout(renderDeadline);
          setState('complete');
          trackPaymentClientEvent('widget_success', {
            ...eventBase,
            outcome: 'success',
          });
          destroyWidget();
          endPaymentFlow();
        });
        checkout.on('fail', (error) =>
          fail('widget_fail', 'widget_callback', {
            provider_error_code: getPaymentWidgetErrorCode(error),
          })
        );
        trackPaymentClientEvent('widget_render_started', {
          ...eventBase,
          widget_target: 'payment-form',
          outcome: 'pending',
        });
        await Promise.race([
          Promise.resolve(checkout.render('payment-form')),
          new Promise((_, reject) => {
            renderDeadline = setTimeout(
              () => reject(new Error('widget_render_timeout')),
              12000
            );
          }),
        ]);
        if (cancelled || failed || succeeded) return;
        setState('ready');
        trackPaymentClientEvent('widget_rendered', {
          ...eventBase,
          widget_target: 'payment-form',
          outcome: 'success',
        });
      } catch {
        fail('widget_render_failed', 'widget_callback');
      } finally {
        clearTimeout(renderDeadline);
      }
    })();
    return () => {
      cancelled = true;
      clearTimeout(renderDeadline);
      destroyWidget();
    };
  }, [hydrated, token, attempt]);

  return (
    <PaymentStatusView
      state={state}
      onRetry={() => {
        setState('loading');
        setAttempt((value) => value + 1);
      }}
    />
  );
}
