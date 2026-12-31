import type { SitePageProps } from '@/site/shared/model/siteTypes';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Account from '@/site/pages/profile/ui/AccountPage';
import Address from '@/site/pages/profile/ui/AddressPage';
import Profile from '@/site/pages/profile/ui/ProfilePage';
import Promos from '@/site/pages/profile/ui/PromokodyPage';
import Orders from '@/site/pages/profile/ui/ZakazyPage';

function profileData() {
  return {
    token: 'test',
    userInfo: {
      id: 12,
      name: 'Пользователь',
      login: '8 (000) 000-01-02',
      mail: 'user@example.com',
      spam: '1',
    },
    shortName: 'П',
    colorAccount: { login: '#ddd', item: '#eee' },
    streets: [
      {
        id: 46,
        city: 'samara',
        city_name: 'Самара',
        street: '3-й квартал, улица Мира',
        city_name_dop: '3-й квартал',
        home: '10',
        kv: '8',
        is_main: '1',
      },
    ],
    orderList: [
      {
        order_id: 501,
        point_id: 11,
        date: '31.12.2025',
        status_order: 'Получен',
        status_order_: 6,
        sum: 299,
      },
    ],
    orderListState: 'ready',
    promoListActive: [
      {
        promo_name: 'ПЕРСОНАЛЬНЫЙ',
        promo_text: 'Скидка по коду',
        diff_days_text: '6 дней',
      },
    ],
    openModalGetAddress: false,
    openModalAddress: false,
  };
}

type ProfileState = Partial<ReturnType<typeof profileData>>;
const fixture = vi.hoisted<{ state: ProfileState; width: number }>(() => ({
  state: {},
  width: 0,
}));
vi.mock('next/router', () => ({
  useRouter: () => ({ asPath: '/samara/profile' }),
}));
vi.mock('@mui/material/useMediaQuery', () => ({
  default: (query: string) =>
    fixture.width <= Number(/max-width:\s*(\d+)px/.exec(query)?.[1]),
}));
vi.mock('@/site/entities/session', () => {
  const select = <T>(selector: (store: ProfileState) => T) =>
    selector(fixture.state);
  return {
    useCitiesStore: select,
    useHeaderStoreNew: select,
    useProfileStore: select,
    useCartStore: select,
  };
});
vi.mock('@/site/features/order-review/ui/OrderReviewController', () => ({
  default: () => null,
  isOrderReviewEligible: () => false,
}));
vi.mock('@pbe/react-yandex-maps', () => ({
  YMaps: () => null,
  Map: () => null,
  Placemark: () => null,
  Polygon: () => null,
}));

function render<M extends string>(
  Component: React.ComponentType<SitePageProps<M>>
) {
  return renderToStaticMarkup(
    React.createElement(Component, { city: 'samara', page: {} })
  );
}

describe.each([320, 667, 668, 990, 991, 1440])(
  'страницы кабинета при ширине %i',
  (width) => {
    beforeEach(() => {
      fixture.width = width;
      fixture.state = profileData();
    });

    it('показывает телефон и почту из профиля, адрес с кварталом только один раз', () => {
      const profile = render(Profile);
      expect(profile).toContain('user@example.com');
      expect(profile).toContain('8 (000) 000-01-02');
      const address = width <= 667 ? render(Address) : profile;
      expect(
        address.replace(/<[^>]+>/g, '').match(/3-й квартал/g)
      ).toHaveLength(1);
      expect(address).toContain('кв. 8');
      if (width <= 667) {
        expect(profile).not.toContain('кв. 8');
        expect(profile).toContain('href="/samara/account"');
        expect(render(Account)).toContain('href="/samara/address"');
      } else {
        expect(profile.match(/<h1\b/g)).toHaveLength(1);
        expect(profile).toContain('href="/samara/zakazy"');
        expect(profile).toContain('href="/samara/promokody"');
      }
    });

    it('выводит промокоды и заказы из хранилища', () => {
      const promo = render(Promos);
      expect(promo).toContain('ПЕРСОНАЛЬНЫЙ');
      expect(promo).toContain('6 дней');
      const orders = render(Orders);
      expect(orders).toContain('Открыть заказ 501');
      expect(orders).toContain('299 ₽');
      expect(orders).toContain(width <= 667 ? '31 дек' : '31.12.2025');
      fixture.state.orderList = [];
      expect(render(Orders)).toContain('У вас пока нет оформленных заказов.');
      fixture.state.orderListState = 'error';
      expect(render(Orders)).toContain('Повторить');
    });
  }
);
