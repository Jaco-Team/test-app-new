import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { getByRole, queryByRole, within } from '@testing-library/dom';
import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FormOrder from '@/modules/cartForm/formOrder';
import CartMenuMobile from '@/modules/cart/cartMenuMobile';
import MailForm from '@/modules/cart/mailForm';

const fixture = vi.hoisted(() => ({
  buyer: 1,
  mail: '',
  cart: {},
  auth: 'auth',
  select: vi.fn(),
  setUser: vi.fn(),
  updateUser: vi.fn(),
  log: vi.fn(),
  requestAuth: vi.fn(),
}));

vi.mock('next/router', () => ({ useRouter: () => ({}) }));
vi.mock('@/components/store.js', () => ({
  useCartStore: (select) => select(fixture.cart),
  useCitiesStore: (select) =>
    select({ thisCity: 'samara', thisCityRu: 'Самара' }),
  useHeaderStoreNew: (select) =>
    select({
      isAuth: fixture.auth,
      token: 'test-token',
      setActiveModalAuth: fixture.requestAuth,
    }),
  useHomeStore: (select) => select({}),
  useProfileStore: (select) =>
    select({
      userInfo: { id: fixture.buyer, mail: fixture.mail },
      setUser: fixture.setUser,
      updateUser: fixture.updateUser,
      getUserInfo: vi.fn(),
    }),
}));
vi.mock('@/components/api', () => ({ api: fixture.log }));
vi.mock('@/utils/sbpPayment', () => ({ isSbpEnabled: () => true }));
vi.mock('@/utils/checkoutWidgetLoader', () => ({
  preloadYooMoneyCheckoutWidget: vi.fn(),
}));
vi.mock('@/utils/switchCity', () => ({ switchCity: vi.fn() }));
vi.mock('@/modules/cart/cartItemsMobile', () => ({ default: () => null }));
vi.mock('@/modules/recommendations/cartRecommendations', () => ({
  default: () => null,
}));
vi.mock('@/modules/recommendations/recommendationMobileList', () => ({
  default: () => null,
}));
vi.mock('@/modules/profile/address/modalAddressMobile', () => ({ default: () => null }));
vi.mock('@/modules/profile/address/modalGetAddressMobile', () => ({ default: () => null }));
vi.mock('@/ui/Font.js', () => ({ roboto: { variable: '' } }));
vi.mock('@/ui/MyTextInput', () => ({ default: () => null }));
vi.mock('@/ui/MySwitch.js', () => ({
  SwitchBasketPC: () => null,
  SwitchBasketMobile: () => null,
}));
vi.mock('@/ui/Icons.js', () => ({
  ArrowDownBasketModalPC: () => null,
  ArrowDownCartMobile: () => null,
  CityBasketModalPC: () => null,
  HomeBasketModalPC: () => null,
  PointBasketModalPC: () => null,
  TimeBasketModalPC: () => null,
  CardBasketModalPC: () => null,
  IconClose: () => null,
  MessageBasketModalPC: () => null,
}));

let host;
let root;
beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  vi.clearAllMocks();
  fixture.auth = 'auth';
  fixture.mail = '';
  fixture.log.mockResolvedValue({ st: true });
  fixture.cart = {
    typeOrder: 'dev',
    orderAddr: { point_id: 7 },
    itemsOffDops: [],
    itemsCount: 0,
    comment: '',
    getMySavedAddr: vi.fn(),
    check_need_dops: vi.fn(),
    setActiveModalBasket: vi.fn(),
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
  await act(async () =>
    getByRole(host, 'button', { name: 'Способ оплаты' }).click()
  );
}

describe.each([668, 1280])('меню оплаты на ширине %s', (width) => {
  it.each([1, 2])(
    'покупатель %s видит СБП выше карты без записи теста',
    async (buyer) => {
      fixture.buyer = buyer;
      await openPaymentOptions(width);
      const menu = within(getByRole(document.body, 'menu'));
      expect(
        menu.getAllByRole('menuitem').map((item) => item.textContent)
      ).toEqual([
        'Наличными курьеру',
        'СБП · через приложение банка',
        'Картой на сайте',
      ]);
      await act(async () =>
        menu.getByRole('menuitem', { name: /СБП/ }).click()
      );
      expect(fixture.select).toHaveBeenCalledWith({
        id: 'sbp',
        name: 'СБП на сайте',
      });
      expect(fixture.log).not.toHaveBeenCalled();
    }
  );
});

