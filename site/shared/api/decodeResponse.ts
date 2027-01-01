import type { CartProduct, CatalogProduct, GiftProduct } from './models';
import type { RequestError, RequestMetadata } from './requestPolicy';
import type { TransportResponse } from './responses';
import { paymentConfirmationUrl } from '../lib/paymentConfirmationUrl.ts';
import { validCompactCatalog } from './cartCatalog.ts';
import { record, validQuote } from './quote.ts';

type Fields = Record<string, unknown>;
type Failure = { st: false; transport_error: true; text: string };
export type ApiOutcome =
  | { kind: 'success'; data: Fields | unknown[] }
  | { kind: 'rejected'; data: Fields }
  | { kind: 'invalid'; data: Failure & { error_code: 'invalid_response' } }
  | { kind: 'transport'; data: Failure };

const nonempty = (v: unknown): v is string =>
  typeof v === 'string' && v.trim() !== '';
const oneOf = (value: unknown, choices: string[]) =>
  typeof value === 'string' && choices.includes(value);
const integer = (v: unknown) =>
  (typeof v === 'number' || (nonempty(v) && /^\d+$/.test(v))) &&
  Number.isSafeInteger(Number(v)) &&
  Number(v) > 0;
const price = (v: unknown) =>
  (typeof v === 'number' || (nonempty(v) && /^\d+(?:\.\d+)?$/.test(v))) &&
  Number.isFinite(Number(v)) &&
  Number(v) >= 0;
const rows = (items: unknown): items is Fields[] =>
  Array.isArray(items) && items.every(record);

function catalogProduct(item: Fields): item is Fields & CatalogProduct {
  return integer(item.id) && price(item.price) && nonempty(item.name);
}

function cartProduct(item: Fields): item is Fields & CartProduct {
  return integer(item.id) && integer(item.count) && price(item.price);
}

function gift(item: Fields): item is Fields & GiftProduct {
  return integer(item.item_id ?? item.id) && integer(item.count);
}

function validPage(request: RequestMetadata, body: Fields) {
  const page = body.page;
  if (request.page === 'info') {
    return (
      record(page) &&
      Object.values(page).every((v) => v == null || typeof v === 'string')
    );
  }
  if (page === null) return true;
  const validMetadata =
    record(page) &&
    ['title', 'page_h', 'description', 'content'].some((k) => k in page) &&
    ['title', 'page_h', 'description', 'content'].every(
      (k) => page[k] == null || typeof page[k] === 'string'
    ) &&
    rows(body.cats) &&
    rows(body.cities);
  if (!validMetadata) return false;
  if (request.catalog_mode === 'none') return true;
  if (request.catalog_mode === 'menu' && !rows(body.tags)) return false;
  if ('cart_catalog' in body)
    return (
      (request.catalog_mode === 'compact' || request.catalog_mode === 'menu') &&
      validCompactCatalog(body.cart_catalog)
    );
  // Пока обновляются экземпляры API, старый сервер может вернуть полный каталог.
  return (
    rows(body.free_items) &&
    (record(body.need_dop) || Array.isArray(body.need_dop)) &&
    rows(body.all_items) &&
    (String(request.city_id) === '-1' || body.all_items.length > 0) &&
    body.all_items.every(catalogProduct)
  );
}

function validOrder(body: Fields, payment: unknown) {
  if (
    body.order_attempt_status !== undefined &&
    body.order_attempt_status !== 'complete'
  )
    return false;
  const check = body.check;
  if (
    body.st !== true ||
    !integer(body.order_id) ||
    !record(check) ||
    !record(check.order) ||
    !integer(check.order.point_id) ||
    !integer(check.order.order_id) ||
    String(check.order.order_id) !== String(body.order_id) ||
    !rows(check.items) ||
    !check.items.length ||
    !check.items.every(cartProduct)
  )
    return false;
  const method = payment ?? body.$myCart;
  if (payment && body.$myCart != null && payment !== body.$myCart) return false;
  if (body.pay == null) return method === 'cash';
  if (
    !oneOf(method, ['online', 'sbp', 'pay_page']) ||
    !record(body.pay) ||
    !record(body.pay.pay)
  )
    return false;
  const confirmation = body.pay.pay.confirmation;
  return (
    record(confirmation) &&
    (Boolean(paymentConfirmationUrl(confirmation.confirmation_url)) ||
      (method !== 'sbp' && nonempty(confirmation.confirmation_token)))
  );
}

function validPromotion(body: Fields) {
  if (typeof body.status_promo !== 'boolean' || !record(body.promo_text))
    return false;
  if (
    !nonempty(body.promo_text.false) ||
    (body.promo_text.true != null && typeof body.promo_text.true !== 'string')
  )
    return false;
  if (!body.status_promo) return true;
  if (!record(body.limits) || !integer(body.promo_action)) return false;
  if (Number(body.promo_action) === 1)
    return record(body.sale) && price(body.sale.count_sale);
  if (Number(body.promo_action) === 2)
    return rows(body.items_add) && body.items_add.every(gift);
  if (Number(body.promo_action) === 3)
    return (
      rows(body.items_on_price) &&
      body.items_on_price.every(
        (item) => integer(item.item_id ?? item.id) && price(item.price)
      )
    );
  return false;
}

