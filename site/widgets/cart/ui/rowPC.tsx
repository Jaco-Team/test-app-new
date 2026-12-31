import type {
  Category,
  Product,
  Id,
} from '@/site/entities/session/model/contracts';
import { memo } from 'react';
import { CdnImage } from '@/site/shared/ui/CdnPicture';

import { BasketRow } from '@stories/widgets/cart/ui/basket/BasketContents';

import {
  useCartStore,
  useCitiesStore,
  useHomeStore,
} from '@/site/entities/session';

import { reachGoalSplit } from '@/site/shared/analytics/metrika';
import { getExtraCount } from '@/site/shared/lib/cartExtras';
import { getItemImageUrl } from '@/site/shared/media/itemImage';

function findById(array: Category[], targetId: Id): string {
  for (const item of array) {
    // Сначала проверяем сам объект
    if (Number(item.id) === Number(targetId)) {
      return item.name ?? '';
    }

    // Если у объекта есть поле category — спускаемся рекурсивно
    if (Array.isArray(item.cats)) {
      const found = findById(item.cats, targetId);
      if (found) {
        return found;
      }
    }
  }
  return '';
}

interface RowProps {
  item: Product;
  count: number | string;
  last: boolean;
  mobile?: boolean;
}

export default memo(function RowPC({
  item,
  count,
  last,
  mobile = false,
}: RowProps) {
  const quantity = Number(count) || 0;
  const id = item.item_id ?? item.id;
  const [minus, plus, promoApplied, limit] = useCartStore((state) => [
    state.minus,
    state.plus,
    state.checkPromo?.st,
    id == null ? 0 : state.check_max_count(id),
  ]);
  const city = useCitiesStore((state) => state.thisCityRu);
  const categories = useHomeStore((state) => state.category);

  function changeQuantity(value: number) {
    if (id == null) return;
    const add = value > quantity;
    const previous = getExtraCount(useCartStore.getState().items, Number(id));
    if (add) plus(id);
    else if (!value && quantity > 1) minus(id, 'zero');
    else minus(id);
    const current = getExtraCount(useCartStore.getState().items, Number(id));
    if (current === previous) return;

    const category =
      item.cat_id == null ? '' : findById(categories ?? [], item.cat_id);
    const params = { city, tovar: item.name, category };
    reachGoalSplit(
      add ? 'add_to_cart' : 'remove_from_cart',
      {
        ...params,
        platform: mobile ? 'mobile' : 'pc',
        view: mobile ? 'Корзина' : 'Боковое окно',
      },
      params
    );
    window.ymDataLayer?.push({
      ecommerce: {
        currencyCode: 'RUB',
        [add ? 'add' : 'remove']: {
          products: [
            {
              id,
              name: item.name,
              category,
              position: 1,
              quantity: Math.abs(current - previous),
              ...(add ? { price: item.one_price } : {}),
            },
          ],
        },
      },
    });
  }

  return (
    <BasketRow
      mobile={mobile}
      last={Boolean(last)}
      name={item.name ?? ''}
      quantity={quantity}
      limit={limit}
      locked={Boolean(item.disabled)}
      subtotal={Number(item.one_price) * Math.max(quantity, 1)}
      promoPrice={
        promoApplied &&
        (item.new_one_price != null || item.disabled) &&
        item.all_price != null
          ? Number(item.all_price)
          : undefined
      }
      image={
        <CdnImage
          alt={item.name ?? ''}
          src={getItemImageUrl(item.img_app, '584x584', 'jpg')}
          loading="lazy"
        />
      }
      onChange={changeQuantity}
    />
  );
});
