import { analyticsUrl } from '@/site/shared/analytics/analyticsUrl';
import {
  NextResponse,
  type NextRequest,
  type NextFetchEvent,
} from 'next/server';
import { normalizeCity } from '@/site/shared/routing/normalizeCity';
import { savedCityPath } from '@/site/shared/routing/savedCity';
import {
  isIsolatedSite,
  isTrackingRestrictedPage,
} from '@/site/shared/routing/tracking';
import {
  RECOMMENDATION_EXPERIMENT,
  RECOMMENDATION_EXPERIMENT_COOKIE,
  RECOMMENDATION_MODE_COOKIE,
  isRecommendationFeatureEnabled,
  recommendationExperimentTag,
} from '@/site/shared/lib/recommendations';
import { readServerRecommendationMode } from '@/site/shared/api/serverRecommendationMode';

function isLowerCase(str: string) {
  return str === str.toLowerCase();
}
function refDomain(ref: string) {
  try {
    return ref ? new URL(ref).hostname.replace(/^www\./, '') : '';
  } catch {
    return '';
  }
}

function isPageViewRequest(request: NextRequest, url: NextRequest['nextUrl']) {
  const dest = request.headers.get('sec-fetch-dest') || '';
  const mode = request.headers.get('sec-fetch-mode') || '';
  const accept = request.headers.get('accept') || '';

  const path = url.pathname;

  // Явно отсекаем файлы по расширению (icons, manifest, css, js и т.п.)
  if (path.includes('.')) return false;

  // Современные браузеры: только top-level navigation
  if (dest && dest !== 'document') return false;
  if (mode && mode !== 'navigate') return false;

  // Fallback для старых: ожидаем HTML
  if (!accept.includes('text/html')) return false;

  return true;
}

function classifySource({
  url,
  ref,
  utm,
}: {
  url: NextRequest['nextUrl'];
  ref: string;
  utm: Record<string, string>;
}) {
  // 1) Если есть UTM — они главные
  if (utm.utm_source || utm.utm_medium || utm.utm_campaign) {
    return {
      source: utm.utm_source || '(utm)',
      medium: utm.utm_medium || '(utm)',
      campaign: utm.utm_campaign || null,
      term: utm.utm_term || null,
      content: utm.utm_content || null,
      classifier: 'utm',
    };
  }
  // 2) Кликид — трактуем как платный трафик
  if (utm.gclid)
    return {
      source: 'google',
      medium: 'cpc',
      campaign: null,
      term: null,
      content: null,
      classifier: 'gclid',
    };
  if (utm.yclid)
    return {
      source: 'yandex',
      medium: 'cpc',
      campaign: null,
      term: null,
      content: null,
      classifier: 'yclid',
    };

  // 3) Реферер
  const host = refDomain(ref);
  if (!host)
    return {
      source: 'direct',
      medium: 'none',
      campaign: null,
      term: null,
      content: null,
      classifier: 'direct',
    };

  if (/google\./i.test(host))
    return {
      source: 'google',
      medium: 'organic',
      campaign: null,
      term: null,
      content: null,
      classifier: 'ref-organic',
    };
  if (/yandex\./i.test(host))
    return {
      source: 'yandex',
      medium: 'organic',
      campaign: null,
      term: null,
      content: null,
      classifier: 'ref-organic',
    };
  if (/bing\./i.test(host))
    return {
      source: 'bing',
      medium: 'organic',
      campaign: null,
      term: null,
      content: null,
      classifier: 'ref-organic',
    };

  // Внутренний переход не считаем источником
  const siteHost = url.host.replace(/^www\./, '');
  if (host === siteHost)
    return {
      source: 'direct',
      medium: 'none',
      campaign: null,
      term: null,
      content: null,
      classifier: 'internal',
    };

  // Иначе — реферальный трафик
  return {
    source: host,
    medium: 'referral',
    campaign: null,
    term: null,
    content: null,
    classifier: 'referral',
  };
}

