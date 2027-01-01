import type { RecommendationPorts } from './ports';
import { getVisitIds } from '@/site/shared/analytics/umami';
import {
  CART_RECOMMENDATION_EXPERIMENT,
  getCartRecommendationMode,
  getRecommendationLimit,
  selectRecommendationPointId,
} from '@/site/shared/lib/recommendations';
import { notifyRecommendationAdded } from '@/site/shared/lib/recommendationFeedback';
import { getExtraCount, getExtraItemId } from '@/site/shared/lib/cartExtras';
import {
  createRecommendations,
  isRecommendationProduct,
} from './recommendations';
import type { CartContext, CartState } from './cart';

export function createCartRecommendations({
  get,
  stores,
}: CartContext<RecommendationPorts>) {
  const {
    getCartJsonForRecommendations,
    getEmptyRecommendationsResponse,
    normalizeRecommendationsResponse,
    fetchRecommendations,
    sendRecommendationAction,
    isCurrentCity,
  } = createRecommendations(stores);
  return {
    getCartRecommendations: async (city, limit = getRecommendationLimit()) => {
      const cart = getCartJsonForRecommendations();
      const mode = getCartRecommendationMode();
      if (mode === 'off' || !cart.length || !isCurrentCity(city))
        return getEmptyRecommendationsResponse();

      const pointId = selectRecommendationPointId(get());
      const currentCity = stores.cities.getState().thisCity;
      const visit = mode === 'experiment' ? getVisitIds() : null;
      // Исключаем только блюда и допы, которые уже были в корзине при открытии ленты.
      const extraIds = get()
        .dopListCart.map(getExtraItemId)
        .filter((id) => Number.isSafeInteger(id) && id > 0);
      const excludedIds = new Set([
        ...cart.map((item) => item.item_id),
        ...extraIds,
      ]);
      const response = await fetchRecommendations({
        city: city ?? currentCity ?? '',
        surface: 'cart_upsell',
        limit,
        cart,
        cartExperimentRequest: visit
          ? {
              cart_experiment: CART_RECOMMENDATION_EXPERIMENT,
              ...visit,
              excluded_item_ids: JSON.stringify([...excludedIds]),
            }
          : undefined,
      });
      if (
        pointId !== selectRecommendationPointId(get()) ||
        currentCity !== stores.cities.getState().thisCity ||
        mode !== getCartRecommendationMode() ||
        (visit && visit.vid !== getVisitIds().vid)
      ) {
        return getEmptyRecommendationsResponse();
      }
      const assignment = response?.cart_experiment;
      const { recommendations, rec_uuid } = normalizeRecommendationsResponse(
        response,
        'cart_upsell',
        Boolean(visit && assignment)
      );
      const slot =
        assignment &&
        recommendations.find(
          (item) => item.issued_position === assignment.position
        );
      const slotItemId = slot ? getExtraItemId(slot) : 0;
      const eligible =
        visit?.vid &&
        rec_uuid &&
        assignment?.experiment === CART_RECOMMENDATION_EXPERIMENT &&
        ['control', 'treatment'].includes(assignment.variant) &&
        Number.isInteger(assignment.position) &&
        slotItemId > 0;
      return {
        recommendations: recommendations.filter(
          (item) => !excludedIds.has(getExtraItemId(item))
        ),
        rec_uuid,
        ...(eligible && {
          cart_experiment: {
            experiment: CART_RECOMMENDATION_EXPERIMENT,
            variant: assignment.variant,
            position: assignment.position,
            item_id: slotItemId,
          },
        }),
      };
    },

    addRecommendationToCart: (recommendation = {}, context = {}) => {
      if (!isCurrentCity(context.city)) return;
      const itemId = getExtraItemId(recommendation);
      const product = get().allItems.find(
        (item) => Number(item?.id) === itemId
      );
      if (!product || !isRecommendationProduct(product)) return;
      const countBefore = getExtraCount(get().items, itemId);
      get().plus(itemId);
      if (getExtraCount(get().items, itemId) > countBefore) {
        notifyRecommendationAdded();
        sendRecommendationAction({
          city: context?.city,
          itemId,
          recUuid: context?.recUuid,
          action: 'added',
          surface: context?.surface || 'item_page',
          position: context?.position,
          cartExperiment: context?.cartExperiment,
        });
      }
    },

    trackRecommendationAction: (context = {}) => {
      return sendRecommendationAction(context);
    },
  } satisfies Partial<CartState>;
}
