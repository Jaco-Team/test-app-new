import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import type { GetServerSidePropsContext } from 'next';
import { vi } from 'vitest';
import type { ActionRequest } from '@/site/shared/api/requests';

type PageRequest = ActionRequest<
  | 'get_items_cat'
  | 'get_page_info'
  | 'get_addr_zone_web'
  | 'get_sitemap'
  | 'get_banners'
  | 'get_banner_one'
>;
export type PageApi = (
  module: string,
  data: PageRequest
) => Promise<Record<string, unknown>>;

// Используем настоящие заголовки Node.js без открытия сетевого соединения.
export function ssrContext({
  params,
  query = params ?? {},
  resolvedUrl = '/',
}: Pick<GetServerSidePropsContext, 'params'> &
  Partial<Pick<GetServerSidePropsContext, 'query' | 'resolvedUrl'>> = {}) {
  const req = Object.assign(new IncomingMessage(new Socket()), { cookies: {} });
  const res = new ServerResponse(req);
  vi.spyOn(res, 'setHeader');
  return {
    params,
    query,
    req,
    res,
    resolvedUrl,
  } satisfies GetServerSidePropsContext;
}
