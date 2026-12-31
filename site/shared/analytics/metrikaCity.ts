// Провайдер читает актуальный город перед отправкой, даже при поздней загрузке Метрики.
export let getCurrentCity: () => string | null = () => null;
export function setMetrikaCityProvider(provider: typeof getCurrentCity) {
  getCurrentCity = provider;
}
