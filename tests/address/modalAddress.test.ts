import type { ProfileState } from '@/site/entities/session/model/profile';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type AddressProfile = Partial<ProfileState>;
const fixtures = vi.hoisted((): { profile: AddressProfile; width: number } => ({
  profile: {},
  width: 1280,
}));
vi.mock('@/site/entities/session', () => ({
  useProfileStore: (selector: (value: AddressProfile) => unknown) =>
    selector(fixtures.profile),
  useHeaderStoreNew: (selector: (value: Record<string, never>) => unknown) =>
    selector({}),
  useCitiesStore: (
    selector: (value: {
      thisCityList: unknown[];
      thisCityRu: string;
    }) => unknown
  ) => selector({ thisCityList: [], thisCityRu: 'Тольятти' }),
}));
vi.mock('@pbe/react-yandex-maps', () => ({
  YMaps: () => null,
  Map: () => null,
  Placemark: () => null,
  Polygon: () => null,
}));
vi.mock('@/site/shared/ui/Font', () => ({ roboto: { variable: '' } }));
vi.mock('@/site/shared/ui/Icons', () => ({
  IconClose: () => null,
  PencilModalAddrIcon: () => null,
  HomeModalAddrIcon: () => null,
  EditPencilMobile: () => null,
  HomeCartMobile: () => null,
  VectorRightMobile: () => null,
}));
vi.mock('@/site/shared/ui/Switch', () => ({ default: () => null }));
vi.mock('@/site/shared/ui/MySwitch', () => ({
  SwitchContactsMobile: () => null,
}));
vi.mock('@stories/shared/ui/text-input/MyAutocomplete', () => ({
  default: ({ inputValue }: { inputValue: string }) =>
    React.createElement('input', {
      'aria-label': 'Адрес',
      value: inputValue,
      readOnly: true,
    }),
}));
vi.mock('@mui/material/IconButton', () => ({ default: () => null }));
vi.mock('@mui/material/Button', () => ({ default: () => null }));
vi.mock('@mui/material/Backdrop', () => ({ default: () => null }));
vi.mock('@mui/material/Dialog', () => ({
  default: ({ children }: React.PropsWithChildren) =>
    React.createElement('div', null, children),
}));
vi.mock('@mui/material/DialogContent', () => ({
  default: ({ children }: React.PropsWithChildren) =>
    React.createElement('div', null, children),
}));
vi.mock('@mui/material/SwipeableDrawer', () => ({
  default: ({ children }: React.PropsWithChildren) =>
    React.createElement('div', null, children),
}));
vi.mock('@mui/material/useMediaQuery', () => ({
  default: () => fixtures.width <= 667,
}));

import ModalAddr from '../../site/features/address/ui/AddressForm';
import AddressModalMobile from '../../site/features/address/ui/modalAddressMobile';

beforeEach(() => {
  fixtures.profile = {
    zones: [],
    cityList: [],
    street_list: [],
    active_city: 1,
    chooseAddrStreet: {},
    choose_street: '',
    addressInput: '',
    addressEntrance: '',
    infoAboutAddr: null,
  };
});

describe.each([375, 768, 1280])('рендер форм адреса при ширине %s', (width) => {
  it.each([ModalAddr, AddressModalMobile])(
    'показывает квартал один раз в %s',
    (Component) => {
      fixtures.width = width;
      fixtures.profile.chooseAddrStreet = {
        city_name_dop: '12-й квартал',
        street: '12-й квартал, бульвар Гая',
        home: '4',
      };
      fixtures.profile.addressInput = '12-й квартал, бульвар Гая, 4';
      const html = renderToStaticMarkup(React.createElement(Component));
      expect(html).toContain('12-й квартал, бульвар Гая, 4');
      expect(html.match(/12-й квартал/g)).toHaveLength(1);
    }
  );

  it.each([ModalAddr, AddressModalMobile])(
    'сохраняет черновик после ошибки в %s',
    (Component) => {
      fixtures.width = width;
      fixtures.profile.choose_street = '12-й квартал, бульвар Гая, 4';
      fixtures.profile.addressInput = '12-й квартал, бульвар Гая, 4';
      const html = renderToStaticMarkup(React.createElement(Component));
      expect(html).toContain('12-й квартал, бульвар Гая, 4');
    }
  );
});

describe.each([375, 768, 1280])(
  'защита адресной формы при ширине %s',
  (width) => {
    it.each([ModalAddr, AddressModalMobile])(
      'не падает на повреждённых зонах в %s',
      (Component) => {
        fixtures.width = width;
        fixtures.profile.zones = undefined;
        fixtures.profile.addressLoadState = 'error';
        const html = renderToStaticMarkup(React.createElement(Component));
        expect(html).toContain('Не удалось загрузить адреса');
        expect(html).toContain('Повторить');
      }
    );
  }
);
