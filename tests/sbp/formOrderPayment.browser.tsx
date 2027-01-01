import { cartLine } from '../shared/cartFixtures';
import { textContrast } from '@stories/shared/lib/storybook/textContrast';
import type { CartState } from '@/site/entities/session/types';
import { required } from '../shared/required';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { getByRole, queryByRole, within } from '@testing-library/dom';
import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FormOrder from '@/site/widgets/cart/ui/formOrder';
import DopsForm from '@/site/widgets/cart/ui/dopsForm';
import CartMenuMobile from '@/site/widgets/cart/ui/cartMenuMobile';
import MailForm from '@/site/widgets/cart/ui/mailForm';
import BasketPC from '@/site/widgets/cart/ui/basketPC';
import '@/styles/cart/cartMobile.scss';
import '@/styles/header/basketPC.scss';
import '@/styles/header/basketModalPC.scss';

const fixture = vi.hoisted(() => ({
  buyer: 1 as number | null,
  mail: '',
  revision: 0,
  city: 'samara',
  token: 'test-token',
  alert: vi.fn(),
  showLoad: vi.fn(),
  cart: {} as Partial<CartState>,
  auth: 'auth' as string | null,
  select: vi.fn(),
  setUser: vi.fn(),
  updateUser: vi.fn(),
  log: vi.fn(),
  requestAuth: vi.fn(),
  setBasket: vi.fn(),
}));

vi.mock('next/router', () => ({ useRouter: () => ({}) }));
vi.mock('@/site/entities/session', () => ({
  useCartStore: Object.assign(
    (select: (state: Partial<CartState>) => unknown) => select(fixture.cart),
    { getState: () => fixture.cart }
  ),
  useCitiesStore: Object.assign(
    (select: (state: { thisCity: string; thisCityRu: string }) => unknown) =>
      select({ thisCity: fixture.city, thisCityRu: 'Самара' }),
    { getState: () => ({ thisCity: fixture.city }) }
  ),
  useHeaderStoreNew: Object.assign(
    (select: (state: Record<string, unknown>) => unknown) =>
      select({
        isAuth: fixture.auth,
        token: fixture.auth ? fixture.token : '',
        openBasket: true,
        setActiveBasket: fixture.setBasket,
        setActiveModalAuth: fixture.requestAuth,
        showLoad: fixture.showLoad,
        setActiveModalAlert: fixture.alert,
      }),
    {
      getState: () => ({
        token: fixture.auth ? fixture.token : '',
        showLoad: fixture.showLoad,
        setActiveModalAlert: fixture.alert,
      }),
    }
  ),
  useHomeStore: (select: (state: Record<string, never>) => unknown) =>
    select({}),
  useProfileStore: Object.assign(
    (select: (state: Record<string, unknown>) => unknown) =>
      select({
        userInfo: { id: fixture.buyer, mail: fixture.mail },
        sessionRevision: fixture.revision,
        setUser: fixture.setUser,
        updateUser: fixture.updateUser,
        getUserInfo: vi.fn(),
      }),
    {
      getState: () => ({
        sessionRevision: fixture.revision,
        saveUserActions: vi.fn(),
      }),
    }
  ),
}));
vi.mock('@/site/shared/api/client', () => ({ api: fixture.log }));
vi.mock('@/site/shared/analytics/metrika', () => ({
  reachGoal: vi.fn(),
  reachGoalSplit: vi.fn(),
}));
vi.mock('@/storefront/shared/media/itemImage', () => ({
  getItemImageUrl: () => '',
  DEFAULT_ITEM_IMAGE_SRC: '',
}));
vi.mock('@/site/shared/ui/CdnPicture', () => ({
  CdnImage: ({ alt }: { alt: string }) => <span role="img" aria-label={alt} />,
}));
vi.mock('@/storefront/shared/lib/sbpEnabled', () => ({
  isSbpEnabled: () => true,
}));
vi.mock('@/site/shared/lib/checkoutWidgetLoader', () => ({
  preloadYooMoneyCheckoutWidget: vi.fn(),
}));
vi.mock('@/site/features/city/model/switchCity', () => ({
  switchCity: vi.fn(),
}));
vi.mock('@/site/features/recommendations/ui/cartRecommendations', () => ({
  default: () => null,
}));
vi.mock('@/site/features/recommendations/ui/recommendationMobileList', () => ({
  default: () => null,
}));
vi.mock('@/site/features/address/ui/modalAddressMobile', () => ({
  default: () => null,
}));
vi.mock('@/site/features/address/ui/modalGetAddressMobile', () => ({
  default: () => null,
}));
vi.mock('@/storefront/shared/ui/Font', () => ({ roboto: { variable: '' } }));
vi.mock('@/storefront/shared/ui/MySwitch', () => ({
  SwitchBasketPC: () => null,
  SwitchBasketMobile: () => null,
}));

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  vi.clearAllMocks();
  fixture.auth = 'auth';
  fixture.token = 'test-token';
  fixture.revision = 0;
  fixture.city = 'samara';
  fixture.updateUser.mockReset().mockResolvedValue(true);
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
    check_max_count: () => 99,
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

