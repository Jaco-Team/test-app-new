export type FeedbackVariant = 'emoji' | 'stars';
export interface Cafe {
  address?: string;
  city?: string;
  name?: string;
  active?: boolean;
  status?: string;
}

export interface RatingRule {
  rating: number;
  scenario: 'incident' | 'positive';
  shows_issue_section: boolean;
  shows_photo_section: boolean;
  shows_comment_section: boolean;
  creates_incident: boolean;
}

export interface Issue {
  code: string;
  label: string;
  ratings: number[];
  is_other: boolean;
  photo_requirement: 'optional' | 'required' | 'not_required';
}

export interface FeedbackForm {
  form_token: string;
  server_date?: string;
  cafe: Cafe;
  rating_rules: RatingRule[];
  issues: Issue[];
  limits?: {
    max_issues?: number;
    max_photos?: number;
    max_photo_bytes?: number;
  };
}

interface ReviewRequest {
  token: string;
  formToken: string;
  uiVariant: FeedbackVariant;
  rating: number;
  idempotencyKey: string;
}

interface StartRequest extends ReviewRequest {
  honeypot: string;
  timeOnPageMs: number;
}

interface CompleteRequest extends ReviewRequest {
  reviewToken: string;
  issues: string[];
  issueOther: string;
  comment: string;
  photos: File[];
}

interface StartedReview {
  status: string;
  idempotent: boolean;
  review_token?: string;
}

export interface ReviewResult {
  status?: string;
  scenario?: RatingRule['scenario'];
  already_submitted?: boolean;
  idempotent?: boolean;
  incident_created?: boolean;
}

type FeedbackErrorKind =
  | 'inactive'
  | 'invalid'
  | 'replay'
  | 'submitted'
  | 'field'
  | 'rate'
  | 'network';
type FieldErrors = Record<string, string[] | string>;

interface ResponseMetadata {
  st: boolean;
  retry_after?: number;
  code?: string;
  error?: string;
  status?: string;
  text?: string;
  message?: string;
  errors?: FieldErrors;
}

interface ErrorOptions {
  kind?: FeedbackErrorKind;
  status?: number;
  fields?: FieldErrors | null;
  retryAfter?: number;
  code?: string;
}

const DEFAULT_API_URL =
  'https://api2.jacochef.ru/site/public/index.php/cafe_review';
const BROWSER_ID_STORAGE_KEY = 'cafe-feedback.browser-id.v1';
const BROWSER_ID_COOKIE_KEY = 'cafe-feedback.browser-id.v1';
const BROWSER_ID_PATTERN = /^[a-f0-9]{32}$/;
const BROWSER_ID_MAX_AGE = 31536000;
const SEMANTIC_COOLDOWN_CODE = 'review_already_submitted';

let memoryBrowserId = '';

export class CafeFeedbackApiError extends Error {
  readonly kind: FeedbackErrorKind;
  readonly status: number;
  readonly fields: FieldErrors | null;
  readonly retryAfter: number;
  readonly code: string;

  constructor(
    message: string,
    {
      kind = 'network',
      status = 0,
      fields = null,
      retryAfter = 0,
      code = '',
    }: ErrorOptions = {}
  ) {
    super(message);
    this.name = 'CafeFeedbackApiError';
    this.kind = kind;
    this.status = status;
    this.fields = fields;
    this.retryAfter = normalizeRetryAfter(retryAfter);
    this.code = typeof code === 'string' ? code : '';
  }
}

function apiUrl() {
  return process.env.NEXT_PUBLIC_CAFE_REVIEW_API_URL || DEFAULT_API_URL;
}

