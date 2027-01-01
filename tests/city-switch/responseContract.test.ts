import { describe, expect, it } from 'vitest';
import {
  decodeResponse,
  transportFailure,
} from '../../site/shared/api/decodeResponse';
import { cityPageStatus } from '../../site/shared/api/cityPageResponse';
import { assertSiteEndpoints } from '../../config/siteEndpoints.mts';
import samples from '../contracts/site-responses.json';

const order = {
  st: true,
  order_id: 8,
  check: {
    order: { order_id: '8', point_id: 2 },
    items: [{ id: '1', count: '1', price: 250 }],
  },
};
const quote = {
  ...samples.check_my_cart.quote,
  cart_hash: 'a'.repeat(64),
  payment_methods: ['cash'],
};

it('принимает примеры ответов из проверок HTTP-маршрутов Laravel', () => {
  for (const [type, response] of Object.entries(samples)) {
    const data = type === 'check_my_cart' ? { ...response, quote } : response;
    expect(decodeResponse({ type }, data).kind, type).toBe('success');
  }
});

it('принимает расчёт из теста Laravel, выявляет повреждение итогов и позиций', () => {
  const request = { type: 'check_my_cart' };
  const decode = (fields: Record<string, unknown>) =>
    decodeResponse(request, { st: true, quote: { ...quote, ...fields } }).kind;
  expect(decode({})).toBe('success');
  for (const change of [
    { total: 901 },
    { discount: 101 },
    { my_cart: [] },
    { payment_methods: ['bad'] },
    { cart_hash: 'bad' },
    { my_cart: [{ ...quote.my_cart[0], count: -1 }, quote.my_cart[1]] },
  ]) {
    expect(decode(change)).toBe('invalid');
  }
});

it('различает бизнес-отказ, сбой связи и некорректный ответ', () => {
  const request = { type: 'create_order_pre', typePay: 'cash' };
  const changed = { st: false, quote, checkout_attempt: 'not_started' };
  expect(decodeResponse(request, changed)).toEqual({
    kind: 'rejected',
    data: changed,
  });
  expect(transportFailure({ response: { status: 503 } }, request).kind).toBe(
    'transport'
  );
  expect(decodeResponse(request, { st: true }).kind).toBe('invalid');
  expect(decodeResponse(request, order).kind).toBe('success');
});

it('проверяет чек и выбранный способ оплаты в том числе при восстановлении попытки', () => {
  const request = { type: 'get_order_attempt' };
  const data = { ...order, $myCart: 'sbp', order_attempt_status: 'complete' };
  const valid = {
    ...data,
    pay: {
      pay: { confirmation: { confirmation_url: 'https://yoomoney.ru/test' } },
    },
  };
  expect(decodeResponse(request, valid).kind).toBe('success');
  expect(decodeResponse(request, { ...data, $myCart: 'cash' }).kind).toBe(
    'success'
  );
  expect(
    decodeResponse(request, { st: false, order_attempt_status: 'pending' }).kind
  ).toBe('rejected');
  for (const result of [
    data,
    { ...data, pay: { pay: { confirmation: { confirmation_token: 'a' } } } },
    { ...valid, order_id: 7 },
    { ...valid, order_attempt_status: 'pending' },
    { ...valid, checkout_attempt: ['started'] },
    { ...valid, order_attempt_status: 'new' },
    { ...valid, check: { ...order.check, items: [] } },
  ]) {
    expect(decodeResponse(request, result).kind).toBe('invalid');
  }
});

it.each(['confirmed', 'canceled', 'pending'])(
  'статус подтверждения %s передаётся только строкой',
  (status) => {
    const request = { type: 'confirm_paid_order' };
    expect(decodeResponse(request, { st: true, status }).kind).toBe('success');
    for (const broken of [[status], 'bad', 1, null, undefined])
      expect(decodeResponse(request, { st: true, status: broken }).kind).toBe(
        'invalid'
      );
  }
);