it.each([320, 667, 668, 768, 990, 991, 1280])(
  'на %s px у страницы корзины один H1, у модалки нет H1, подписи читаемы',
  async (width) => {
    await page.viewport(width, 900);
    fillBasket();
    await act(async () =>
      root.render(<FormOrder cityName="samara" isCartPage />)
    );
    const title = getByRole(host, 'heading', {
      level: 1,
      name: 'Оформить заказ',
    });
    expect(title.tagName).toBe('H1');
    expect(host.querySelectorAll('h1')).toHaveLength(1);
    expect(title.classList.contains('CartMobileText')).toBe(width <= 667);
    for (const name of [
      'Выберите адрес',
      'Способ оплаты',
      ...(width <= 667 ? ['Сообщение курьеру'] : []),
    ]) {
      expect(
        textContrast(within(host).getByText(name)),
        name
      ).toBeGreaterThanOrEqual(4.5);
    }
    const prices = host.querySelectorAll('.spanCount');
    expect(prices.length).toBeGreaterThan(0);
    for (const price of prices)
      expect(textContrast(price)).toBeGreaterThanOrEqual(4.5);

    await act(async () => root.render(<FormOrder cityName="samara" />));
    expect(
      host.querySelector('h1, [role="heading"][aria-level="1"]')
    ).toBeNull();
  }
);

it.each([375, 768, 1440])(
  'не показывает старые цены и даёт повторить загрузку меню на ширине %s',
  async (width) => {
    await page.viewport(width, 900);
    fillBasket();
    fixture.city = 'togliatti';
    const retry = vi.fn().mockResolvedValue(undefined);
    Object.assign(fixture.cart, {
      pendingCatalogItems: fixture.cart.items,
      getNewPriceItems: retry,
    });
    await act(async () =>
      root.render(<FormOrder cityName="togliatti" isCartPage />)
    );
    expect(getByRole(host, 'alert').textContent).toContain('обновить цены');
    expect(queryByRole(host, 'button', { name: 'Проверить заказ' })).toBeNull();
    expect(within(host).queryByLabelText('Сумма заказа')).toBeNull();
    expect(fixture.cart.getMySavedAddr).not.toHaveBeenCalled();
    await act(async () =>
      getByRole(host, 'button', { name: 'Обновить меню' }).click()
    );
    expect(retry).toHaveBeenCalledWith('togliatti');
    fixture.cart.pendingCatalogItems = null;
    await act(async () =>
      root.render(<FormOrder cityName="togliatti" isCartPage />)
    );
    expect(getByRole(host, 'button', { name: 'Проверить заказ' })).toBeTruthy();
  }
);

async function openPaymentOptions(width: number) {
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
    fixture.cart.items = [{ ...cartLine(1), cat_id: 1 }];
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
  Object.assign(fixture.cart, {
    openMenuCart: true,
    nameList: 'pay',
    setActiveMenuCart: close,
  });
  await act(async () => root.render(<CartMenuMobile cityName="samara" />));
  const sheet = within(
    getByRole(document.body, 'dialog', { name: 'Способ оплаты' })
  );
  await act(async () => sheet.getByRole('button', { name: /СБП/ }).click());
  expect(fixture.select).toHaveBeenCalledWith({
    id: 'sbp',
    name: 'СБП на сайте',
  });
  expect(close).toHaveBeenCalledWith(false, null);
});

