//'use_client'

import { useEffect, useRef } from 'react';
import * as Sentry from '@sentry/nextjs';

import { useContactStore } from '@/site/entities/session';
import {
  getClientNetworkContext,
  waitForYMapsReady,
} from '@/site/shared/monitoring/clientMonitoring';
import { ensureYMapsLoaded } from '@/site/shared/lib/yandexMapsLoader';

export default function LoadMap({ city }: { city: string }): null {
  const [getMap] = useContactStore((state) => [state.getMap]);
  const requestedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    requestedRef.current = false;

    if (!city) {
      return undefined;
    }

    let wasHiddenDuringWait =
      typeof document !== 'undefined' && document.visibilityState === 'hidden';
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        wasHiddenDuringWait = true;
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }

    const loadMapData = async () => {
      void ensureYMapsLoaded();
      const ready = await waitForYMapsReady();

      if (cancelled) {
        return;
      }

      if (!ready) {
        const network = getClientNetworkContext();
        const isOffline = network.online === false;
        const isHidden =
          wasHiddenDuringWait ||
          (typeof document !== 'undefined' &&
            document.visibilityState === 'hidden');

        if (!isOffline && !isHidden) {
          Sentry.captureMessage('Yandex Maps API did not become ready', {
            level: 'error',
            tags: {
              kind: 'ymaps_bootstrap_timeout',
              source: 'LoadMap',
            },
            extra: {
              city,
              pageUrl:
                typeof window !== 'undefined' ? window.location.href : null,
              ...network,
            },
          });
        }
        return;
      }

      if (!requestedRef.current) {
        requestedRef.current = true;
        getMap('contacts', city);
      }
    };

    loadMapData();

    return () => {
      cancelled = true;
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
    };
  }, [city, getMap]);

  return null;
}
