import type { RecommendationPorts } from './ports';
import { api } from '@/site/shared/api/client';
import { trackUmami } from '@/site/shared/analytics/umami';
import {
  getRecommendationExperiment,
  isRecommendationsEnabled,
  selectRecommendationPointId,
} from '@/site/shared/lib/recommendations';
import { isCartProductAvailable } from '@/site/shared/lib/cartLimits';
import { getExtraItemId } from '@/site/shared/lib/cartExtras';
import type {
  Category,
  Id,
  Product,
  RecommendationAction,
  RecommendationResult,
} from './contracts';

type RecommendationEnvelope = Partial<RecommendationResult> &
  Pick<Product, 'uuid' | 'rec_id' | 'items'>;
interface RecommendationRequest {
  city: Id;
  itemId?: Id;
  surface: string;
  limit: number;
  cart?: { item_id: number; count: number }[];
  cartExperimentRequest?: Record<string, unknown>;
}

// Строка без категории не попадает в отображаемую корзину и её итог.
export function isRecommendationProduct(product: Product) {
  const category = Number(product?.cat_id);
  return (
    Number.isSafeInteger(category) &&
    category > 0 &&
    isCartProductAvailable(product)
  );
}

export function createRecommendations(stores: RecommendationPorts) {
  function getCartItemIdsForRecommendations() {
    const items = stores.cart.getState().items;
    const cartItems = Array.isArray(items) ? items : [];

    return [
      ...new Set(
        cartItems
          .filter((item) => Number(item?.count ?? 0) > 0)
          .map((item) => item?.item_id ?? item?.id)
          .filter((id) => id !== undefined && id !== null && String(id) !== '')
          .map((id) => String(id))
      ),
    ];
  }

  function getCartJsonForRecommendations() {
    const items = stores.cart.getState().items;
    const cartItems = Array.isArray(items) ? items : [];

    return cartItems
      .filter((item) => Number(item?.count ?? 0) > 0)
      .map((item) => ({
        item_id: Number(item?.item_id ?? item?.id),
        count: Number(item?.count ?? 0),
      }))
      .filter((item) => Number.isFinite(item.item_id) && item.item_id > 0);
  }

  function getEmptyRecommendationsResponse(): RecommendationResult {
    return {
      recommendations: [],
      rec_uuid: '',
    };
  }

  function getRecommendationResponseUuid(
    response: RecommendationEnvelope = {}
  ) {
    return String(
      response?.uuid || response?.rec_id || response?.rec_uuid || ''
    );
  }

  function getRecommendationCityId(city: Id = '') {
    const cityNumber = Number(city);

    if (Number.isFinite(cityNumber) && cityNumber > 0) {
      return cityNumber;
    }

    const cityList = stores.cities.getState().thisCityList;
    const currentCity = Array.isArray(cityList)
      ? cityList.find(
          (item) =>
            String(item?.link) === String(city) ||
            String(item?.id) === String(city) ||
            String(item?.name) === String(city)
        )
      : null;
    const currentCityId = Number(currentCity?.id);

    return Number.isFinite(currentCityId) && currentCityId > 0
      ? currentCityId
      : 0;
  }

  function isCurrentCity(city?: Id | null) {
    const current = stores.cities.getState().thisCity;
    if (!current) return false;
    if (city == null || city === current) return true;
    const id = getRecommendationCityId(current);
    return id > 0 && getRecommendationCityId(city) === id;
  }

  function getFilledRecommendationValue<T>(...values: T[]) {
    return values.find(
      (value) =>
        value !== undefined && value !== null && String(value).trim().length > 0
    );
  }

  // Один проход по каталогу на выдачу. При равном наполнении сохраняем
  // приоритет первого попадания в общем каталоге, категориях и корзине.
  function normalizeItems(
    source: Product[],
    preservePositions = false
  ): Product[] {
    if (!source.length) return [];
    const ids = new Set(source.map(getExtraItemId));
    const cityProducts = new Map<number, Product>();
    const best = new Map<number, { product: Product; score: number }>();
    const scan = (items: Product[], category?: Category) => {
      if (!Array.isArray(items)) return;
      const seen = new Set<number>();
      for (const item of items) {
        const id = Number(item?.id ?? item?.item_id);
        if (!ids.has(id) || seen.has(id)) continue;
        seen.add(id);
        if (items === allItems && isRecommendationProduct(item))
          cityProducts.set(id, item);
        const product = category
          ? {
              ...item,
              cat_id: item.cat_id ?? category.id,
              cat_name: item.cat_name ?? category.name,
            }
          : item;
        const score = [
          product.count_part_new,
          product.count_part,
          product.weight,
          product.size_pizza,
          product.cat_id,
        ].filter((value) => value != null && String(value).trim()).length;
        if ((best.get(id)?.score ?? -1) < score)
          best.set(id, { product, score });
      }
    };
    const { allItems, items } = stores.cart.getState();
    const { CatsItems } = stores.catalog.getState();
    scan(allItems);
    if (Array.isArray(CatsItems)) {
      for (const category of CatsItems) scan(category?.items ?? [], category);
    }
    scan(items);
    // В выдаче могут быть дубли и товары другого города. Источник цены — тот же
    // каталог, из которого plus берёт товар, даже если описание полнее в категории.
    const result: Product[] = [];
    source.forEach((item, index) => {
      const id = getExtraItemId(item);
      const product = cityProducts.get(id);
      if (!product) return;
      cityProducts.delete(id);
      const normalized = normalizeRecommendationItem(
        item,
        best.get(id)?.product ?? product,
        product
      );
      if (preservePositions) normalized.issued_position = index + 1;
      result.push(normalized);
    });
    return result;
  }

  function normalizeRecommendationItem(
    item: Product,
    catalogItem: Product,
    product: Product
  ): Product {
    return {
      ...catalogItem,
      ...item,
      id: product.id,
      item_id: product.id,
      name: getFilledRecommendationValue(
        item.name,
        catalogItem.name,
        product.name
      ),
      img_app: getFilledRecommendationValue(
        item.img_app,
        catalogItem.img_app,
        product.img_app
      ),
      price: product.price,
      one_price: product.price,
      count: item?.count ?? 0,
      cat_id: product.cat_id,
      cat_name: getFilledRecommendationValue(
        item?.cat_name,
        catalogItem?.cat_name
      ),
      count_part_new: getFilledRecommendationValue(
        item?.count_part_new,
        catalogItem?.count_part_new,
        item?.count_part,
        catalogItem?.count_part
      ),
      count_part: getFilledRecommendationValue(
        item?.count_part,
        catalogItem?.count_part
      ),
      weight: getFilledRecommendationValue(item?.weight, catalogItem?.weight),
      size_pizza: getFilledRecommendationValue(
        item?.size_pizza,
        catalogItem?.size_pizza
      ),
      reason: item?.reason,
      score: item?.score,
      components: item?.components,
    };
  }

  function normalizeProductRecommendations(product: Product = {}): Product {
    if (!product || typeof product !== 'object') {
      return product;
    }

    const normalizedProduct = product;

    if (!isRecommendationsEnabled(undefined)) {
      return {
        ...normalizedProduct,
        recommendations: [],
        rec_uuid: '',
      };
    }

    const hasRecommendations = Object.prototype.hasOwnProperty.call(
      normalizedProduct,
      'recommendations'
    );
    const apiRecommendations = Array.isArray(normalizedProduct?.recommendations)
      ? normalizedProduct.recommendations
      : [];
    const recommendationsSource = hasRecommendations ? apiRecommendations : [];
    const recommendations = normalizeItems(recommendationsSource);

    return {
      ...normalizedProduct,
      recommendations,
      rec_uuid: getRecommendationResponseUuid(normalizedProduct),
    };
  }

  function normalizeRecommendationsResponse(
    response: RecommendationEnvelope = {},
    surface?: string,
    preservePositions = false
  ): RecommendationResult {
    if (!isRecommendationsEnabled(surface)) {
      return getEmptyRecommendationsResponse();
    }

    const hasRecommendations = Object.prototype.hasOwnProperty.call(
      response || {},
      'recommendations'
    );
    const hasItems = Object.prototype.hasOwnProperty.call(
      response || {},
      'items'
    );
    const apiRecommendations = Array.isArray(response?.recommendations)
      ? response.recommendations
      : [];
    const apiItems = Array.isArray(response?.items) ? response.items : [];
    const recommendationsSource = hasRecommendations
      ? apiRecommendations
      : hasItems
        ? apiItems
        : [];
    const recommendations = normalizeItems(
      recommendationsSource,
      preservePositions
    );
    const recUuid = getRecommendationResponseUuid(response);

    return {
      recommendations,
      rec_uuid: recUuid,
    };
  }

  async function fetchRecommendations({
    city,
    itemId = 0,
    surface,
    limit,
    cart = getCartJsonForRecommendations(),
    cartExperimentRequest,
  }: RecommendationRequest): Promise<RecommendationEnvelope> {
    if (!isRecommendationsEnabled(surface)) {
      return getEmptyRecommendationsResponse();
    }

    const data = {
      type: 'save_user_actions_rec' as const,
      user_id: stores.header.getState().token,
      action: 'get',
      surface,
      platform: 'site',
      point_id: selectRecommendationPointId(stores.cart.getState()),
      city_id: getRecommendationCityId(city),
      item_id: Number(itemId) || 0,
      cart: JSON.stringify(cart),
      limit,
      ...cartExperimentRequest,
      __background: true,
      __disableRetry: true,
      __timeoutMs: 4500,
    };

    try {
      const response = await api('profile', data);

      return response;
    } catch {
      return getEmptyRecommendationsResponse();
    }
  }

  function sendRecommendationAction({
    city,
    itemId,
    recUuid,
    action,
    surface,
    position = 0,
    cartExperiment,
  }: RecommendationAction = {}) {
    if (
      !isRecommendationsEnabled(surface) ||
      !itemId ||
      !recUuid ||
      !action ||
      !surface
    ) {
      return Promise.resolve(null);
    }

    const data = {
      type: 'save_user_actions_rec' as const,
      uuid: recUuid,
      user_id: stores.header.getState().token,
      action,
      surface,
      platform: 'site',
      point_id: selectRecommendationPointId(stores.cart.getState()),
      city_id: getRecommendationCityId(city),
      item_id: itemId,
      position: Number(position) || 0,
      __background: true,
      __disableRetry: true,
    };

    if (action === 'opened' || action === 'added') {
      trackUmami(
        action === 'opened' ? 'recommendation_open' : 'recommendation_add',
        {
          ...(surface === 'cart_upsell'
            ? cartExperiment
            : getRecommendationExperiment()),
          surface,
          rec_uuid: recUuid,
          item_id: itemId,
          position: data.position > 0 ? data.position : undefined,
        }
      );
    }

    return api('profile', data).catch((): null => null);
  }

  return {
    getCartItemIdsForRecommendations,
    getCartJsonForRecommendations,
    getEmptyRecommendationsResponse,
    normalizeProductRecommendations,
    normalizeRecommendationsResponse,
    fetchRecommendations,
    sendRecommendationAction,
    isCurrentCity,
  };
}