it('для повторной СБП ожидает ссылку только в состоянии pending', () => {
  const request = { type: 'retry_sbp_payment' };
  for (const status of ['succeeded', 'canceled', 'processing'])
    expect(decodeResponse(request, { st: true, status }).kind).toBe('success');
  expect(decodeResponse(request, { st: true, status: 'pending' }).kind).toBe(
    'invalid'
  );
});

it('отличает отсутствие страницы от сбоя и пустого каталога', () => {
  const request = { type: 'get_page_info', page: 'menu', city_id: 'samara' };
  const page = {
    page: { page_h: 'Меню' },
    cats: [],
    cities: [],
    free_items: [],
    need_dop: {},
    all_items: [],
  };
  for (const data of [
    null,
    {},
    page,
    { ...page, all_items: [{ id: 1, name: 'Пицца' }] },
    { ...page, all_items: [{ id: 1, price: -1, name: 'Ролл' }] },
  ]) {
    const result = decodeResponse(request, data);
    expect(result.kind).toBe('invalid');
    if (result.kind === 'invalid')
      expect(cityPageStatus({ page: undefined, ...result.data })).toBe(
        'unavailable'
      );
  }
  expect(decodeResponse(request, { page: null }).kind).toBe('success');
  expect(
    decodeResponse({ ...request, page: 'about' }, { page: null }).kind
  ).toBe('success');
  expect(cityPageStatus({ page: null })).toBe('notFound');
  expect(
    decodeResponse({ type: 'get_items_cat' }, { main_cat: [], items: [] }).kind
  ).toBe('invalid');
  expect(
    decodeResponse({ ...request, page: 'info' }, { page: { pdf: {} } }).kind
  ).toBe('invalid');
});

it.each(['site_login', 'check_profile', 'checkAuthYandex', 'set_recovery_pwd'])(
  'авторизация %s без токена не принимается',
  (type) => {
    expect(decodeResponse({ type }, { st: true, token: 'test' }).kind).toBe(
      'success'
    );
    for (const token of ['', ' ', null, 123, undefined])
      expect(decodeResponse({ type }, { st: true, token }).kind).toBe(
        'invalid'
      );
  }
);

it('проверяет обязательные поля пользователя, ссылки и восстановления', () => {
  for (const type of ['check_token', 'getYaLinkAuth', 'check_recovery_code'])
    expect(decodeResponse({ type }, { st: true }).kind).toBe('invalid');
  expect(
    decodeResponse(
      { type: 'check_token' },
      { st: true, user: { login: '70000000000' } }
    ).kind
  ).toBe('success');
});

it('различает недоступную акцию и повреждённые скидку, подарок и спеццену', () => {
  const request = { type: 'get_promo' };
  const promo = {
    status_promo: true,
    limits: {},
    promo_text: { false: 'Недоступно' },
  };
  expect(decodeResponse(request, { ...promo, status_promo: false }).kind).toBe(
    'success'
  );
  for (const details of [
    { promo_action: '1', sale: { count_sale: 10 } },
    { promo_action: 2, items_add: [{ item_id: 1, count: 1 }] },
    { promo_action: 3, items_on_price: [{ item_id: 1, price: 100 }] },
  ]) {
    expect(decodeResponse(request, { ...promo, ...details }).kind).toBe(
      'success'
    );
    expect(
      decodeResponse(request, { ...promo, promo_action: details.promo_action })
        .kind
    ).toBe('invalid');
  }
});

it('для сборки обязательны оба публичных адреса без секретов', () => {
  const api = { NEXT_PUBLIC_SITE_API_BASE_URL: 'http://localhost:8080/' };
  expect(() => assertSiteEndpoints({})).toThrow(
    'NEXT_PUBLIC_SITE_API_BASE_URL'
  );
  expect(() => assertSiteEndpoints(api)).toThrow(
    'NEXT_PUBLIC_CAFE_REVIEW_API_URL'
  );
  for (const url of [
    '/',
    'file:///local',
    'https://name:password@localhost',
    'https://localhost/?s=1',
  ])
    expect(() =>
      assertSiteEndpoints({ ...api, NEXT_PUBLIC_CAFE_REVIEW_API_URL: url })
    ).toThrow();
  assertSiteEndpoints({
    ...api,
    NEXT_PUBLIC_CAFE_REVIEW_API_URL: 'https://example.test/feedback',
  });
});

