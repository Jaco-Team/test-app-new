import type { CartState } from '@/site/entities/session/types';
import { required } from '../shared/required';
import { act, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { getByRole, queryByText } from '@testing-library/dom';
import { page, userEvent } from 'vitest/browser';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
type MenuState = Partial<Omit<CartState, 'setActiveMenuCart'>> & {
  buyer?: number;
  setActiveMenuCart?: (open: boolean, name: string) => void;
};
const fixture = vi.hoisted(() => ({
  state: {} as MenuState,
  listeners: new Set<() => void>(),
  retry: vi.fn(),
  log: vi.fn(),
}));
vi.mock('@/site/shared/api/client', () => ({ api: fixture.log }));
vi.mock('@/storefront/shared/lib/sbpEnabled', () => ({
  isSbpEnabled: () => true,
}));
function update(values: MenuState) {
  fixture.state = { ...fixture.state, ...values };
  fixture.listeners.forEach((listener) => listener());
}
vi.mock('@/site/entities/session', () => ({
  useCartStore: (selector: (value: MenuState) => unknown) =>
    selector(
      useSyncExternalStore(
        (listener) => {
          fixture.listeners.add(listener);
          return () => fixture.listeners.delete(listener);
        },
        () => fixture.state
      )
    ),
  useHeaderStoreNew: (selector: (value: { token: string }) => unknown) =>
    selector({ token: 'test-token' }),
  useProfileStore: (
    selector: (value: {
      userInfo: { id?: number };
      setActiveAddressModal: typeof fixture.retry;
    }) => unknown
  ) =>
    selector({
      userInfo: { id: fixture.state.buyer },
      setActiveAddressModal: vi.fn(),
    }),
  useCitiesStore: (
    selector: (value: { thisCity: string; thisCityRu: string }) => unknown
  ) => selector({ thisCity: 'togliatti', thisCityRu: 'Тольятти' }),
}));
vi.mock('@/site/features/address/ui/modalAddressMobile', () => ({
  default: () => null,
}));
vi.mock('@/site/features/address/ui/modalGetAddressMobile', () => ({
  default: () => null,
}));
vi.mock('@/storefront/shared/ui/Font', () => ({ roboto: { variable: '' } }));
vi.mock('@/site/shared/lib/yandexMapsLoader', () => ({
  ensureYMapsLoaded: vi.fn(async () => true),
}));
vi.mock('@/storefront/shared/lib/waitForYMapsReady', () => ({
  waitForYMapsReady: vi.fn(async () => true),
}));
vi.mock('@pbe/react-yandex-maps', () => ({
  YMaps: ({ children }: React.PropsWithChildren) => <>{children}</>,
  Map: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  Placemark: ({ onClick }: { onClick: () => void }) => (
    <button onClick={onClick}>Метка кафе</button>
  ),
}));
vi.mock('@/storefront/shared/ui/PageMaterial', async (importOriginal) => ({
  ...(await importOriginal()),
  SwipeableDrawer: ({
    children,
    open,
  }: React.PropsWithChildren<{ open: boolean }>) =>
    open ? <section>{children}</section> : null,
}));
import CartMapPoints from '../../site/widgets/cart/ui/cartMapPoints';
import { waitForYMapsReady } from '@/storefront/shared/lib/waitForYMapsReady';
import CartMenuMobile from '../../site/widgets/cart/ui/cartMenuMobile';
let root: ReturnType<typeof createRoot>;
let host: HTMLDivElement;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  fixture.retry.mockReset();
  fixture.log.mockReset().mockResolvedValue({ st: true });
  fixture.state = {
    openMenuCart: true,
    nameList: 'point',
    pointList: undefined,
    pointListLoadState: 'error',
    addrList: [],
    getMapCart: vi.fn(),
    loadPointList: fixture.retry,
    orderPic: {},
    typeOrder: 'pic',
  };
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});
describe.each([320, 375, 667])(
  'восстановление выбора кафе на ширине %s',
  (width) => {
    it('запрашивает адреса один раз за открытие, даже если список пуст', async () => {
      await page.viewport(width, 900);
      const load = vi.fn(async () => {});
      update({ nameList: 'addr', typeOrder: 'dev', getMySavedAddr: load });
      await act(async () =>
        root.render(<CartMenuMobile cityName="togliatti" />)
      );
      await act(async () => update({ addrList: [] }));
      expect(load).toHaveBeenCalledExactlyOnceWith('togliatti');
      await act(async () => update({ openMenuCart: false }));
      await act(async () => update({ openMenuCart: true }));
      expect(load).toHaveBeenCalledTimes(2);
    });

    it('после ошибки показывает повтор и список успешно загруженных кафе', async () => {
      await page.viewport(width, 900);
      fixture.retry.mockImplementation(async () => {
        update({ pointListLoadState: 'loading' });
        await Promise.resolve();
        update({
          pointListLoadState: 'ready',
          pointList: [{ id: 2, name: 'Кафе на Ленина', name_ru: 'Тольятти' }],
        });
      });
      await act(async () =>
        root.render(<CartMenuMobile cityName="togliatti" />)
      );
      expect(getByRole(host, 'alert').textContent).toContain(
        'Не удалось загрузить'
      );
      await act(async () =>
        getByRole(host, 'button', { name: 'Повторить' }).click()
      );
      expect(fixture.retry).toHaveBeenCalledTimes(1);
      expect(queryByText(host, 'Кафе на Ленина')).not.toBe(null);
    });
  }
);

