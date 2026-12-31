import assert from 'node:assert/strict';
import { test } from 'vitest';

import {
  getCartDisplayRows,
  getCartExtraGroups,
  getCityExtras,
  getExtraCount,
  getExtraItemId,
} from '../../site/shared/lib/cartExtras';

type Id = string | number;
type Product = Parameters<typeof getExtraCount>[0][number] & {
  name?: string;
  img_app?: string;
  one_price?: Id | null;
  all_price?: Id;
};
type Items =
  readonly Product[] | Record<string, never> | string | null | undefined;
type Needs = Parameters<typeof getCartDisplayRows>[0]['needDops'];

const product = (
  id: Id,
  cat_id: Id,
  price: Id | null = 100,
  fields: Product = {}
): Product => ({ id, cat_id, price, ...fields });
const cartItem = (item: Product, count = 1) => ({
  ...item,
  item_id: item.id,
  one_price: item.price,
  count,
});
const dish = product(101, 4, 750);
const pizza = product(102, 14, 600);
const drink = product(103, 5);
const sticks = product(17, 7, 0, { type: 3, show_site: 0 });
const fork = product('237', 7, 0, { type: 3 });
const soy = product('19', '7', '25', { name: 'Соевый соус', img_app: 'soy' });
const cheese = product(20, 7, 35);
const spicy = product(147, 7, 39);
const catalog = [dish, pizza, drink, spicy, sticks, fork, soy, cheese];
const dops = { rolls: [sticks, soy, fork], pizza: [cheese, { id: 19 }] };

function rows(
  allItems: Items | readonly (Product | null)[],
  items: Items = [],
  needDops: Needs = dops,
  itemsWithPromo: Items = []
) {
  const result = getCartDisplayRows<Product, Product>({
    cityExtras: getCityExtras(allItems),
    allItems,
    items,
    needDops,
    itemsWithPromo,
  });
  return { ...result, ...getCartExtraGroups(result.dopListCart) };
}
const ids = (items: readonly Product[]) => items.map(getExtraItemId);
const cost = (items: readonly Product[]) =>
  items.reduce(
    (total, item) => total + Number(item.one_price) * Number(item.count),
    0
  );

test('все городские соусы доступны с роллами, пиццей, смешанным заказом и напитком', () => {
  for (const dishes of [[dish], [pizza], [dish, pizza], [drink]]) {
    const groups = rows(
      catalog,
      dishes.map((item) => cartItem(item))
    );
    assert.deepEqual(ids(groups.sauces), [19, 20, 147]);
    assert.deepEqual(
      groups.sauces.map((item) => item.count),
      [0, 0, 0]
    );
  }
  assert.deepEqual(ids(rows(catalog).sauces), [19, 20]);
  assert.deepEqual(ids(rows(catalog, [cartItem(pizza)]).utensils), []);
  assert.deepEqual(ids(rows(catalog, [cartItem(dish)]).utensils), [17, 237]);
  assert.deepEqual(
    ids(rows(catalog, [cartItem(pizza), cartItem(fork)]).utensils),
    [237]
  );
});

test('без списков need_dop соусы берутся из каталога, приборы — только выбранные', () => {
  const groups = rows(catalog, [cartItem(fork)], null);
  assert.deepEqual(ids(groups.sauces), [147, 19, 20]);
  assert.deepEqual(ids(groups.utensils), [237]);
});

test('ID дедуплицируются, порядок классических соусов сохраняется, количество и цены берутся из своих источников', () => {
  const groups = rows(
    [...catalog, { ...soy, id: 19 }],
    [
      { ...cartItem(soy, 2), one_price: 10, name: 'Прежнее название' },
      { ...cartItem(soy), item_id: '19' },
    ],
    { rolls: [{ id: 19, price: 999 }, soy], pizza: [cheese, soy] }
  );
  assert.deepEqual(ids(groups.sauces), [19, 20, 147]);
  assert.deepEqual([...groups.ids], [19, 20, 147]);
  assert.equal(groups.sauces[0].count, 3);
  assert.equal(groups.sauces[0].one_price, 25);
  assert.equal(groups.sauces[0].name, 'Соевый соус');
  assert.equal(groups.sauces[0].img_app, 'soy');
  assert.equal(cost(groups.dopListCart), 75);
});

