import type ymaps from 'yandex-maps';

declare global {
  interface Window {
    ymaps?: typeof ymaps;
    __JACO_YMAPS_FAILED?: boolean;
  }
}