function enterValue(input: HTMLElement, value: string) {
  if (!(input instanceof HTMLInputElement))
    throw new Error('Ожидалось поле ввода');
  required(
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  ).call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

it.each([375, 768, 1280])(
  'почта для чека на ширине %s проверяется перед сохранением для текущего города',
  async (width) => {
    await page.viewport(width, 900);
    fixture.mail = 'invalid@';
    Object.assign(fixture.cart, { openMailForm: true, setMailForm: vi.fn() });
    await act(async () => root.render(<MailForm cityName="samara" />));
    const form = within(
      getByRole(document.body, 'dialog', { name: 'Введите электронную почту' })
    );
    const input = form.getByRole('textbox', { name: 'Электронная почта' });
    const button = form.getByRole('button', { name: 'Сохранить' });
    await act(async () => button.click());
    expect(form.getByRole('alert').textContent).toContain(
      'Введите корректный email'
    );
    expect(fixture.updateUser).not.toHaveBeenCalled();
    await act(async () => enterValue(input, 'receipt@example.org'));
    await act(async () => button.click());
    expect(fixture.setUser).not.toHaveBeenCalled();
    expect(fixture.updateUser).toHaveBeenCalledWith(
      'profile',
      'samara',
      'test-token',
      { mail: 'receipt@example.org' }
    );
    expect(fixture.cart.setMailForm).toHaveBeenCalledWith(false);
  }
);

it.each([375, 768, 1280])(
  'для оплаты наличными поле сдачи на ширине %s передаёт только сумму',
  async (width) => {
    await page.viewport(width, 900);
    Object.assign(fixture.cart, {
      typePay: { id: 'cash', name: 'Наличными курьеру' },
      setSdacha: vi.fn(),
    });
    await act(async () => root.render(<FormOrder cityName="samara" />));
    const input = getByRole(host, 'textbox', { name: 'Сдача с суммы' });
    await act(async () => enterValue(input, '02 000 ₽'));
    expect(fixture.cart.setSdacha).toHaveBeenCalledWith('2000');
  }
);

function fillBasket() {
  const dish = { item_id: 135, name: 'Пепперони', count: 2, one_price: 659 };
  Object.assign(fixture.cart, {
    items: [dish],
    itemsOffDops: [dish],
    itemsCount: 2,
    dopListCart: [{ item_id: 17, name: 'Палочки', count: 0, one_price: 5 }],
    plus: vi.fn(),
    minus: vi.fn(),
    getInfoPromo: vi.fn(),
  });
}

it('после сохранения почты только одна из двух форм продолжает оформление', async () => {
  await page.viewport(1280, 900);
  fillBasket();
  const createOrder = vi.fn().mockResolvedValue('nothing');
  Object.assign(fixture.cart, {
    createOrder,
    typePay: { id: 'sbp', name: 'СБП на сайте' },
    orderAddr: { point_id: 7, xy: [53.2, 50.1] },
    openMailForm: true,
    continueCheckoutAfterEmail: true,
    setContinueCheckoutAfterEmail: (value: boolean) => {
      fixture.cart.continueCheckoutAfterEmail = value;
    },
  });
  const render = () =>
    act(async () =>
      root.render(
        <>
          <FormOrder cityName="samara" isCartPage />
          <FormOrder cityName="samara" />
        </>
      )
    );
  await render();
  expect(createOrder).not.toHaveBeenCalled();
  fixture.mail = 'receipt@example.org';
  fixture.cart.openMailForm = false;
  await render();
  await render();
  expect(createOrder).toHaveBeenCalledExactlyOnceWith('test-token', 'samara');
});

it('не восстанавливает очищенный комментарий при обновлении того же адреса', async () => {
  const changeComment = vi.fn();
  const address = { id: 8, comment: 'Не звонить' };
  Object.assign(fixture.cart, { orderAddr: address, changeComment });
  const render = () =>
    act(async () => root.render(<FormOrder cityName="samara" />));
  await render();
  fixture.cart.comment = address.comment;
  await render();
  fixture.cart.comment = '';
  fixture.cart.orderAddr = { ...address };
  await render();
  expect(changeComment).toHaveBeenCalledExactlyOnceWith(address.comment);
  fixture.cart.orderAddr = { id: 9, comment: 'Оставить у двери' };
  await render();
  expect(changeComment).toHaveBeenLastCalledWith('Оставить у двери');
});

it.each([375, 768, 1280])(
  'проверенный промокод заменяет черновик и сбрасывается при удалении на ширине %s',
  async (width) => {
    await page.viewport(width, 900);
    fillBasket();
    const render = () =>
      act(async () =>
        root.render(
          width <= 667 ? (
            <FormOrder cityName="samara" isCartPage />
          ) : (
            <BasketPC />
          )
        )
      );
    await render();
    const input = () =>
      within(document.body).getByPlaceholderText<HTMLInputElement>(
        'Есть промокод'
      );
    await act(async () => enterValue(input(), 'черновик'));
    await render();
    expect(input().value).toBe('черновик');
    fixture.revision++;
    await render();
    expect(input().value).toBe('');
    await act(async () => enterValue(input(), 'другой'));
    fixture.cart.promoInfo = { promo_name: 'ЛЕТО' };
    await render();
    expect(input().value).toBe('ЛЕТО');
    fixture.cart.promoInfo = null;
    await render();
    expect(input().value).toBe('');
  }
);

it.each([320, 667, 668, 990, 991, 1440])(
  'страница корзины на ширине %s показывает товары, приборы, сумму и промокод',
  async (width) => {
    await page.viewport(width, 900);
    fillBasket();
    await act(async () =>
      root.render(<FormOrder cityName="samara" isCartPage />)
    );
    const form = getByRole(host, 'main');
    expect(form.getBoundingClientRect().width).toBeGreaterThan(0);
    expect(form.scrollWidth).toBeLessThanOrEqual(form.clientWidth + 1);
    expect(Boolean(form.querySelector('.CartMobileContainer'))).toBe(
      width <= 667
    );
    expect(
      form.querySelectorAll(width <= 667 ? '.CartItems' : '.basketRow')
    ).toHaveLength(2);
    expect(
      within(form).getByLabelText('Сумма заказа').textContent.replace(/\s/g, '')
    ).toEqual('1318₽');
    expect(
      getByRole<HTMLButtonElement>(form, 'button', {
        name: 'Уменьшить количество Палочки',
      }).disabled
    ).toBe(true);
    await act(async () =>
      getByRole(form, 'button', {
        name: 'Увеличить количество Палочки',
      }).click()
    );
    expect(fixture.cart.plus).toHaveBeenCalledWith(17);
    await act(async () =>
      getByRole(form, 'button', {
        name: 'Уменьшить количество Пепперони',
      }).click()
    );
    expect(fixture.cart.minus).toHaveBeenCalledWith(135);
    const coupon = within(form).getByPlaceholderText('Есть промокод');
    await act(async () => {
      coupon.focus();
    });
    await act(async () => enterValue(coupon, 'СЕТ'));
    await act(async () => coupon.blur());
    expect(fixture.cart.getInfoPromo).toHaveBeenCalledWith('СЕТ', 'samara');
  }
);

it.each([768, 1440])(
  'не даёт оформить заказ из боковой корзины без каталога города на ширине %s',
  async (width) => {
    await page.viewport(width, 900);
    fillBasket();
    fixture.cart.pendingCatalogItems = fixture.cart.items ?? [];
    fixture.cart.getNewPriceItems = vi.fn().mockResolvedValue(undefined);
    await act(async () => root.render(<BasketPC />));
    const dialog = getByRole(document.body, 'dialog', { name: 'Корзина' });
    expect(dialog.textContent).not.toContain('Пепперони');
    expect(within(dialog).queryByPlaceholderText('Есть промокод')).toBeNull();
    const checkout = getByRole<HTMLButtonElement>(dialog, 'button', {
      name: 'Оформить заказ',
    });
    expect(checkout.disabled).toBe(true);
    await act(async () =>
      getByRole(dialog, 'button', { name: 'Обновить меню' }).click()
    );
    expect(fixture.cart.getNewPriceItems).toHaveBeenCalledWith('samara');
  }
);

it.each([768, 1440])(
  'боковая корзина на ширине %s передаёт управление форме оформления',
  async (width) => {
    await page.viewport(width, 900);
    fillBasket();
    await act(async () => root.render(<BasketPC />));
    const dialog = getByRole(document.body, 'dialog', { name: 'Корзина' });
    expect(dialog.textContent).toContain('Итого: 2 позиции');
    await act(async () =>
      getByRole<HTMLButtonElement>(dialog, 'button', {
        name: 'Оформить заказ',
      }).click()
    );
    expect(fixture.setBasket).toHaveBeenCalledWith(false);
    expect(fixture.cart.setActiveModalBasket).toHaveBeenCalledWith(true);
  }
);

it('в боковой корзине можно снять применённый промокод', async () => {
  await page.viewport(991, 900);
  fillBasket();
  fixture.cart.checkPromo = { st: true, text: 'Скидка' };
  await act(async () => root.render(<BasketPC />));
  await act(async () =>
    getByRole(document.body, 'button', { name: 'Убрать промокод' }).click()
  );
  expect(fixture.cart.getInfoPromo).toHaveBeenCalledWith('', 'samara');
});

it.each([375, 860, 1280])(
  'корзина /cart после входа на ширине %s обновляет адреса, сохраняя заказ',
  async (width) => {
    await page.viewport(width, 900);
    fixture.auth = null;
    fillBasket();
    fixture.cart.setActiveMenuCart = vi.fn();
    fixture.cart.orderAddr = null;
    const render = () =>
      act(async () => root.render(<FormOrder cityName="samara" isCartPage />));
    await render();
    await act(async () =>
      getByRole(host, 'button', { name: 'Выберите адрес' }).click()
    );
    expect(fixture.requestAuth).toHaveBeenCalledWith(true);
    vi.mocked(required(fixture.cart.getMySavedAddr)).mockClear();
    fixture.auth = 'auth';
    fixture.buyer = 1;
    fixture.cart.addrList = [
      { id: 8, name: 'Молодёжная, 2', addr_name: 'Работа' },
    ];
    await render();
    expect(fixture.cart.getMySavedAddr).toHaveBeenCalledWith('samara');
    expect(host.textContent).toContain('Пепперони');
    await act(async () =>
      getByRole(host, 'button', { name: 'Выберите адрес' }).click()
    );
    expect(fixture.requestAuth).toHaveBeenCalledTimes(1);
    if (width <= 667)
      expect(fixture.cart.setActiveMenuCart).toHaveBeenCalledWith(true, 'addr');
    else
      expect(getByRole(document.body, 'menu').textContent).toContain('Работа');
  }
);

it('пустая боковая корзина не открывает оформление и возвращает в меню', async () => {
  await page.viewport(991, 900);
  await act(async () => root.render(<BasketPC />));
  const dialog = getByRole(document.body, 'dialog', { name: 'Корзина' });
  expect(dialog.textContent).toContain('Пока пусто');
  expect(
    getByRole<HTMLButtonElement>(dialog, 'button', { name: 'Оформить заказ' })
      .disabled
  ).toBe(true);
  await act(async () =>
    getByRole(dialog, 'button', { name: 'В меню' }).click()
  );
  expect(fixture.setBasket).toHaveBeenCalledWith(false);
  expect(fixture.cart.setActiveModalBasket).not.toHaveBeenCalled();
});

function prepareCheckout() {
  fillBasket();
  const createOrder = vi.fn().mockResolvedValue('nothing');
  fixture.mail = 'client@example.org';
  Object.assign(fixture.cart, {
    createOrder,
    typePay: { id: 'sbp', name: 'СБП на сайте' },
    orderAddr: { point_id: 7, xy: [53.2, 50.1], sum_div: 120 },
    setMailForm: vi.fn((open: boolean) => {
      fixture.cart.openMailForm = open;
    }),
    setContinueCheckoutAfterEmail: (active: boolean) => {
      fixture.cart.continueCheckoutAfterEmail = active;
    },
    setDopsForm: vi.fn((open: boolean) => {
      fixture.cart.openDopsForm = open;
    }),
  });
  return createOrder;
}

const checkOrder = () =>
  getByRole(host, 'button', { name: /Проверить заказ/ }).click();
const promoReview = () =>
  within(getByRole(document.body, 'dialog', { name: 'Проверка промокода' }));

describe.each([375, 768, 1280])('проверка заказа на ширине %i', (width) => {
  beforeEach(async () => {
    await page.viewport(width, 900);
  });

  it('при отказе и сетевой ошибке сохраняет ввод, повтор продолжает оформление один раз', async () => {
    const createOrder = prepareCheckout();
    fixture.mail = '';
    fixture.updateUser
      .mockResolvedValueOnce(false)
      .mockRejectedValueOnce(new Error('offline'))
      .mockImplementationOnce(async () => {
        fixture.mail = 'valid@example.org';
        return true;
      });
    const render = () =>
      act(async () =>
        root.render(
          <>
            <FormOrder cityName="samara" isCartPage />
            <MailForm cityName="samara" />
          </>
        )
      );
    await render();
    await act(async () => checkOrder());
    await render();
    const modal = within(
      getByRole(document.body, 'dialog', { name: 'Введите электронную почту' })
    );
    const input = modal.getByRole<HTMLInputElement>('textbox', {
      name: 'Электронная почта',
    });
    await act(async () => enterValue(input, 'valid@example.org'));
    for (let attempt = 0; attempt < 2; attempt++) {
      await act(async () =>
        modal.getByRole('button', { name: 'Сохранить' }).click()
      );
      expect(modal.getByRole('alert').textContent).toContain(
        'Не удалось сохранить'
      );
      expect(input.value).toBe('valid@example.org');
      expect(fixture.setUser).not.toHaveBeenCalled();
      expect(fixture.cart.openMailForm).toBe(true);
      expect(createOrder).not.toHaveBeenCalled();
    }
    await act(async () =>
      modal.getByRole('button', { name: 'Сохранить' }).click()
    );
    await render();
    await render();
    expect(createOrder).toHaveBeenCalledExactlyOnceWith('test-token', 'samara');
  });

  it('после закрытия формы поздний ответ не продолжает заказ и не закрывает новый ввод', async () => {
    prepareCheckout();
    fixture.cart.openMailForm = true;
    fixture.cart.continueCheckoutAfterEmail = true;
    let finish!: (ok: boolean) => void;
    fixture.updateUser.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        })
    );
    const render = () =>
      act(async () => root.render(<MailForm cityName="samara" />));
    await render();
    const modal = within(
      getByRole(document.body, 'dialog', { name: 'Введите электронную почту' })
    );
    const save = modal.getByRole('button', { name: 'Сохранить' });
    await act(async () => {
      save.click();
      save.click();
    });
    expect(fixture.updateUser).toHaveBeenCalledTimes(1);
    expect(
      modal.getByRole<HTMLButtonElement>('button', { name: 'Сохраняем…' })
        .disabled
    ).toBe(true);
    await act(async () =>
      modal.getByRole('button', { name: 'Закрыть' }).click()
    );
    await render();
    expect(fixture.cart.continueCheckoutAfterEmail).toBe(false);
    fixture.cart.openMailForm = true;
    await render();
    await act(async () => finish(true));
    expect(fixture.cart.openMailForm).toBe(true);
    expect(fixture.cart.setMailForm).toHaveBeenCalledTimes(1);
  });

  it('отклонённый промокод требует согласия на сумму без скидки с учётом доставки', async () => {
    const createOrder = prepareCheckout();
    const getInfoPromo = vi.fn(async (code: string) => {
      Object.assign(fixture.cart, {
        promoInfo: null,
        checkPromo: null,
        free_drive: 0,
      });
      return { st: false, text: code ? 'Срок действия истёк' : '' };
    });
    Object.assign(fixture.cart, {
      promoInfo: { promo_name: 'ЛЕТО' },
      checkPromo: { st: true },
      allPrice: 1190,
      free_drive: 1,
      getInfoPromo,
    });
    await act(async () =>
      root.render(<FormOrder cityName="samara" isCartPage={width !== 768} />)
    );
    await act(async () => checkOrder());
    expect(createOrder).not.toHaveBeenCalled();
    expect(promoReview().getByRole('alert').textContent).toContain('истёк');
    expect(document.body.textContent?.replace(/\s/g, '')).toContain(
      'безпромокода—1438₽'
    );
    await act(async () =>
      promoReview()
        .getByRole('button', { name: 'Продолжить без промокода' })
        .click()
    );
    expect(getInfoPromo).toHaveBeenLastCalledWith('', 'samara');
    expect(createOrder).toHaveBeenCalledExactlyOnceWith('test-token', 'samara');
  });

  it('изменение скидки требует подтверждения новой суммы и повторной проверки кода', async () => {
    const createOrder = prepareCheckout();
    const getInfoPromo = vi.fn(async () => {
      fixture.cart.allPrice = 1240;
      return { st: true, text: 'Скидка' };
    });
    Object.assign(fixture.cart, {
      promoInfo: { promo_name: 'ЛЕТО' },
      checkPromo: { st: true },
      allPrice: 1190,
      getInfoPromo,
    });
    await act(async () =>
      root.render(<FormOrder cityName="samara" isCartPage />)
    );
    await act(async () => {
      checkOrder();
      checkOrder();
    });
    expect(getInfoPromo).toHaveBeenCalledTimes(1);
    expect(createOrder).not.toHaveBeenCalled();
    expect(document.body.textContent?.replace(/\s/g, '')).toContain(
      'Коплате—1360₽'
    );
    await act(async () =>
      promoReview().getByRole('button', { name: 'Подтвердить сумму' }).click()
    );
    expect(getInfoPromo).toHaveBeenCalledTimes(2);
    expect(createOrder).toHaveBeenCalledExactlyOnceWith('test-token', 'samara');
  });

  it('после выбора соусов сохранённая локальная скидка при сбое не позволяет оформить заказ', async () => {
    const createOrder = prepareCheckout();
    const getInfoPromo = vi
      .fn()
      .mockResolvedValueOnce({ st: false, text: '', reason: 'unavailable' })
      .mockResolvedValueOnce({ st: false, text: 'Промокод уже использован' });
    Object.assign(fixture.cart, {
      promoInfo: { promo_name: 'ЛЕТО' },
      checkPromo: { st: true },
      allPrice: 1190,
      openDopsForm: true,
      getInfoPromo,
    });
    await act(async () => root.render(<DopsForm />));
    await act(async () =>
      getByRole(document.body, 'button', { name: 'Продолжить' }).click()
    );
    expect(promoReview().getByRole('alert').textContent).toContain(
      'Не удалось проверить'
    );
    expect(createOrder).not.toHaveBeenCalled();
    await act(async () =>
      promoReview().getByRole('button', { name: 'Повторить проверку' }).click()
    );
    expect(promoReview().getByRole('alert').textContent).toContain(
      'уже использован'
    );
    expect(getInfoPromo).toHaveBeenCalledTimes(2);
    await act(async () =>
      promoReview().getByRole('button', { name: 'Вернуться к заказу' }).click()
    );
    expect(fixture.cart.setDopsForm).toHaveBeenCalledWith(false);
    expect(createOrder).not.toHaveBeenCalled();
  });
});