function errorKind(
  status: number,
  payload: ResponseMetadata | null,
  retryAfter: number
): FeedbackErrorKind {
  if (
    status === 429 &&
    payload?.code === SEMANTIC_COOLDOWN_CODE &&
    retryAfter > 0
  ) {
    return 'submitted';
  }

  const marker = [
    payload?.code,
    payload?.error,
    payload?.status,
    payload?.text,
    payload?.message,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (
    marker.includes('кафе не найден') ||
    marker.includes('cafe not found') ||
    marker.includes('inactive') ||
    marker.includes('неактив')
  ) {
    return 'inactive';
  }
  if (status === 401 || status === 404) return 'invalid';
  if (status === 409) return 'replay';
  if (status === 422) return 'field';
  if (status === 429) return 'rate';
  return 'network';
}

function defaultMessage(kind: FeedbackErrorKind) {
  const messages = {
    inactive: 'Эта точка сейчас не принимает отзывы.',
    invalid: 'Ссылка недействительна или срок её действия истёк.',
    replay: 'Отзыв по этой ссылке уже отправлен.',
    submitted: 'Отзыв уже сохранён.',
    field: 'Проверьте заполненные поля и попробуйте ещё раз.',
    rate: 'Слишком много попыток. Подождите немного и попробуйте снова.',
    network: 'Не удалось связаться с сервером. Проверьте интернет.',
  };

  return messages[kind] || messages.network;
}

function normalizeRetryAfter(value: unknown) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
    ? value
    : 0;
}

function pluralizeRussian(value: number, forms: [string, string, string]) {
  const mod100 = value % 100;
  const mod10 = value % 10;
  if (mod100 >= 11 && mod100 <= 14) return forms[2];
  if (mod10 === 1) return forms[0];
  if (mod10 >= 2 && mod10 <= 4) return forms[1];
  return forms[2];
}

function rateLimitMessage(retryAfter: number) {
  const secondsTotal = normalizeRetryAfter(retryAfter);
  if (!secondsTotal) return defaultMessage('rate');

  const minutes = Math.floor(secondsTotal / 60);
  const seconds = secondsTotal % 60;
  const parts = [];
  if (minutes) {
    parts.push(
      `${minutes} ${pluralizeRussian(minutes, ['минуту', 'минуты', 'минут'])}`
    );
  }
  if (seconds) {
    parts.push(
      `${seconds} ${pluralizeRussian(seconds, [
        'секунду',
        'секунды',
        'секунд',
      ])}`
    );
  }

  return `Повторить отправку можно через ${parts.join(' ')}.`;
}

function createBrowserId() {
  const secureCrypto = globalThis.crypto;
  if (!secureCrypto || typeof secureCrypto.getRandomValues !== 'function') {
    throw new CafeFeedbackApiError(
      'Браузер не поддерживает безопасное создание идентификатора. Обновите браузер и попробуйте снова.'
    );
  }

  const bytes = new Uint8Array(16);
  secureCrypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join(
    ''
  );
}

function readStoredBrowserId() {
  try {
    const value =
      globalThis.localStorage?.getItem(BROWSER_ID_STORAGE_KEY) || '';
    return BROWSER_ID_PATTERN.test(value) ? value : '';
  } catch {
    return '';
  }
}

function readCookieBrowserId() {
  try {
    const cookies = String(globalThis.document?.cookie || '').split(';');
    for (const cookie of cookies) {
      const separator = cookie.indexOf('=');
      if (separator < 0) continue;
      const name = cookie.slice(0, separator).trim();
      if (name !== BROWSER_ID_COOKIE_KEY) continue;
      const value = decodeURIComponent(cookie.slice(separator + 1).trim());
      return BROWSER_ID_PATTERN.test(value) ? value : '';
    }
  } catch {
    return '';
  }
  return '';
}

function writeStoredBrowserId(value: string) {
  try {
    globalThis.localStorage?.setItem(BROWSER_ID_STORAGE_KEY, value);
  } catch {
    // В закрытом режиме браузера остаются cookie или память вкладки.
  }
}

function writeCookieBrowserId(value: string) {
  try {
    if (!globalThis.document) return;
    const secure = globalThis.location?.protocol === 'https:' ? '; Secure' : '';
    globalThis.document.cookie =
      `${BROWSER_ID_COOKIE_KEY}=${encodeURIComponent(value)}` +
      `; Path=/feedback; Max-Age=${BROWSER_ID_MAX_AGE}; SameSite=Lax${secure}`;
  } catch {
    // Если cookie заблокированы, localStorage и память работают независимо.
  }
}

