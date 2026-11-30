import {
  CATEGORIES, CONSENT_COOKIE, CONSENT_SECONDS, parseCookieConsent, serializeCookieConsent,
} from './cookieConsentRecord';

const listeners = new Set();
const queue = [];
let current;
let observing = false;
let draining = false;
let channel;
let timer;

function readRecord() {
  if (typeof document === 'undefined') return null;
  try {
    const prefix = CONSENT_COOKIE + '=';
    const cookie = document.cookie.split(/;\s*/).find(value => value.startsWith(prefix));
    return cookie?.slice(prefix.length) || null;
  } catch {
    return null;
  }
}

export function getCookieConsent() {
  return parseCookieConsent(readRecord());
}

function requiredCategories(category) {
  return Array.isArray(category) ? category : [category];
}

export function isConsentAllowed(category) {
  const choice = getCookieConsent();
  return !!choice && requiredCategories(category).every(name => choice[name] === true);
}

function scheduleCheck(delay) {
  clearTimeout(timer);
  timer = setTimeout(flushConsentEvents, Math.max(1, Math.min(delay, 2147483647)));
}

function observe() {
  if (observing || typeof window === 'undefined') return;
  observing = true;
  window.addEventListener('focus', flushConsentEvents);
  window.addEventListener('pageshow', flushConsentEvents);
  window.addEventListener('storage', event => {
    if (event.key === CONSENT_COOKIE) flushConsentEvents();
  });
  document.addEventListener('visibilitychange', flushConsentEvents);
  if (typeof window.BroadcastChannel === 'function') {
    try {
      channel = new window.BroadcastChannel(CONSENT_COOKIE);
      channel.onmessage = flushConsentEvents;
    } catch {
      // В изолированном контексте остаётся проверка при возврате во вкладку.
    }
  }
}

function syncChoice() {
  const choice = getCookieConsent();
  if (current === undefined || current?.chosenAt !== choice?.chosenAt ||
      CATEGORIES.some(name => current?.[name] !== choice?.[name] || current?.deniedAt[name] !== choice?.deniedAt[name])) {
    const previous = current;
    current = choice;
    if (previous && !choice) queue.length = 0;
    if (!choice?.analytics || !choice?.advertising) clearDisallowedData(choice, previous !== undefined);
    for (const listener of listeners) listener(choice);
  }
  return choice;
}

export function subscribeCookieConsent(listener) {
  observe();
  syncChoice();
  listeners.add(listener);
  if (current) flushConsentEvents();
  return () => listeners.delete(listener);
}

// Каждый получатель читает только уже очищенный снимок события. false означает,
// что SDK ещё загружается и следующая запись этого получателя должна подождать.
export function queueConsentEvent(category, deliver, destination) {
  if (typeof window === 'undefined') return;
  const required = requiredCategories(category);
  if (!required.length || !required.every(name => CATEGORIES.includes(name))) return;
  observe();
  const choice = syncChoice();
  if (choice && !required.every(name => choice[name])) return;
  queue.push({
    required, deliver, destination: destination || required.join('+'),
    time: Math.max(Date.now(), (choice?.chosenAt || 0) + 1),
    expiresAt: choice?.expiresAt || Infinity,
  });
  flushConsentEvents();
}

export function flushConsentEvents() {
  if (typeof window === 'undefined' || draining) return;
  draining = true;
  clearTimeout(timer);
  try {
    const choice = syncChoice();
    if (!choice) return;
    const waiting = new Set();
    for (let index = 0; index < queue.length;) {
      const entry = queue[index];
      const live = getCookieConsent();
      if (!live || entry.expiresAt <= Date.now() ||
          entry.required.some(name => !live[name] || live.deniedAt[name] >= entry.time)) {
        queue.splice(index, 1);
        continue;
      }
      // В ожидании SDK действует срок решения, разрешившего выпуск очереди.
      entry.expiresAt = Math.min(entry.expiresAt, live.expiresAt);
      if (!waiting.has(entry.destination)) {
        let delivered;
        try {
          delivered = entry.deliver() !== false;
        } catch {
          // Не повторяем вызов с неизвестным результатом.
          delivered = true;
        }
        if (delivered) {
          queue.splice(index, 1);
          continue;
        }
        waiting.add(entry.destination);
      }
      index++;
    }
    scheduleCheck(waiting.size ? Math.min(500, choice.expiresAt - Date.now()) : choice.expiresAt - Date.now());
  } finally {
    draining = false;
  }
}

function clearDisallowedData(choice, notifyServer) {
  // У старых посетителей могли сохраниться данные от прежних счётчиков.
  try {
    const storage = window.localStorage;
    for (let i = storage.length - 1; i >= 0; i--) {
      const key = storage.key(i);
      if ((!choice?.analytics && /^(?:token_tmp$|ym_purchase_|umami_purchase_|_ym)/.test(key)) ||
          (!choice?.advertising && /^(?:tmr_|_tmr|telegram_purchase_)/.test(key))) storage.removeItem(key);
    }
  } catch {
    // Браузер может запретить доступ к localStorage.
  }
  if (!choice?.analytics) {
    try {
      window.sessionStorage.removeItem('jaco_auth_flow_id');
    } catch {
      // В приватном контексте sessionStorage может быть недоступно.
    }
  }
  let names;
  try {
    names = document.cookie.split(/;\s*/).map(pair => pair.split('=')[0]);
  } catch {
    return;
  }
  for (const name of names) {
    const analytics = /^(vid|sid|_ym_\w+|_ga(?:_\w+)?|_gid)$/.test(name);
    const advertising = /^(isSpecialUser|_tmr(?:_\w+)?|tmr_\w+|_fbp|_gcl_\w+)$/.test(name);
    if (!(analytics && !choice?.analytics) && !(advertising && !choice?.advertising)) continue;
    document.cookie = name + '=; Max-Age=0; Path=/; SameSite=Lax';
    const domainParts = window.location.hostname.split('.');
    while (domainParts.length >= 2) {
      document.cookie = name + '=; Max-Age=0; Path=/; Domain=' + domainParts.join('.');
      domainParts.shift();
    }
  }
  if (notifyServer && typeof window.fetch === 'function') {
    // Служебные HttpOnly cookies удаляет тот же origin с учётом актуального выбора.
    window.fetch('/api/cookie-consent/cleanup', {
      method: 'POST', credentials: 'same-origin', keepalive: true,
    }).catch(() => {});
  }
}

export function saveCookieConsent(choice) {
  if (typeof document === 'undefined' ||
      !CATEGORIES.every(name => typeof choice?.[name] === 'boolean')) return false;
  observe();
  const serialized = serializeCookieConsent(choice, syncChoice());
  try {
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = CONSENT_COOKIE + '=' + serialized + '; Path=/; SameSite=Lax; Max-Age=' + CONSENT_SECONDS + secure;
    if (!parseCookieConsent(serialized) || readRecord() !== serialized) return false;
  } catch {
    return false;
  }
  if (channel) {
    channel.postMessage('change');
  } else {
    // Резерв для браузеров без BroadcastChannel. Уведомление не содержит событий.
    try {
      window.localStorage.setItem(CONSENT_COOKIE, 'change');
      window.localStorage.removeItem(CONSENT_COOKIE);
    } catch {
      // Выбор будет прочитан при следующем действии или возврате во вкладку.
    }
  }
  flushConsentEvents();
  return true;
}