it.each(['аккаунт', 'город', 'корзина', 'повторный вход'])(
  'не отправляет заказ после проверки кода, если изменился контекст — %s',
  async (change) => {
    const createOrder = prepareCheckout();
    let resolve!: (value: { st: boolean; text: string }) => void;
    Object.assign(fixture.cart, {
      promoInfo: { promo_name: 'ЛЕТО' },
      checkPromo: { st: true },
      allPrice: 1190,
      getInfoPromo: () =>
        new Promise((done) => {
          resolve = done;
        }),
    });
    await act(async () =>
      root.render(<FormOrder cityName="samara" isCartPage />)
    );
    await act(async () => checkOrder());
    if (change === 'аккаунт') fixture.token = 'new-token';
    if (change === 'город') fixture.city = 'togliatti';
    if (change === 'корзина') fixture.cart.items = [];
    if (change === 'повторный вход') fixture.revision++;
    await act(async () => resolve({ st: true, text: '' }));
    expect(createOrder).not.toHaveBeenCalled();
    expect(fixture.showLoad).toHaveBeenLastCalledWith(false);
  }
);

it('после сетевого сбоя повторно проверяет код и создаёт один заказ с прежней скидкой', async () => {
  const createOrder = prepareCheckout();
  const getInfoPromo = vi
    .fn()
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({ st: true, text: 'Скидка' });
  Object.assign(fixture.cart, {
    promoInfo: { promo_name: 'ЛЕТО' },
    checkPromo: { st: true },
    allPrice: 1190,
    getInfoPromo,
  });
  await act(async () =>
    root.render(<FormOrder cityName="samara" isCartPage />)
  );
  await act(async () => checkOrder());
  expect(createOrder).not.toHaveBeenCalled();
  expect(
    promoReview().queryByRole('button', { name: 'Продолжить без промокода' })
  ).toBeNull();
  const retry = promoReview().getByRole('button', {
    name: 'Повторить проверку',
  });
  await act(async () => {
    retry.click();
    retry.click();
  });
  expect(getInfoPromo).toHaveBeenCalledTimes(2);
  expect(createOrder).toHaveBeenCalledExactlyOnceWith('test-token', 'samara');
});