it('проверяет ответ СБП без поля type и адрес перехода в банк', () => {
  const request = { order_id: 7, point_id: 8 };
  expect(decodeResponse(request, { st: true, status: 'succeeded' }).kind).toBe(
    'success'
  );
  expect(decodeResponse(request, { st: true }).kind).toBe('invalid');
  for (const confirmation_url of [
    'http://yoomoney.ru/',
    'https://example.test/',
    '',
  ]) {
    const confirmation = { confirmation_url };
    expect(
      decodeResponse(
        { type: 'create_order_pre', typePay: 'sbp' },
        { ...order, pay: { pay: { confirmation } } }
      ).kind
    ).toBe('invalid');
    expect(
      decodeResponse(
        { type: 'retry_sbp_payment' },
        { st: true, status: 'pending', ...confirmation }
      ).kind
    ).toBe('invalid');
  }
});

it('не принимает неполную карту сайта, акцию и пустые категории', () => {
  expect(decodeResponse({ type: 'get_sitemap' }, { category: [] }).kind).toBe(
    'invalid'
  );
  expect(decodeResponse({ type: 'get_banner_one' }, { banner: {} }).kind).toBe(
    'invalid'
  );
  expect(
    decodeResponse({ type: 'get_banner_one' }, { banner: null }).kind
  ).toBe('success');
  expect(decodeResponse({ type: 'get_banners' }, { banners: [{}] }).kind).toBe(
    'invalid'
  );
  expect(
    decodeResponse(
      { type: 'get_items_cat' },
      { main_cat: [], items: [{ items: [] }] }
    ).kind
  ).toBe('invalid');
});

describe('компактный каталог на границе CMS', () => {
  const request = {
    type: 'get_page_info',
    page: 'about',
    city_id: 'samara',
    catalog_mode: 'compact',
  };
  const page = { page: { page_h: 'О нас' }, cats: [], cities: [] };
  const compact = {
    version: 'c'.repeat(64),
    items: [[1, 'Ролл', null, '320', 1, 4, null, 1, 1, null, [3]]],
    limits: [[1, 17, -1]],
    extras: { rolls: [], pizza: [] },
  };
  it('отличает метаданные от каталога и поддерживает предыдущий сервер', () => {
    expect(decodeResponse(request, page).kind).toBe('invalid');
    expect(
      decodeResponse({ ...request, catalog_mode: 'none' }, page).kind
    ).toBe('success');
    expect(
      decodeResponse(request, { ...page, cart_catalog: compact }).kind
    ).toBe('success');
    const menu = { ...request, catalog_mode: 'menu' };
    expect(decodeResponse(menu, { ...page, cart_catalog: compact }).kind).toBe(
      'invalid'
    );
    expect(
      decodeResponse(menu, { ...page, cart_catalog: compact, tags: [] }).kind
    ).toBe('success');
    expect(
      decodeResponse(
        { ...request, catalog_mode: undefined },
        { ...page, cart_catalog: compact }
      ).kind
    ).toBe('invalid');
    expect(
      decodeResponse(request, {
        ...page,
        all_items: [{ id: 1, price: 320, name: 'Ролл' }],
        free_items: [],
        need_dop: {},
      }).kind
    ).toBe('success');
  });

  it.each([
    { version: '' },
    { items: [] },
    { items: [[1, 'Ролл', 100]] },
    { items: [[1, 'Ролл', null, -1, 1, 4, null, 1, 1, null, []]] },
    { limits: [[1, 17, -2]] },
    { limits: null },
    { extras: { rolls: [] } },
    { extras: { rolls: [{}], pizza: [] } },
  ])('не применяет повреждённые данные %j', (change) => {
    expect(
      decodeResponse(request, {
        ...page,
        cart_catalog: { ...compact, ...change },
      }).kind
    ).toBe('invalid');
  });
});
