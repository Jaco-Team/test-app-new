import { useEffect, useRef } from 'react';
import { queueMetrica, safeTrackingUrl } from '@/utils/trackingRuntime';

// Совместимость со старыми страницами. Настройки счётчиков и разрешения общие
// с основным сайтом; в HTML и при выключенном JavaScript пикселей нет.
export default function YandexMetrika({ yid }) {
  const last = useRef(null);
  useEffect(() => {
    const id = Number(yid);
    if (!Number.isSafeInteger(id) || id <= 0 || id === last.current) return;
    last.current = id;
    const path = safeTrackingUrl(window.location.href);
    const referer = safeTrackingUrl(document.referrer);
    if (path) queueMetrica(id, () => window.ym(id, 'hit', path, { referer, title: path }));
  }, [yid]);
  return null;
}