function safeDecodeURIComponent(str: string) {
  try {
    return decodeURIComponent(str);
  } catch {
    return str;
  }
}

// Режем “хвост мусора” в каждом сегменте пути:
// - если встречаем пробел/контрол (в т.ч. %20, %00, %09, %0a/%0d и т.п.) → обрезаем сегмент до него
// - если сегмент начинается с & или %26 → считаем, что дальше мусор, обрываем путь на предыдущем сегменте
// - убираем эмодзи (если попали внутрь сегмента)
// - убираем хвостовые точки/дефисы
function sanitizePathname(pathname: string) {
  const raw = String(pathname || '');
  const parts = raw.split('/'); // raw сегменты (с %XX внутри)
  const out = ['']; // leading slash

  for (let i = 1; i < parts.length; i++) {
    const rawSeg = parts[i];
    if (!rawSeg) continue; // убираем пустые сегменты (//) и trailing '/'

    // /&xxx или /%26xxx или /%2526xxx -> обрываем путь на предыдущем сегменте
    if (/^(?:&|%26|%2526)/i.test(rawSeg)) break;

    // 1) literal пробелы/контролы (редко, но бывает)
    let cut = rawSeg.search(/[\s\x00-\x1F\x7F]/);

    // 2) %20 (space) и любые control-байты %00-%1F, %7F
    const m1 = rawSeg.search(/%(?:20|0[0-9a-f]|1[0-9a-f]|7f)/i);
    if (m1 !== -1) cut = cut === -1 ? m1 : Math.min(cut, m1);

    // 3) double-encode: %2520, %2500, %2509, ...
    const m2 = rawSeg.search(/%25(?:20|0[0-9a-f]|1[0-9a-f]|7f)/i);
    if (m2 !== -1) cut = cut === -1 ? m2 : Math.min(cut, m2);

    const rawPrefix = cut === -1 ? rawSeg : rawSeg.slice(0, cut);
    let seg = safeDecodeURIComponent(rawPrefix);

    // если после декода вдруг появились пробелы/контролы — режем по первому
    seg = seg.split(/[\s\x00-\x1F\x7F]/)[0];

    // вычищаем эмодзи, если вдруг попали в сегмент
    try {
      seg = seg.replace(/\p{Extended_Pictographic}+/gu, '');
    } catch {}

    // хвостовой мусор типа "rolly---" или "rolly..."
    seg = seg.replace(/[.\-]+$/g, '');

    if (!seg) break;
    out.push(seg);
  }

  let cleaned = out.join('/');

  // схлопываем /////
  cleaned = cleaned.replace(/\/{2,}/g, '/');

  // гарантируем leading slash
  if (!cleaned.startsWith('/')) cleaned = '/' + cleaned;

  // убираем trailing slash (кроме корня)
  if (cleaned.length > 1) cleaned = cleaned.replace(/\/+$/, '');

  // пусто -> корень
  if (cleaned === '') cleaned = '/';

  return cleaned;
}

export const config = {
  // Не перехватываем статику/служебные файлы
  matcher: [
    '/((?!api(?:/|$)|monitoring|_next|favicon.ico|robots.txt|sitemap.xml|images|fonts|static|.*\\.[a-zA-Z0-9]+$).*)',
  ],
};

