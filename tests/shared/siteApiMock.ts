import { vi } from 'vitest';
import type { ApiModuleFor, ApiRequest } from '@/site/shared/api/requests';

// Негативные сценарии проверяют и некорректные ответы, поэтому результат запроса — unknown.
type SiteRequest = <R extends ApiRequest>(
  module: ApiModuleFor<NoInfer<R>>,
  data: R
) => Promise<unknown>;

export function siteApiMock(request: SiteRequest) {
  return vi.mocked(request);
}
