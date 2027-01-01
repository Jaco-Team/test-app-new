export function paymentConfirmationUrl(value: unknown) {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      (url.port && url.port !== '443') ||
      !['yookassa.ru', 'yoomoney.ru'].some(
        (allowed) => host === allowed || host.endsWith('.' + allowed)
      )
    )
      return null;
    return url.href;
  } catch {
    return null;
  }
}
