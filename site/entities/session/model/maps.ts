import type { DeliveryZone } from './contracts';
import * as Sentry from '@sentry/nextjs';
import { getDeliveryCoordinates } from '@/site/shared/lib/streetAddress';
import {
  getClientNetworkContext,
  waitForYMapsReady,
} from '@/site/shared/monitoring/clientMonitoring';
import { ensureYMapsLoaded } from '@/site/shared/lib/yandexMapsLoader';

export function captureMapStateIssue(
  message: string,
  extra: Record<string, unknown> = {}
) {
  Sentry.captureMessage(message, {
    level: 'error',
    tags: {
      kind: 'maps_state_error',
    },
    extra: {
      ...extra,
      ...getClientNetworkContext(),
    },
  });
}

export function getStreetMapCenterFromJson(
  json: {
    zones?: DeliveryZone[];
    this_info?: { xy?: unknown };
    city_center?: unknown;
  } | null
) {
  const zone = Array.isArray(json?.zones) ? json.zones[0]?.xy_center_map : null;
  for (const xy of [
    json?.this_info?.xy,
    json?.city_center,
    zone ? [zone.latitude, zone.longitude] : null,
  ]) {
    const center = getDeliveryCoordinates({ xy });
    if (center) return center;
  }
  return null;
}

export function withYMapsReady(
  callback: () => void,
  extra: Record<string, unknown> = {}
) {
  if (typeof window === 'undefined') {
    return false;
  }

  const ymapsApi = window.ymaps;

  if (ymapsApi && typeof ymapsApi.ready === 'function') {
    ymapsApi.ready(callback);
    return true;
  }

  void ensureYMapsLoaded()
    .then(() => waitForYMapsReady())
    .then((ready) => {
      if (ready && window.ymaps && typeof window.ymaps.ready === 'function') {
        window.ymaps.ready(callback);
        return;
      }

      const network = getClientNetworkContext();
      if (network.online !== false) {
        captureMapStateIssue('Yandex Maps API is unavailable', extra);
      }
    });

  return true;
}
