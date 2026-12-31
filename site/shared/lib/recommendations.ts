import { BREAKPOINTS } from './breakpoints';
import { readCookie } from '@/site/shared/analytics/umami';

export const RECOMMENDATION_EXPERIMENT = 'recommendations_v1';
export const CART_RECOMMENDATION_EXPERIMENT = 'cart_set_addon_v1';
export const RECOMMENDATION_MODE_COOKIE = 'jaco_rec_mode';
export const RECOMMENDATION_EXPERIMENT_COOKIE = 'jaco_rec_experiment';

export function recommendationExperimentTag(vid: string) {
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      vid
    )
  ) {
    return null;
  }
  const bucket = Number.parseInt(vid.slice(0, 8), 16) % 100;
  return RECOMMENDATION_EXPERIMENT + (bucket < 50 ? '.control' : '.treatment');
}

export function validRecommendationExperiment(value: unknown) {
  if (
    !value ||
    typeof value !== 'object' ||
    !('experiment' in value) ||
    !('variant' in value)
  )
    return null;
  const variant = value?.variant;
  return value?.experiment === RECOMMENDATION_EXPERIMENT &&
    (variant === 'control' || variant === 'treatment')
    ? { experiment: RECOMMENDATION_EXPERIMENT, variant }
    : null;
}

export function getRecommendationExperiment() {
  const mode = readCookie(RECOMMENDATION_MODE_COOKIE);
  if (mode ? mode !== 'experiment' : !isRecommendationFeatureEnabled())
    return null;
  const tag = readCookie(RECOMMENDATION_EXPERIMENT_COOKIE);
  if (tag === RECOMMENDATION_EXPERIMENT + '.control') {
    return { experiment: RECOMMENDATION_EXPERIMENT, variant: 'control' };
  }
  if (tag === RECOMMENDATION_EXPERIMENT + '.treatment') {
    return { experiment: RECOMMENDATION_EXPERIMENT, variant: 'treatment' };
  }
  return null;
}

export function selectRecommendationPointId(state: {
  typeOrder?: string;
  orderPic?: { id?: number | string } | 0 | null;
  orderAddr?: { point_id?: number | string } | null;
}) {
  const point = Number(
    state.typeOrder === 'pic'
      ? state.orderPic && state.orderPic.id
      : state.orderAddr?.point_id
  );
  return Number.isSafeInteger(point) && point > 0 ? point : 0;
}

export function getRecommendationLimit() {
  const isPhone =
    typeof window !== 'undefined' &&
    window.matchMedia(`(max-width: ${BREAKPOINTS.mobileMax}px)`).matches;
  return isPhone ? 6 : 8;
}

const ENABLED_RECOMMENDATION_ENV_VALUES = new Set([
  '1',
  'true',
  'yes',
  'on',
  'enabled',
]);

export function isRecommendationFeatureEnabled() {
  return ENABLED_RECOMMENDATION_ENV_VALUES.has(
    String(process.env.NEXT_PUBLIC_RECOMMENDATIONS_ENABLED || '')
      .trim()
      .toLowerCase()
  );
}

export function getCartRecommendationMode() {
  const mode = readCookie(RECOMMENDATION_MODE_COOKIE);
  if (mode === 'experiment' || mode === 'always') return mode;
  if (mode || !isRecommendationFeatureEnabled()) return 'off';
  return getRecommendationExperiment() ? 'experiment' : 'always';
}

export function isRecommendationsEnabled(surface?: string) {
  if (surface === 'cart_upsell') return getCartRecommendationMode() !== 'off';
  const mode = readCookie(RECOMMENDATION_MODE_COOKIE);
  if (mode === 'always') return true;
  if (mode === 'experiment')
    return getRecommendationExperiment()?.variant === 'treatment';
  if (mode) return false;
  return (
    isRecommendationFeatureEnabled() &&
    getRecommendationExperiment()?.variant !== 'control'
  );
}
