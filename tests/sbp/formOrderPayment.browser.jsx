import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { getByRole, queryByRole, within } from '@testing-library/dom';
import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FormOrder from '@/modules/cartForm/formOrder';

const fixture = vi.hoisted(() => ({
  buyer: 1,
  cart: {},
  auth: 'auth',
  select: vi.fn(),
  log: vi.fn(),
  requestAuth: vi.fn(),
}));

vi.mock('next/router', () => ({ useRouter: () => ({}) }));
vi.mock('@/components/store.js', () => ({
  useCartStore: (select) => select(fixture.cart),
  useCitiesStore: (select) => select({ thisCity: 'samara', thisCityRu: 'Самара' }),
  useHeaderStoreNew: (select) => select({
    isAuth: fixture.auth, token: 'test-token', setActiveModalAuth: fixture.requestAuth,
  }),
  useHomeStore: (select) => select({}),
  useProfileStore: (select) => select({ userInfo: { id: fixture.buyer }, getUserInfo: vi.fn() }),
}));
vi.mock('@/components/api', () => ({ api: fixture.log }));
vi.mock('@/utils/sbpPayment', () => ({ isSbpEnabled: () => true }));
vi.mock('@/utils/checkoutWidgetLoader', () => ({ preloadYooMoneyCheckoutWidget: vi.fn() }));
vi.mock('@/utils/switchCity', () => ({ switchCity: vi.fn() }));
vi.mock('@/modules/cart/cartItemsMobile', () => ({ default: () => null }));
vi.mock('@/modules/recommendations/cartRecommendations', () => ({ default: () => null }));
vi.mock('@/modules/recommendations/recommendationMobileList', () => ({ default: () => null }));
vi.mock('@/ui/Font.js', () => ({ roboto: { variable: '' } }));
vi.mock('@/ui/MyTextInput', () => ({ default: () => null }));
vi.mock('@/ui/MySwitch.js', () => ({ SwitchBasketPC: () => null, SwitchBasketMobile: () => null }));
vi.mock('@/ui/Icons.js', () => ({
  ArrowDownBasketModalPC: () => null, ArrowDownCartMobile: () => null,
  CityBasketModalPC: () => null, HomeBasketModalPC: () => null,
  PointBasketModalPC: () => null, TimeBasketModalPC: () => null,
  CardBasketModalPC: () => null, MessageBasketModalPC: () => null,
}));

let host;
let root;
beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  vi.clearAllMocks();
  fixture.auth = 'auth';
  fixture.log.mockResolvedValue({ st: true });
  fixture.cart = {
    typeOrder: 'dev', orderAddr: { point_id: 7 }, itemsOffDops: [], itemsCount: 0, comment: '',
    getMySavedAddr: vi.fn(), check_need_dops: vi.fn(), setActiveModalBasket: vi.fn(),
    setTypePay: fixture.select,
  };
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

async function openPaymentOptions(width) {
  await page.viewport(width, 900);
  await act(async () => root.render(<FormOrder cityName="samara" />));
  expect(fixture.log).not.toHaveBeenCalled();
  await act(async () => getByRole(host, 'button', { name: 'Способ оплаты' }).click());
}

describe.each([668, 1280])('меню оплаты на ширине %s', (width) => {
  it.each([
    [1, 'control', ['Наличными курьеру', 'Картой на сайте', 'СБП на сайте']],
    [2, 'treatment', ['Наличными курьеру', 'СБП · через приложение банка', 'Картой на сайте']],
  ])('покупатель %s видит свой вариант %s', async (buyer, variant, names) => {
    fixture.buyer = buyer;
    await openPaymentOptions(width);
    const menu = within(getByRole(document.body, 'menu'));
    expect(menu.getAllByRole('menuitem').map((item) => item.textContent)).toEqual(names);
    await act(async () => root.render(<FormOrder cityName="samara" />));
    expect(fixture.log).toHaveBeenCalledTimes(1);
    expect(fixture.log).toHaveBeenCalledWith('profile', expect.objectContaining({
      type: 'save_user_actions', event: 'sbp_priority_v1.' + variant,
      user_id: 'test-token', city_id: 'samara', data: '7',
    }));
    await act(async () => menu.getByRole('menuitem', { name: /СБП/ }).click());
    expect(fixture.select).toHaveBeenCalledWith({ id: 'sbp', name: 'СБП на сайте' });
  });
});

it('сохраняет оплату в кафе при обычном самовывозе', async () => {
  fixture.buyer = 2;
  fixture.cart.typeOrder = 'pic';
  await openPaymentOptions(1280);
  const items = within(getByRole(document.body, 'menu')).getAllByRole('menuitem');
  expect(items.map((item) => item.textContent)).toEqual(['В кафе']);
  expect(fixture.log).not.toHaveBeenCalled();
});

it('для гостя открывает авторизацию до показа способов оплаты', async () => {
  fixture.buyer = null;
  fixture.auth = null;
  await openPaymentOptions(668);
  expect(fixture.requestAuth).toHaveBeenCalledWith(true);
  expect(fixture.log).not.toHaveBeenCalled();
});

it('после поворота не открывает меню повторно до нажатия на способ оплаты', async () => {
  fixture.buyer = 2;
  await openPaymentOptions(860);
  expect(getByRole(document.body, 'menu')).toBeTruthy();
  await act(async () => {
    await page.viewport(375, 860);
    await new Promise(requestAnimationFrame);
  });
  expect(host.querySelector('.CartMobileContainer')).not.toBeNull();
  await act(async () => {
    await page.viewport(860, 375);
    await new Promise(requestAnimationFrame);
  });
  expect(host.querySelector('.modalBasketContainer')).not.toBeNull();
  expect(queryByRole(document.body, 'menu')).toBeNull();
  expect(fixture.log).toHaveBeenCalledTimes(1);
  await act(async () => getByRole(host, 'button', { name: 'Способ оплаты' }).click());
  expect(getByRole(document.body, 'menuitem', { name: 'СБП · через приложение банка' })).toBeTruthy();
  expect(fixture.log).toHaveBeenCalledTimes(2);
});
