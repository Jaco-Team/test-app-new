import type { StateCreator } from 'zustand';
import type { Banner, Product, PromotionDetails, Stores } from './contracts';
import { readInteger } from './numbers';

export interface PromotionsState {
  actii: Banner[];
  getAktia(bannerList: Banner[]): void;
}

// В каталоге и на страницах акций используются одни и те же баннеры.
// Не меняем входные данные, в том числе вложенные массивы в кэше.
export function promotionResolver(products: Product[]) {
  const byId = new Map<number, Product>();
  for (const product of products ?? []) {
    const id = readInteger(product.id);
    if (Number.isFinite(id) && !byId.has(id)) byId.set(id, product);
  }

  return (source: Banner, fillMissingPrice = false): PromotionDetails => {
    const banner = { ...source };
    const info = banner.info;
    if (!info || !Object.keys(info).length) {
      const openBannerItems = Array.isArray(banner.item)
        ? banner.item.map((item) => byId.get(readInteger(item.item_id)) ?? item)
        : [];
      return {
        banner: { ...banner, item: openBannerItems },
        typePromo: 0,
        openBannerItems,
      };
    }

    const typePromo = info.promo_action ?? 0;
    const action = readInteger(typePromo);
    if (action !== 2 && action !== 3)
      return { banner, typePromo, openBannerItems: [] };
    const field = action === 2 ? 'items_add' : 'items_on_price';
    const items = info[field];
    const openBannerItems = Array.isArray(items)
      ? items.map((item) => {
          const product = byId.get(
            readInteger(action === 2 ? item.item_id : item.id)
          );
          return {
            ...item,
            img_app: product?.img_app ?? item.img_app,
            // У подарка нулевая цена тоже задана условиями акции.
            ...(fillMissingPrice && item.price == null && product
              ? { price: product.price }
              : {}),
          };
        })
      : [];
    banner.info = { ...info, [field]: openBannerItems };
    return { banner, typePromo, openBannerItems };
  };
}

export function createPromotionsModel(
  stores: Stores
): StateCreator<PromotionsState> {
  return (set) => ({
    actii: [],
    getAktia: (bannerList) => {
      const resolve = promotionResolver(stores.cart.getState().allItems);
      const actii = bannerList.map((source) => {
        const { banner, typePromo, openBannerItems } = resolve(source);
        return { ...banner, typePromo, actiItems: openBannerItems };
      });
      set({ actii });
    },
  });
}
