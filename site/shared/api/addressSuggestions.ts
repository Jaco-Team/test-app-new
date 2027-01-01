import type { ApiStatus } from './responses';
import axios from 'axios';
import { getApiTimeoutMs, type RequestError } from './requestPolicy';
import { captureApiError } from './requestDiagnostics';

type AddressSuggestions = ApiStatus & {
  results?: {
    title?: { text?: string };
    subtitle?: { text?: string };
    address?: { component?: { kind: string[]; name: string }[] };
  }[];
};

export async function apiAddress(
  city: string,
  value: string
): Promise<AddressSuggestions | undefined> {
  if (city.length > 0 && value.length > 0) {
    const urlApi = `https://suggest-maps.yandex.ru/v1/suggest?text=${city},${value}&types=geo,locality,province,area,district,street,house&print_address=1&results=7&apikey=${process.env.NEXT_PUBLIC_YANDEX_TOKEN_SUGGEST}`;

    return axios
      .post<AddressSuggestions | string>(urlApi, undefined, {
        timeout: getApiTimeoutMs(),
      })
      .then((response) => {
        if (typeof response.data == 'string') {
          return {
            st: false,
            text: response.data,
          };
        }

        return response.data;
      })
      .catch((error: RequestError): undefined => {
        captureApiError({
          module: 'yandex-suggest',
          requestUrl: urlApi,
          requestMeta: {
            cityProvided: Boolean(city),
            queryLength: value?.length ?? 0,
          },
          error,
          source: 'apiAddress',
        });
        return undefined;
      });
  }
}