function validSuccess(request: RequestMetadata, body: Fields) {
  switch (request.type) {
    case undefined:
      return (
        body.st === true &&
        oneOf(body.status, ['succeeded', 'processing', 'pending', 'canceled'])
      );
    case 'get_sitemap':
      return rows(body.pages) && rows(body.category);
    case 'get_banners':
      return (
        rows(body.banners) && body.banners.every((banner) => integer(banner.id))
      );
    case 'get_banner_one':
      return (
        body.banner === null || (record(body.banner) && integer(body.banner.id))
      );
    case 'get_page_info':
      return validPage(request, body);
    case 'get_items_cat':
      return (
        rows(body.main_cat) &&
        rows(body.items) &&
        body.items.length > 0 &&
        body.items.some(
          (section) => Array.isArray(section.items) && section.items.length > 0
        ) &&
        body.items.every(
          (section) =>
            rows(section.items) && section.items.every(catalogProduct)
        )
      );
    case 'get_promo':
      return validPromotion(body);
    case 'check_my_cart':
      return body.st === true && validQuote(body.quote);
    case 'get_order_attempt':
      return (
        body.order_attempt_status === 'complete' &&
        validOrder(body, request.typePay)
      );
    case 'create_order_pre':
      return validOrder(body, request.typePay);
    case 'confirm_paid_order':
      return (
        body.st === true &&
        oneOf(body.status, ['confirmed', 'pending', 'canceled'])
      );
    case 'retry_sbp_payment':
      return (
        body.st === true &&
        (body.status === 'pending'
          ? Boolean(paymentConfirmationUrl(body.confirmation_url))
          : oneOf(body.status, ['processing', 'succeeded', 'canceled']))
      );
    case 'order_true':
      return body.st === true;
    case 'check_token':
      return (
        body.st === true &&
        record(body.user) &&
        (nonempty(body.user.login) || integer(body.user.login))
      );
    case 'check_profile':
    case 'site_login':
    case 'set_recovery_pwd':
    case 'checkAuthYandex':
      return body.st === true && nonempty(body.token);
    case 'getYaLinkAuth':
      return nonempty(body.link);
    case 'check_recovery_code':
      return body.st === true && nonempty(body.reset_token);
    case 'create_profile':
    case 'sendsmsrp':
      return body.st === true;
    default:
      return true;
  }
}

// Не передаём тело ошибочного ответа сервера в разметку и аналитику.
// transport_error сохраняет прежнюю семантику неизвестного результата команды.
function invalidResponse(): ApiOutcome {
  return {
    kind: 'invalid',
    data: {
      st: false,
      transport_error: true,
      error_code: 'invalid_response',
      text: 'Не удалось проверить ответ сервера. Попробуйте ещё раз.',
    },
  };
}

export function decodeResponse(
  request: RequestMetadata,
  value: unknown
): ApiOutcome {
  if (!record(value)) {
    if (
      ['get_date_pred', 'get_times_pred', 'get_my_saved_addr'].includes(
        request.type ?? ''
      ) &&
      rows(value)
    )
      return { kind: 'success', data: value };
    return invalidResponse();
  }
  if (
    (value.st !== undefined && typeof value.st !== 'boolean') ||
    (value.text != null && typeof value.text !== 'string') ||
    (value.error_code != null && typeof value.error_code !== 'string') ||
    (value.quote !== undefined && !validQuote(value.quote)) ||
    (value.checkout_attempt !== undefined &&
      !oneOf(value.checkout_attempt, ['not_started', 'started'])) ||
    (value.order_attempt_status !== undefined &&
      !oneOf(value.order_attempt_status, [
        'pending',
        'missing',
        'complete',
        'conflict',
        'expired',
      ]))
  )
    return invalidResponse();
  if (
    value.payment_order !== undefined &&
    (!record(value.payment_order) ||
      !integer(value.payment_order.point_id) ||
      !integer(value.payment_order.order_id))
  )
    return invalidResponse();
  if (value.st === false) return { kind: 'rejected', data: value };
  return validSuccess(request, value)
    ? { kind: 'success', data: value }
    : invalidResponse();
}

export function eventResponse(outcome: ApiOutcome): TransportResponse {
  return Array.isArray(outcome.data) ? {} : outcome.data;
}

export function transportFailure(
  error: RequestError,
  request: RequestMetadata
): ApiOutcome {
  const body = error?.response?.data;
  const text = typeof body === 'string' ? body : body?.text;
  return {
    kind: 'transport',
    data: {
      st: false,
      transport_error: true,
      text:
        request.__preserveErrorText && nonempty(text)
          ? text.trim()
          : 'Сервис временно недоступен. Проверьте интернет и попробуйте еще раз.',
    },
  };
}