export async function proxy(
  request: NextRequest,
  event?: Pick<NextFetchEvent, 'waitUntil'>
) {
  //const response = NextResponse.next()
  const { nextUrl } = request;

  // Оптимизатор запрашивает public-файлы без заголовков внешнего запроса.
  // Для них нельзя применять HTTPS-редиректы, очистку URL и трекинг сессий.
  if (
    /^\/api(?:\/|$)/.test(nextUrl.pathname) ||
    /\.[a-zA-Z0-9]+$/.test(nextUrl.pathname)
  ) {
    return NextResponse.next();
  }

  // флаг, что это именно загрузка страницы, а не иконка
  const isPageView = isPageViewRequest(request, nextUrl);

  // === ЕДИНЫЙ РЕДИРЕКТ (ОДИН ШАГ) ===
  // Собираем финальный URL сразу: https + lower-case + чистка "мусорных" query
  const target = nextUrl.clone();
  let changed = false;

  // 1) HTTPS — насильно даже на localhost для теста
  // const proto = request.headers.get('x-forwarded-proto')
  // if (proto !== 'https') {
  //   target.protocol = 'https'
  //   changed = true
  // }

  // 0) Санитайзим pathname: /samara/menu/rolly%20asdasd -> /samara/menu/rolly
  const cleanPath = sanitizePathname(target.pathname);
  if (cleanPath !== target.pathname) {
    target.pathname = cleanPath;
    changed = true;
  }

  const proto = request.headers.get('x-forwarded-proto');
  const forwardedHost = request.headers.get('x-forwarded-host');
  const requestHost = (forwardedHost || request.headers.get('host') || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const hostname = requestHost.startsWith('[')
    ? requestHost.slice(1, requestHost.indexOf(']'))
    : requestHost.split(':')[0] || nextUrl.hostname;
  if (
    hostname !== 'localhost' &&
    hostname !== '127.0.0.1' &&
    proto !== 'https'
  ) {
    target.protocol = 'https';
    changed = true;
  }

  // 2) Корень остаётся самостоятельной индексируемой страницей выбора города.

  // 3) Приводим path к lower-case (файлы не трогаем)
  if (!target.pathname.includes('.') && !isLowerCase(target.pathname)) {
    target.pathname = target.pathname.toLowerCase();
    changed = true;
  }

  // 3.1) Если в пути есть город, которого нет в нашем списке — редиректим на сохранённый в куках или дефолтный
  const parts = target.pathname.split('/').filter(Boolean);
  const cityFromPath = normalizeCity(parts[0]);
  const isCleaningRoute = parts[0] === 'cleaning';
  let redirectStatus = 308;

  if (parts.length > 0 && !cityFromPath && !isCleaningRoute) {
    const saved = normalizeCity(request.cookies.get('city')?.value ?? '');
    target.pathname = `/${saved || 'togliatti'}`;
    target.search = '';
    changed = true;
    redirectStatus = 307; // ВАЖНО: не permanent
  }

  // 3.2) Город сохранён и отличается от города в адресе — ведём в сохранённый.
  // Без сохранённого города остаёмся там, куда пришли по ссылке.
  // При ручной смене города cookie записывается только после успешного router.replace.
  // Данные Next для этого перехода и prefetch должны принадлежать запрошенному городу.
  const isRouteData =
    Boolean(nextUrl.buildId) || request.headers.get('x-nextjs-data') === '1';
  const savedCityTarget =
    !isRouteData &&
    savedCityPath(
      target.pathname,
      target.search,
      request.cookies.get('city')?.value ?? ''
    );
  if (savedCityTarget) {
    // Запрос данных страницы несёт город маршрута ещё и параметром — старый убираем.
    if (target.searchParams.get('city') === parts[0]) {
      target.searchParams.delete('city');
    }
    target.pathname = savedCityTarget;
    changed = true;
    redirectStatus = 307; // зависит от куки — не permanent и не в кеш
  }

  // 4) Чистим "мусорные" query (UTM не трогаем)
  if (
    target.searchParams.has('text') ||
    target.searchParams.has('showItem') ||
    Array.from(target.searchParams.keys()).some((k) => k.startsWith('act_'))
  ) {
    target.searchParams.delete('text');
    target.searchParams.delete('showItem');
    for (const k of Array.from(target.searchParams.keys()))
      if (k.startsWith('act_')) target.searchParams.delete(k);
    changed = true;
  }

  // 5) Если что-то поменяли — отдаём ОДИН 308 сразу на конечный URL
  if (changed && target.toString() !== nextUrl.toString()) {
    const res = NextResponse.redirect(target, redirectStatus);
    if (redirectStatus !== 308) res.headers.set('Cache-Control', 'no-store');
    return res;
  }
  // === КОНЕЦ ЕДИНОГО РЕДИРЕКТА ===

  const response = NextResponse.next();
  if (isTrackingRestrictedPage(nextUrl.pathname)) {
    response.headers.set('Referrer-Policy', 'no-referrer');
    return response;
  }

  // --- Спец-кука по UTM ---
  const utmParam = nextUrl.searchParams.get('utm');
  if (utmParam === 'promo123') {
    response.cookies.set('isSpecialUser', utmParam, {
      maxAge: 60 * 60 * 24 * 30,
      path: '/',
      sameSite: 'none',
      secure: true,
    });
  }

  // --- Чистим "мусорные" query --- уже сделали выше в едином блок
  // const qs = nextUrl.search
  // if (qs.includes('?text') || qs.includes('?showItem') || qs.includes('?act_')) {
  //   const newUrl = nextUrl.clone()
  //   newUrl.searchParams.delete('text')
  //   newUrl.searchParams.delete('showItem')
  //   for (const key of newUrl.searchParams.keys()) if (key.startsWith('act_')) newUrl.searchParams.delete(key)
  //   return NextResponse.redirect(newUrl, 301)
  // }

  // --- Приводим path к lower-case --- уже сделали выше в едином блок
  // const { pathname } = nextUrl
  // if (!isLowerCase(pathname) && !pathname.includes('.')) {
  //   const lowerUrl = nextUrl.clone()
  //   lowerUrl.pathname = pathname.toLowerCase()
  //   return NextResponse.redirect(lowerUrl, 301)
  // }

  const now = Date.now();
  const THIRTY_MIN = 30 * 60 * 1000;
  const currentSid = request.cookies.get('sid')?.value;
  const sidTs = Number(request.cookies.get('sid_ts')?.value || 0);
  const hasActiveSession =
    !!currentSid && sidTs > 0 && now - sidTs <= THIRTY_MIN;
  const sessionCookie = {
    path: '/',
    maxAge: 30 * 60,
    sameSite: 'lax' as const,
    secure: true,
  };
  if (!isPageView) {
    // Реальный переход Pages Router продлевает существующий визит. Предзагрузка
    // не назначает группу и не создаёт sid без записанного посещения страницы.
    if (
      hasActiveSession &&
      !request.headers.has('next-router-prefetch') &&
      request.headers.get('purpose') !== 'prefetch'
    ) {
      response.cookies.set('sid', currentSid, {
        ...sessionCookie,
        httpOnly: false,
      });
      response.cookies.set('sid_ts', String(now), {
        ...sessionCookie,
        httpOnly: true,
      });
    }
    return response;
  }

  // ---------------------- ТРЕКИНГ СЕССИЙ (визитов) ----------------------
  // vid — посетитель на 1 год. Не httpOnly: фронт передаёт vid/sid с заказом и
  // как distinct id в Umami (utils/umami.js); это случайный id, не секрет.
  let vid = request.cookies.get('vid')?.value;
  if (!vid) {
    vid = crypto.randomUUID();
  }
  // Обновляем флаги и у прежнего UUID: старый HttpOnly cookie иначе не прочитает JS.
  if (
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(vid)
  ) {
    response.cookies.set('vid', vid, {
      path: '/',
      maxAge: 60 * 60 * 24 * 365,
      httpOnly: false,
      sameSite: 'lax' as const,
      secure: true,
    });
  }

  const savedMode = isIsolatedSite()
    ? null
    : await readServerRecommendationMode();
  let mode = savedMode;
  if (mode === null) {
    mode = 'off';
    if (isRecommendationFeatureEnabled()) {
      mode =
        process.env.SITE_RECOMMENDATIONS_EXPERIMENT ===
        RECOMMENDATION_EXPERIMENT
          ? 'experiment'
          : 'always';
    }
  }
  const experimentTag =
    mode === 'experiment' ? recommendationExperimentTag(vid) : null;
  const previousMode = request.cookies.get(RECOMMENDATION_MODE_COOKIE)?.value;
  const previousTag = request.cookies.get(
    RECOMMENDATION_EXPERIMENT_COOKIE
  )?.value;
  if (previousMode !== mode) {
    response.cookies.set(RECOMMENDATION_MODE_COOKIE, mode, {
      path: '/',
      sameSite: 'lax',
      secure: true,
      httpOnly: false,
    });
  }
  if (experimentTag && previousTag !== experimentTag) {
    response.cookies.set(RECOMMENDATION_EXPERIMENT_COOKIE, experimentTag, {
      path: '/',
      sameSite: 'lax',
      secure: true,
      httpOnly: false,
    });
  } else if (!experimentTag && previousTag) {
    response.cookies.delete(RECOMMENDATION_EXPERIMENT_COOKIE);
  }

  const landingPath = analyticsUrl(nextUrl.pathname + nextUrl.search);
  let sid = currentSid;
  let isNewSession = false;

  // visits хранит группу при создании sid. Для смены когорты нужна отдельная запись:
  // прошлые заказы сохраняют прежнюю связь point_id + order_id → vid + sid.
  const changedCohort =
    (previousTag || null) !== experimentTag ||
    (mode === 'experiment' && !previousMode);
  if (!sid || !hasActiveSession || changedCohort) {
    sid = crypto.randomUUID();
    isNewSession = true;
    response.cookies.set('sid_lp', landingPath, {
      ...sessionCookie,
      httpOnly: true,
    });
  }

  // обновляем "последнюю активность" и сам sid (скользящее окно)
  response.cookies.set('sid', sid, { ...sessionCookie, httpOnly: false });
  response.cookies.set('sid_ts', String(now), {
    ...sessionCookie,
    httpOnly: true,
  });

  // --- если новая сессия — отправляем визит на Laravel ---
  const token = process.env.TRACKING_API_TOKEN?.trim();
  const endpoint =
    process.env.TRACKING_API_ENDPOINT?.trim() ||
    (process.env.NODE_ENV === 'production'
      ? 'https://jacofood.ru/backend/api/first-visit'
      : '');
  if (isNewSession && token && endpoint && !isIsolatedSite()) {
    // собираем utm/кликиды
    const utm: Record<string, string> = {};
    const landingParams = new URL(landingPath, nextUrl.origin).searchParams;
    [
      'utm_source',
      'utm_medium',
      'utm_campaign',
      'utm_term',
      'utm_content',
      'gclid',
      'yclid',
    ].forEach((k) => {
      const v = landingParams.get(k);
      if (v) utm[k] = v;
    });

    const ref = analyticsUrl(request.headers.get('referer') ?? '');
    const src = classifySource({ url: nextUrl, ref, utm });
    // В JSON визита сохраняем серверное назначение группы вместе с метками посадки.
    if (experimentTag) utm[RECOMMENDATION_EXPERIMENT_COOKIE] = experimentTag;

    const payload = {
      vid,
      sid,
      started_at: new Date().toISOString(), // UTC
      landing_path: landingPath,
      referrer: ref || null,
      source: src.source,
      medium: src.medium,
      campaign: src.campaign,
      term: src.term,
      content: src.content,
      classifier: src.classifier, // как определили источник
      utm,
      host: request.headers.get('host') || nextUrl.host,
      ua: request.headers.get('user-agent') || '',
      ip:
        (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() ||
        null,
    };

    // Назначение группы уже записано в cookie. Отправка визита не задерживает HTML.
    const visit = fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(400),
      redirect: 'error',
    }).catch(() => undefined);
    event?.waitUntil(visit);
  }
  // ---------------------------------------------------------------------

  return response;
}
