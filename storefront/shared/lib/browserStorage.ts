type StorageKind = 'localStorage' | 'sessionStorage';

function getBrowserStorage(type: StorageKind) {
  if (typeof window === 'undefined') return null;

  try {
    return window?.[type] ?? null;
  } catch {
    return null;
  }
}

function getStorageItem(type: StorageKind, key: string) {
  const storage = getBrowserStorage(type);
  if (!storage) return null;

  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function setStorageItem(
  type: StorageKind,
  key: string,
  value: string | number
) {
  const storage = getBrowserStorage(type);
  if (!storage) return false;

  try {
    storage.setItem(key, String(value));
    return true;
  } catch {
    return false;
  }
}

function removeStorageItem(type: StorageKind, key: string) {
  const storage = getBrowserStorage(type);
  if (!storage) return false;

  try {
    storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

function getStorageJson<T>(
  type: StorageKind,
  key: string,
  fallback: T | null
): T | null {
  const raw = getStorageItem(type, key);
  if (!raw) return fallback;

  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function getLocalStorageItem(key: string) {
  return getStorageItem('localStorage', key);
}

export function setLocalStorageItem(key: string, value: string | number) {
  return setStorageItem('localStorage', key, value);
}

export function removeLocalStorageItem(key: string) {
  return removeStorageItem('localStorage', key);
}

export function getLocalStorageJson(
  key: 'setCity'
): { id?: number | string; name?: string; link?: string } | null;
export function getLocalStorageJson<T = Record<string, unknown>>(
  key: string,
  fallback?: T | null
): T | null;
export function getLocalStorageJson<T>(
  key: string,
  fallback: T | null = null
): T | null {
  return getStorageJson('localStorage', key, fallback);
}

export function getSessionStorageItem(key: string) {
  return getStorageItem('sessionStorage', key);
}

export function setSessionStorageItem(key: string, value: string | number) {
  return setStorageItem('sessionStorage', key, value);
}

export function removeSessionStorageItem(key: string) {
  return removeStorageItem('sessionStorage', key);
}

export function getSessionStorageJson<T = Record<string, unknown>>(
  key: string,
  fallback: T | null = null
): T | null {
  return getStorageJson('sessionStorage', key, fallback);
}