describe.each([
  [
    375,
    1,
    'dev',
    ['Наличными курьеру', 'СБП · через приложение банка', 'Картой на сайте'],
  ],
  [
    375,
    2,
    'dev',
    ['Наличными курьеру', 'СБП · через приложение банка', 'Картой на сайте'],
  ],
  [668, 2, 'dev', []],
  [375, 2, 'pic', ['В кафе']],
])(
  'выбор оплаты: %s px, покупатель %s, %s',
  (width, buyer, typeOrder, names) => {
    it('показывает СБП выше карты без записи теста', async () => {
      await page.viewport(width, 860);
      const select = vi.fn();
      Object.assign(fixture.state, {
        buyer,
        typeOrder,
        nameList: 'pay',
        orderAddr: { point_id: 7 },
        setTypePay: select,
        setActiveMenuCart: (openMenuCart: boolean, nameList: string) =>
          update({ openMenuCart, nameList }),
      });
      await act(async () =>
        root.render(<CartMenuMobile cityName="togliatti" />)
      );
      expect(
        Array.from(host.querySelectorAll('li'), (item) => item.textContent)
      ).toEqual(names);
      const sbp = [...host.querySelectorAll('li')].find((item) =>
        item.textContent.includes('СБП')
      );
      if (sbp) {
        await act(async () => getByRole(sbp, 'button').click());
        expect(select).toHaveBeenCalledWith({
          id: 'sbp',
          name: 'СБП на сайте',
        });
      }
      expect(fixture.log).not.toHaveBeenCalled();
    });
  }
);

it('закрывает мобильный список при повороте до следующего открытия', async () => {
  await page.viewport(375, 860);
  Object.assign(fixture.state, {
    buyer: 2,
    nameList: 'pay',
    typeOrder: 'dev',
    orderAddr: { point_id: 7 },
    setActiveMenuCart: (openMenuCart: boolean, nameList: string) =>
      update({ openMenuCart, nameList }),
  });
  await act(async () => root.render(<CartMenuMobile cityName="togliatti" />));
  expect(queryByText(host, 'СБП · через приложение банка')).not.toBeNull();
  await act(async () => {
    await page.viewport(860, 375);
    await new Promise(requestAnimationFrame);
  });
  expect(fixture.state.openMenuCart).toBe(false);
  await act(async () => {
    await page.viewport(375, 860);
    await new Promise(requestAnimationFrame);
  });
  expect(host.querySelector('li')).toBeNull();
  await act(async () => required(fixture.state.setActiveMenuCart)(true, 'pay'));
  expect(queryByText(host, 'СБП · через приложение банка')).not.toBeNull();
  expect(fixture.log).not.toHaveBeenCalled();
});

describe.each([320, 375, 667])('карта самовывоза при %i px', (width) => {
  const cafe = { id: 2, name: 'Кафе на Ленина', name_ru: 'Тольятти' };
  const geometry: MenuState = {
    cartMapLoadState: 'ready',
    zones: [{ addr: cafe.name, xy_point: { latitude: 53, longitude: 49 } }],
    center_map: { center: [53, 49], zoom: 11, controls: [] },
  };
  beforeEach(async () => {
    await page.viewport(width, 900);
    update({
      openMenuCart: false,
      openMapPoints: true,
      pointList: [cafe],
      pointListLoadState: 'ready',
      orderPic: {},
      cartMapLoadState: 'error',
      zones: [],
      center_map: null,
      getMapCart: vi.fn(async () => {
        update(geometry);
        return true;
      }),
      setActiveCartMap: (openMapPoints) => update({ openMapPoints }),
      setActiveMenuCart: (openMenuCart, nameList) =>
        update({ openMenuCart, nameList }),
      setPoint: vi.fn(),
      changePointClick: vi.fn(),
    });
  });
  const render = () =>
    act(async () =>
      root.render(
        <>
          <CartMenuMobile cityName="togliatti" />
          <CartMapPoints />
        </>
      )
    );
  const click = (name: string) =>
    act(async () => getByRole(host, 'button', { name }).click());

  it('после ошибки геоданных повторяет запрос и даёт выбрать метку', async () => {
    await render();
    expect(getByRole(host, 'alert').textContent).toContain(
      'Не удалось загрузить карту'
    );
    await click('Повторить загрузку карты');
    expect(fixture.state.getMapCart).toHaveBeenCalledExactlyOnceWith(
      'contacts',
      'togliatti'
    );
    expect(fixture.state.changePointClick).not.toHaveBeenCalled();
    await click('Метка кафе');
    expect(fixture.state.changePointClick).toHaveBeenCalledExactlyOnceWith(
      cafe.name
    );
  });

  it('при ошибке SDK сохраняет кафе и повторяет загрузку без запроса геоданных', async () => {
    update({ ...geometry, orderPic: cafe });
    vi.mocked(waitForYMapsReady).mockResolvedValueOnce(false);
    await render();
    expect(getByRole(host, 'alert')).toBeTruthy();
    expect(
      getByRole<HTMLButtonElement>(host, 'button', { name: 'Заберу здесь' })
        .disabled
    ).toBe(true);
    await click('Повторить загрузку карты');
    expect(fixture.state.getMapCart).not.toHaveBeenCalled();
    expect(fixture.state.changePointClick).toHaveBeenCalledExactlyOnceWith(
      cafe.name,
      { touch: false }
    );
    await click('Заберу здесь');
    expect(fixture.state.openMapPoints).toBe(false);
  });

  it('без подходящих меток возвращает к списку и позволяет выбрать кафе с клавиатуры', async () => {
    update({ ...geometry, zones: [] });
    await render();
    expect(getByRole(host, 'alert')).toBeTruthy();
    await click('Выбрать кафе из списка');
    expect(fixture.state.openMapPoints).toBe(false);
    await act(async () => {
      getByRole(host, 'button', { name: cafe.name }).focus();
      await userEvent.keyboard('{Enter}');
    });
    expect(fixture.state.setPoint).toHaveBeenCalledExactlyOnceWith(cafe);
  });
});