it.each(['цена', 'промокод', 'заказ'])(
  'при подтверждении проверяет, не поменялись ли данные — %s',
  async (change) => {
    const createOrder = prepareCheckout();
    const getInfoPromo = vi.fn(async () => {
      fixture.cart.allPrice = 1240;
      return { st: true, text: 'Скидка' };
    });
    Object.assign(fixture.cart, {
      promoInfo: { promo_name: 'ЛЕТО' },
      checkPromo: { st: true },
      allPrice: 1190,
      getInfoPromo,
    });
    await act(async () =>
      root.render(<FormOrder cityName="samara" isCartPage />)
    );
    await act(async () => checkOrder());
    if (change === 'цена') fixture.cart.allPrice = 1250;
    if (change === 'промокод') fixture.cart.promoInfo = { promo_name: 'ЗИМА' };
    if (change === 'заказ') fixture.cart.comment = 'Изменение';
    await act(async () =>
      promoReview().getByRole('button', { name: 'Подтвердить сумму' }).click()
    );
    expect(createOrder).not.toHaveBeenCalled();
    expect(fixture.alert).toHaveBeenCalledWith(
      true,
      expect.stringContaining('Проверьте состав'),
      false
    );
    expect(getInfoPromo).toHaveBeenCalledTimes(1);
  }
);

