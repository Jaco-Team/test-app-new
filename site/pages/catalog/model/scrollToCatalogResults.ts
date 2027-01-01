import { getDeviceMode } from '@/site/shared/lib/breakpoints';

export function catalogTopOffset() {
  const height = (selector: string) =>
    document.querySelector(selector)?.getBoundingClientRect().height ?? 0;
  return getDeviceMode(window.innerWidth) === 'mobile'
    ? height('.headerMobile') + height('.menuCatMobile')
    : height('.headerNew');
}

// После применения фильтра высота меню и положение сетки могут измениться.
// Учитываем реальную высоту баннера и объявлений через координаты результата.
export function scrollToCatalogResults() {
  requestAnimationFrame(() => {
    const target =
      document.querySelector('.filterPC') ??
      document.querySelector(
        '.ContainerCardItemMobile, .ContainerCardItemPC'
      ) ??
      document.querySelector('.store-home__menu');
    if (!target) return;
    const top =
      window.scrollY + target.getBoundingClientRect().top - catalogTopOffset();
    window.scrollTo({
      top: Math.max(0, top),
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    });
  });
}
