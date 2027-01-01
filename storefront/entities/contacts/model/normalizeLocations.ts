import { getDeliveryCoordinates } from '@/storefront/shared/lib/streetAddress';
import type { Cafe, ContactsData } from './contacts';

interface Zone {
  addr?: string;
  phone?: string;
  raion?: string;
  xy_point?: Coordinates;
  xy_center_map?: Coordinates;
  zone_origin?: unknown;
}

interface Coordinates {
  latitude: number | string;
  longitude: number | string;
}

function readPolygon(raw: unknown): number[][] | null {
  if (typeof raw === 'string') {
    if (!raw.trim()) return null;
    try {
      raw = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!Array.isArray(raw) || raw.length < 3) return null;
  const polygon: number[][] = [];
  for (const xy of raw) {
    const pair = getDeliveryCoordinates({ xy });
    if (!pair) return null;
    polygon.push(pair);
  }
  return polygon;
}

// Один адрес может обслуживать несколько непересекающихся зон.
// Пустой список кафе отличаем от сбоя загрузки, чтобы предложить повтор.
export function normalizeLocations(response?: {
  st?: boolean;
  transport_error?: boolean;
  zones?: Zone[];
}): ContactsData | null {
  if (
    !Array.isArray(response?.zones) ||
    response.st === false ||
    response.transport_error
  )
    return null;
  const byAddress = new Map<string, Cafe>();
  let center: number[] | null = null;
  for (const row of response.zones) {
    const addr = typeof row?.addr === 'string' ? row.addr.trim() : '';
    if (!addr) continue;
    const origin = row.xy_center_map;
    center ??= getDeliveryCoordinates({
      xy: [origin?.latitude, origin?.longitude],
    });
    let cafe = byAddress.get(addr);
    if (!cafe) {
      const coord = getDeliveryCoordinates({
        xy: [row.xy_point?.latitude, row.xy_point?.longitude],
      });
      if (!coord) continue;
      cafe = {
        addr,
        coord,
        phone: String(row.phone ?? ''),
        raion: String(row.raion ?? ''),
        zones: [],
      };
      byAddress.set(addr, cafe);
    }
    const polygon = readPolygon(row.zone_origin);
    if (polygon) cafe.zones.push(polygon);
  }
  const points = [...byAddress.values()];
  if (!points.length && response.zones.length) return null;
  return { center: center ?? points[0]?.coord ?? [], points };
}