describe('СБП выбрана заранее', () => {
  const render = async () =>
    act(async () => root.render(<FormOrder cityName="samara" />));

  // Покупатели 1 и 2 были в тестовой и контрольной группах sbp_default_v1.
  it.each([1, 2])(
    'покупателю %s ставит СБП без записи теста, если способ оплаты не выбран',
    async (buyer) => {
      Object.assign(fixture, { buyer, mail: 'client@example.com' });
      await render();
      expect(fixture.select).toHaveBeenCalledTimes(1);
      expect(fixture.select).toHaveBeenCalledWith({
        id: 'sbp',
        name: 'СБП на сайте',
      });
      expect(fixture.log).not.toHaveBeenCalled();
    }
  );

  it.each([
    ['без почты', { mail: '' }, {}],
    [
      'с уже выбранной оплатой',
      {},
      { typePay: { id: 'cash', name: 'Наличными курьеру' } },
    ],
    ['на самовывозе', {}, { typeOrder: 'pic', orderPic: { id: 7 } }],
    ['без адреса доставки', {}, { orderAddr: null }],
  ])('не ставит СБП %s', async (_, client, cart) => {
    Object.assign(fixture, { buyer: 4, mail: 'client@example.com' }, client);
    Object.assign(fixture.cart, cart);
    await render();
    expect(fixture.log).not.toHaveBeenCalled();
    expect(fixture.select).not.toHaveBeenCalled();
  });
});

it('сохраняет оплату в кафе при обычном самовывозе', async () => {
  fixture.buyer = 2;
  fixture.cart.typeOrder = 'pic';
  await openPaymentOptions(1280);
  const items = within(getByRole(document.body, 'menu')).getAllByRole(
    'menuitem'
  );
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

it.each([375, 860, 1280])(
  'связывает открытие корзины и остановку гостя на входе при ширине %i',
  async (width) => {
    fixture.buyer = null;
    fixture.auth = null;
    fixture.cart.items = [{ item_id: 1, cat_id: 1, count: 1 }];
    fixture.cart.itemsCount = 1;
    await page.viewport(width, 900);
    await act(async () => root.render(<FormOrder cityName="samara" />));
    await act(async () =>
      getByRole(host, 'button', { name: /Проверить заказ/ }).click()
    );
    expect(fixture.requestAuth).toHaveBeenCalledWith(true);
    const steps = fixture.log.mock.calls
      .filter(([, body]) => body.event === 'checkout_step')
      .map(([, body]) => body.data);
    const id = steps[0].split('|')[1];
    expect(id).toMatch(/^checkout_id=[a-f0-9-]{36}$/);
    expect(steps).toEqual([
      `step=opened|${id}|type=dev`,
      `step=stopped|${id}|type=dev|reason=auth`,
    ]);
  }
);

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
  await act(async () =>
    getByRole(host, 'button', { name: 'Способ оплаты' }).click()
  );
  expect(
    getByRole(document.body, 'menuitem', {
      name: 'СБП · через приложение банка',
    })
  ).toBeTruthy();
});

it('на телефоне выбор способа оплаты передаёт вариант из списка доступных способов и закрывает список', async () => {
  await page.viewport(375, 812);
  const close = vi.fn();
  Object.assign(fixture.cart, { openMenuCart: true, nameList: 'pay', setActiveMenuCart: close });
  await act(async () => root.render(<CartMenuMobile cityName="samara" />));
  const sheet = within(getByRole(document.body, 'dialog', { name: 'Способ оплаты' }));
  await act(async () => sheet.getByRole('button', { name: /СБП/ }).click());
  expect(fixture.select).toHaveBeenCalledWith({ id: 'sbp', name: 'СБП на сайте' });
  expect(close).toHaveBeenCalledWith(false, null);
});

function enterValue(input, value) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

it.each([375, 768, 1280])('почта для чека на ширине %s проверяется перед сохранением для текущего города', async (width) => {
  await page.viewport(width, 900);
  fixture.mail = 'invalid@';
  Object.assign(fixture.cart, { openMailForm: true, setMailForm: vi.fn() });
  await act(async () => root.render(<MailForm cityName="samara" />));
  const form = within(getByRole(document.body, 'dialog', { name: 'Введите электронную почту' }));
  const input = form.getByRole('textbox', { name: 'Электронная почта' });
  const button = form.getByRole('button', { name: 'Сохранить' });
  await act(async () => button.click());
  expect(form.getByRole('alert').textContent).toContain('Введите корректный email');
  expect(fixture.updateUser).not.toHaveBeenCalled();
  await act(async () => enterValue(input, 'receipt@example.org'));
  await act(async () => button.click());
  expect(fixture.setUser).toHaveBeenCalledWith({ id: fixture.buyer, mail: 'receipt@example.org' });
  expect(fixture.updateUser).toHaveBeenCalledWith('profile', 'samara', 'test-token');
  expect(fixture.cart.setMailForm).toHaveBeenCalledWith(false);
});

it.each([375, 768, 1280])('для оплаты наличными поле сдачи на ширине %s передаёт только сумму', async (width) => {
  await page.viewport(width, 900);
  Object.assign(fixture.cart, { typePay: { id: 'cash', name: 'Наличными курьеру' }, setSdacha: vi.fn() });
  await act(async () => root.render(<FormOrder cityName="samara" />));
  const input = getByRole(host, 'textbox', { name: 'Сдача с суммы' });
  await act(async () => enterValue(input, '02 000 ₽'));
  expect(fixture.cart.setSdacha).toHaveBeenCalledWith('2000');
});
