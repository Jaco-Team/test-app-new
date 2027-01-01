const LOCAL_API_BASE_URL = 'http://localhost:8080/';

function normalizeApiBaseUrl(value?: string) {
  const baseUrl = String(value || '').trim();

  return baseUrl ? `${baseUrl.replace(/\/+$/, '')}/` : LOCAL_API_BASE_URL;
}

export const DEFAULT_API_BASE_URL = normalizeApiBaseUrl(
  typeof window === 'undefined'
    ? process.env.SITE_API_INTERNAL_BASE_URL ||
        process.env.NEXT_PUBLIC_SITE_API_BASE_URL
    : process.env.NEXT_PUBLIC_SITE_API_BASE_URL
);
