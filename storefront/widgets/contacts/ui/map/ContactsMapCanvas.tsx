import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type {} from 'yandex-maps';
import { ensureYMapsLoaded } from '@/storefront/shared/lib/yandexMapsLoader';
import { waitForYMapsReady } from '@/storefront/shared/lib/waitForYMapsReady';
import type {
  Cafe,
  MapResult,
} from '@/storefront/entities/contacts/model/contacts';
import type { MapProps } from './model/types';

interface CanvasProps extends MapProps {
  result?: MapResult;
  mobile: boolean;
  focus: number[];
  shift: number;
  level: number;
  onUnavailable: () => void;
}

const normalZone = {
  strokeColor: '#35B250',
  fillColor: 'rgba(53, 178, 80, 0.15)',
  strokeWidth: 5,
};
const activeZone = {
  strokeColor: '#DD1A32',
  fillColor: 'rgba(221, 26, 50, 0.15)',
  strokeWidth: 5,
};
type MapsApi = typeof window.ymaps;
type CityMap = InstanceType<MapsApi['Map']>;

export default function ContactsMapCanvas({
  selected,
  mobile,
  focus,
  shift,
  showZones,
  level,
  onSelect,
  onUnavailable,
  result,
  cafes,
  onDeselect,
}: CanvasProps) {
  const container = useRef<HTMLDivElement>(null);
  const [canvas, setCanvas] = useState<{ api: MapsApi; map: CityMap }>();
  const select = useEffectEvent((cafe?: Cafe) =>
    cafe ? onSelect(cafe) : onDeselect?.()
  );
  const position = useEffectEvent(() => ({
    center: [focus[0], focus[1] + shift],
    zoom: level,
  }));

  useEffect(() => {
    let cancelled = false;
    let map: CityMap | undefined;

    async function init() {
      // Корзина и профиль используют тот же загрузчик. Не подключаем API второй раз.
      void ensureYMapsLoaded();
      const ready = await waitForYMapsReady({ timeoutMs: 8000 });
      if (cancelled || !container.current) return;
      if (!ready) return onUnavailable();
      const api = window.ymaps;
      map = new api.Map(
        container.current,
        {
          ...position(),
          controls: mobile ? [] : ['zoomControl'],
          behaviors: [
            'drag',
            'dblClickZoom',
            'rightMouseButtonMagnifier',
            'multiTouch',
          ],
        },
        { autoFitToViewport: 'always' }
      );
      map.events.add('click', () => select());
      setCanvas({ map, api });
    }

    init().catch(() => {
      if (!cancelled) onUnavailable();
    });
    return () => {
      cancelled = true;
      map?.destroy();
    };
  }, [mobile, onUnavailable]);

  useEffect(() => {
    if (!canvas) return;
    canvas.map.setCenter([focus[0], focus[1] + shift], level, {
      duration: 700,
      timingFunction: 'ease-out',
      checkZoomRange: false,
    });
  }, [canvas, focus, level, shift]);

  useEffect(() => {
    if (!canvas) return;
    const { map, api } = canvas;
    map.geoObjects.removeAll();
    const activeIcon = api.templateLayoutFactory.createClass(
      '<div class="my-img"><img alt="" src="/Favikon.png" /></div>'
    );
    for (const cafe of cafes) {
      const pin = new api.Placemark(
        cafe.coord,
        {},
        {
          iconLayout: selected === cafe ? activeIcon : 'default#image',
          iconImageHref: '/Favikon.png',
          iconImageSize: [65, 65],
          iconImageOffset: [-12, -20],
        }
      );
      pin.events.add('click', () => select(cafe));
      map.geoObjects.add(pin);
      if (!showZones) continue;
      for (const zone of cafe.zones) {
        const polygon = new api.Polygon(
          [zone],
          {},
          selected === cafe ? activeZone : normalZone
        );
        polygon.events.add('click', () => select(cafe));
        map.geoObjects.add(polygon);
      }
    }
    if (result) {
      map.geoObjects.add(
        new api.Placemark(
          result.coord,
          mobile ? { iconContent: result.addr } : {},
          mobile
            ? { preset: 'islands#redStretchyIcon' }
            : {
                iconLayout: 'default#image',
                iconImageHref: '/Frame.png',
                iconImageSize: [35, 50],
                iconImageOffset: [-15, -50],
              }
        )
      );
    }
  }, [canvas, cafes, selected, showZones, result, mobile]);

  return (
    <div
      ref={container}
      className="contacts-yandex"
      role="group"
      aria-label="Яндекс Карты"
      aria-busy={!canvas}
    />
  );
}
