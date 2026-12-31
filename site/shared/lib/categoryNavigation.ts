export function categoryHref(city: string, link: string) {
  const citySlug = String(city ?? '').trim();
  const categorySlug = String(link ?? '').trim();

  if (!citySlug || !categorySlug) return '';

  return `/${encodeURIComponent(citySlug)}/menu/${encodeURIComponent(categorySlug)}`;
}

export function isCityHomePath(asPath: string, city: string) {
  try {
    const pathname = decodeURIComponent(
      String(asPath ?? '').split(/[?#]/, 1)[0]
    )
      .replace(/\/+$/, '')
      .toLowerCase();
    const home = `/${String(city ?? '')
      .trim()
      .toLowerCase()}`;
    return pathname === home || pathname === `${home}/winter-preview`;
  } catch {
    return false;
  }
}

export function isPlainCategoryClick(
  event: Pick<
    MouseEvent,
    | 'button'
    | 'defaultPrevented'
    | 'metaKey'
    | 'ctrlKey'
    | 'shiftKey'
    | 'altKey'
  >
) {
  return (
    !event.defaultPrevented &&
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}
