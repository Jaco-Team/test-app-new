import useMediaQuery from '@mui/material/useMediaQuery';

import { BREAKPOINTS } from '@/storefront/shared/lib/breakpoints';

/**
 * Мобильная раскладка блоков главной (баннер, фильтр, карточки): только при ширине <= 667px.
 */
export function useHomeMobileLayout() {
  return useMediaQuery(`screen and (max-width: ${BREAKPOINTS.mobileMax}px)`);
}