test('промо-подарок остаётся отдельной строкой и не увеличивает число купленных соусов', () => {
  const gift = { ...cartItem(soy), all_price: 0, disabled: true };
  const groups = rows(catalog, [cartItem(dish), cartItem(soy, 2)], dops, [
    gift,
  ]);
  assert.deepEqual(groups.itemsOffDops, [cartItem(dish), gift]);
  assert.equal(groups.sauces[0].count, 2);
  assert.equal(cost(groups.dopListCart), 50);
  assert.equal(rows(catalog, [], dops, [gift]).sauces[0].count, 0);
  assert.equal(getExtraCount([gift, cartItem(soy, 2)], 19), 2);
});

test('пустой и следующий город не наследуют предложения/цены предыдущего', () => {
  const previous = rows(catalog, [cartItem(soy, 2)]);
  assert.equal(previous.ids.has(19), true);
  assert.deepEqual(rows([], [], dops).dopListCart, []);
  const next = rows(
    [dish, product(20, 7, 41), product(190, 7, 19)],
    [cartItem(dish), cartItem(soy, 2)],
    dops
  );
  assert.deepEqual(ids(next.sauces), [20, 190]);
  assert.equal(next.sauces[0].one_price, 41);
  assert.equal(next.sauces[0].count, 0);
  assert.deepEqual(ids(next.itemsOffDops), [101]);
});

test('служебный 351, отсутствующие, скрытые позиции и непригодные цены не попадают в предложения', () => {
  const service = product(351, 7, 15, { type: 4 });
  const invalid = [
    product(200, 7, 10, { show_site: 0 }),
    product(201, 7, 10, { is_show: 0 }),
    product(202, 7, null),
    product(203, 7, ''),
    product(204, 7, -1),
    product(205, 7, 'bad'),
    product(206, 7, 0, { type: 1 }),
    product(0, 7),
    product(1.5, 7),
    null,
  ];
  const free = product(207, 7, 0, { type: 3 });
  const groups = rows(
    [service, sticks, free, ...invalid],
    [cartItem(service)],
    { rolls: [service, sticks, { id: 999 }] }
  );
  assert.deepEqual(ids(groups.sauces), [207]);
  assert.deepEqual(ids(groups.utensils), [17]);
  assert.deepEqual(groups.itemsOffDops, [cartItem(service)]);
  assert.equal(cost(groups.itemsOffDops) + cost(groups.dopListCart), 15);
});

test('обычный товар из рекомендаций не становится соусом и дополнительный кандидат не расширяет городской каталог', () => {
  const candidate = product(888, 7, 49);
  const cityExtras = getCityExtras(catalog);
  const groups = getCartDisplayRows({
    cityExtras,
    allItems: [...catalog, candidate],
    needDops: dops,
    items: [cartItem(dish)],
  });
  assert.equal(ids(groups.dopListCart).includes(Number(candidate.id)), false);
  assert.deepEqual(groups.itemsOffDops, [cartItem(dish)]);
});

test('формирование списка и групп не изменяет каталог, заказ и ответ need_dop', () => {
  const source = Object.freeze([Object.freeze({ ...soy })]);
  const items = Object.freeze([Object.freeze(cartItem(soy, 2))]);
  const hints = Object.freeze({
    rolls: Object.freeze([Object.freeze({ id: 19, count: 99 })]),
  });
  const groups = rows(source, items, hints);
  assert.equal(groups.sauces[0].count, 2);
  assert.equal(source[0].item_id, undefined);
  assert.equal(hints.rolls[0].count, 99);
  assert.equal(items[0].count, 2);
});

test('неполный ответ API и некорректное количество обрабатываются безопасно', () => {
  for (const value of [undefined, null, {}, 'invalid']) {
    assert.deepEqual(rows(value, value, value, value).dopListCart, []);
  }
  assert.equal(
    getExtraCount(
      [
        { item_id: 19, count: -1 },
        { item_id: 19, count: 'bad' },
      ],
      19
    ),
    0
  );
  assert.equal(getExtraCount([{ item_id: '19', count: '2' }], 19), 2);
});
