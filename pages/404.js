import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useEffect, useState, useRef } from 'react';
import * as Sentry from '@sentry/nextjs'; // правка 18.03.26 для glitchtip
import { getLocalStorageItem } from '@/utils/browserStorage';
import { NotFound } from '@stories/pages/service/ui/NotFound';

export default function NotFoundPage() {
  // для Sentry
  const sentRef = useRef(false);

  useEffect(() => {
    if (sentRef.current) return;
    sentRef.current = true;

    const path = window.location.pathname;

    if (
      !path.startsWith('/_next/') &&
      !path.match(/\.(js|css|png|jpg|jpeg|svg|ico|webp)$/)
    ) {
      // Несуществующий адрес сам по себе не означает падение приложения.
      Sentry.captureMessage(
        '404 page opened',
        {
          level: 'warning',
          fingerprint: ['page-not-found'],
          tags: {
            kind: 'not_found',
          },
          extra: {
            path,
            url: window.location.href,
            referrer: document.referrer,
            userAgent: navigator.userAgent,
          },
        }
      );
    }
  }, []);

  const router = useRouter();
  const [homeHref, setHomeHref] = useState('/samara');

  // Если история пустая, кнопка "Назад" поведёт на главную
  const goBack = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
    } else {
      router.push(homeHref); // если истории нет — ведём на "/{city}" или "/"
    }
  };

  useEffect(() => {
    try {
      const raw = getLocalStorageItem('myCity');
      if (raw) {
        // чуть-чуть санитайза, чтобы не получить странные символы
        const city = String(raw)
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9_-]/gi, '');
        if (city) setHomeHref(`/${city}`);
      }
    } catch {}
    // снимаем фокус с активных элементов (необязательно)
    document.activeElement?.blur?.();
  }, []);

  return (
    <>
      <Head>
        <title>Страница не найдена — 404</title>
        {/* Для подстраховки (необязательно): поисковики и так не индексируют 404 */}
        <meta name="robots" content="noindex, nofollow" />
      </Head>

      <NotFound Link={Link} homeHref={homeHref} goBack={goBack} />
    </>
  );
}