function browserId() {
  const stored = readStoredBrowserId();
  const cookie = readCookieBrowserId();
  memoryBrowserId =
    stored ||
    cookie ||
    (BROWSER_ID_PATTERN.test(memoryBrowserId)
      ? memoryBrowserId
      : createBrowserId());

  writeStoredBrowserId(memoryBrowserId);
  writeCookieBrowserId(memoryBrowserId);
  return memoryBrowserId;
}

export function isSemanticCafeFeedbackCooldown(error: unknown) {
  return (
    error instanceof CafeFeedbackApiError &&
    error.status === 429 &&
    error.code === SEMANTIC_COOLDOWN_CODE &&
    error.retryAfter > 0
  );
}

async function parseResponse<T>(response: Response): Promise<T> {
  let payload: (T & ResponseMetadata) | null = null;

  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok || !payload || payload.st !== true) {
    const retryAfter = normalizeRetryAfter(payload?.retry_after);
    const code = typeof payload?.code === 'string' ? payload.code : '';
    const kind = errorKind(response.status, payload, retryAfter);
    throw new CafeFeedbackApiError(
      kind === 'submitted'
        ? defaultMessage('submitted')
        : kind === 'rate' && retryAfter
          ? rateLimitMessage(retryAfter)
          : payload?.text || payload?.message || defaultMessage(kind),
      {
        kind,
        status: response.status,
        fields: payload?.errors || null,
        retryAfter,
        code,
      }
    );
  }

  return payload;
}

type ReviewFields = {
  token: string;
  form_token: string;
  ui_variant: FeedbackVariant;
  rating: number;
  idempotency_key: string;
};

type CafeRequest =
  | { type: 'get_form'; token: string; ui_variant?: FeedbackVariant }
  | (ReviewFields & {
      type: 'start_review';
      honeypot: string;
      time_on_page_ms: number;
    })
  | (ReviewFields & {
      type: 'complete_review';
      review_token: string;
      issues: string;
      issue_other: string;
      comment: string;
      photos: File[];
    });

type CafeResponse = {
  get_form: FeedbackForm;
  start_review: StartedReview;
  complete_review: ReviewResult;
};

async function postFormData<T extends CafeRequest>(
  entries: T
): Promise<CafeResponse[T['type']]> {
  const body = new FormData();
  const requestEntries = {
    ...entries,
    browser_id: browserId(),
  };

  Object.entries(requestEntries).forEach(([key, value]) => {
    if (key === 'photos' && Array.isArray(value)) {
      value.forEach((photo) => body.append('photos[]', photo));
      return;
    }

    if (value !== undefined && value !== null) {
      body.append(key, String(value));
    }
  });

  let response;
  try {
    response = await fetch(apiUrl(), {
      method: 'POST',
      body,
      credentials: 'omit',
      cache: 'no-store',
      headers: {
        Accept: 'application/json',
      },
    });
  } catch {
    throw new CafeFeedbackApiError(defaultMessage('network'));
  }

  return parseResponse<CafeResponse[T['type']]>(response);
}

// The variant lets the backend refuse a link issued for the other form
// (stars vs emoji) before the visitor starts filling it in.
export function getCafeFeedbackForm(
  token: string,
  uiVariant?: FeedbackVariant
) {
  return postFormData({
    type: 'get_form',
    token,
    ui_variant: uiVariant,
  });
}

export function startCafeReview({
  token,
  formToken,
  uiVariant,
  rating,
  idempotencyKey,
  honeypot,
  timeOnPageMs,
}: StartRequest) {
  return postFormData({
    type: 'start_review',
    token,
    form_token: formToken,
    ui_variant: uiVariant,
    rating,
    idempotency_key: idempotencyKey,
    honeypot,
    time_on_page_ms: timeOnPageMs,
  });
}

export function completeCafeReview({
  token,
  formToken,
  reviewToken,
  idempotencyKey,
  rating,
  uiVariant,
  issues,
  issueOther,
  comment,
  photos,
}: CompleteRequest) {
  return postFormData({
    type: 'complete_review',
    token,
    form_token: formToken,
    review_token: reviewToken,
    idempotency_key: idempotencyKey,
    rating,
    ui_variant: uiVariant,
    issues: JSON.stringify(issues),
    issue_other: issueOther,
    comment,
    photos,
  });
}