it.each([
  ['2026-12-31T17:10:00Z', '2026-12-31', true, false],
  ['2026-12-31T20:01:00Z', '2026-12-31', false, true],
] as const)(
  'самовывоз и устаревшие даты в UTC+4 — %s',
  async (utc, date, warning, expired) => {
    const setDataTimeOrder = vi.fn();
    Object.assign(fixture.cart, {
      typeOrder: 'pic',
      dateTimeOrder: { id: 1, date, name: '17:00' },
      setDataTimeOrder,
    });
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date(utc));
      await act(async () =>
        root.render(<FormOrder cityName="samara" isCartPage />)
      );
      expect(
        host.textContent?.includes('Заказы на самовывоз выдаются до 22:00')
      ).toBe(warning);
      expect(setDataTimeOrder).not.toHaveBeenCalled();
      expect(host.textContent?.includes('Дата заказа уже прошла')).toBe(
        expired
      );
    } finally {
      vi.useRealTimers();
    }
  }
);

it.each([320, 768, 1440])(
  'после полуночи UTC+4 требует новый выбор даты и сохраняет ввод на ширине %i',
  async (width) => {
    await page.viewport(width, 900);
    const createOrder = prepareCheckout();
    const old = {
      id: '17:00',
      date: '2026-12-31',
      name: '17:00',
      text: 'Сегодня',
    };
    const setDataTimeOrder = vi.fn();
    Object.assign(fixture.cart, {
      dateTimeOrder: old,
      comment: 'У подъезда',
      setDataTimeOrder,
    });
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-12-31T20:01:00Z'));
      const render = () =>
        act(async () =>
          root.render(<FormOrder cityName="samara" isCartPage />)
        );
      await render();
      const button = getByRole(host, 'button', { name: 'Выберите время' });
      expect(button.getAttribute('aria-invalid')).toBe('true');
      expect(getByRole(host, 'alert').textContent).toContain(
        'Выберите новую дату'
      );
      await act(async () => checkOrder());
      expect(createOrder).not.toHaveBeenCalled();
      expect(setDataTimeOrder).not.toHaveBeenCalled();
      expect(fixture.alert).toHaveBeenCalledWith(
        true,
        expect.stringContaining('Дата заказа уже прошла'),
        false
      );
      expect(fixture.cart).toMatchObject({
        dateTimeOrder: old,
        comment: 'У подъезда',
        orderAddr: { point_id: 7 },
        typePay: { id: 'sbp' },
      });
      fixture.cart.dateTimeOrder = { ...old, date: '2027-01-01' };
      await render();
      expect(queryByRole(host, 'alert')).toBeNull();
      await act(async () => checkOrder());
      expect(createOrder).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  }
);
