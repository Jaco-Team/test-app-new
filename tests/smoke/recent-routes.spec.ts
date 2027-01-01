import { expect, test, type Page } from '@playwright/test';
import { expandCartCatalog } from '../../site/shared/api/cartCatalog';

async function readCatalog(page: Page) {
  const snapshot = await page.evaluate(
    () => window.__NEXT_DATA__.props.pageProps.data1
  );
  const items = snapshot.cart_catalog
    ? expandCartCatalog(snapshot.cart_catalog).all_items
    : snapshot.all_items;
  return items as CatalogItem[];
}

test('выбор города сохраняет item, повторяющиеся UTM и hash', async ({
  page,
}) => {
  await page.goto(
    '/?item=Picca_ZHako&utm_source=A%2FB&utm_source=second#offer'
  );

  const link = page.getByRole('link', { name: /Самара/ });
  await expect(link).toHaveAttribute(
    'href',
    '/samara?item=Picca_ZHako&utm_source=A%2FB&utm_source=second#offer'
  );
  await link.click();

  await expect(page).toHaveURL(
    /\/samara\?item=Picca_ZHako&utm_source=A%2FB&utm_source=second#offer$/,
    { timeout: 20_000 }
  );
  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem('setCity') || 'null')?.link
      )
    )
    .toBe('samara');
});

test('сохранённый город открывается автоматически с параметрами ссылки', async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'setCity',
      JSON.stringify({ name: 'Тольятти', link: 'togliatti' })
    );
  });
  await page.goto('/?item=Picca_ZHako&utm_source=qr#offer');

  await expect(page).toHaveURL(
    /\/togliatti\?item=Picca_ZHako&utm_source=qr#offer$/,
    { timeout: 20_000 }
  );
});

test('неизвестный город в хранилищах не вызывает переадресацию', async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem('setCity', '{broken json');
    document.cookie = 'city=unknown; path=/';
  });
  await page.goto('/?utm_source=qr');

  await expect(page.getByRole('heading', { name: /город/i })).toBeVisible();
  await expect(page).toHaveURL(/\/\?utm_source=qr$/);
});

test('график уборки остаётся на сайте и закрыт для индексации', async ({
  page,
  request,
}) => {
  const path = '/cleaning/kuybysheva-113/guest-toilet?placement=guest-toilet';
  await page.goto(path);

  await expect(
    page.getByRole('heading', { name: 'График уборок гостевого туалета' })
  ).toBeVisible();
  await expect(page.locator('img[alt="Жако"]')).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    'content',
    'noindex, nofollow'
  );
  await expect(page).toHaveURL(new RegExp(path.replace('?', '\\?')));

  const unknown = await request.get('/cleaning/unknown/guest-toilet');
  expect(unknown.status()).toBe(404);
});

test('загрузка каталога не стирает более свежую корзину из соседней вкладки', async ({
  page,
}) => {
  const now = Date.now();
  await page.clock.install({ time: new Date(now) });
  await page.clock.pauseAt(new Date(now + 1000));
  await page.goto('/samara');
  await page.clock.runFor(50);

  const [first] = await readCatalog(page);
  const cart = await page.evaluate((item) => {
    const value = JSON.stringify({
      updatedAt: Date.now(),
      city: { name: 'Самара', link: 'samara' },
      items: [{ ...item, item_id: item.id, count: 2 }],
    });
    localStorage.setItem('setCart', value);
    return value;
  }, first);

  await page.clock.runFor(1000);
  expect(await page.evaluate(() => localStorage.getItem('setCart'))).toBe(cart);
});

// Эталонные цены берём в отдельной сессии, чтобы выбор города в ней
// не запускал переадресацию во время подготовки самарской корзины.
type CatalogItem = { id: string | number; price: string | number };
async function readTogliattiCatalog(
  browser: import('@playwright/test').Browser,
  baseURL?: string
): Promise<CatalogItem[]> {
  const catalogPage = await browser.newPage({ baseURL });
  try {
    await catalogPage.goto('/togliatti', { waitUntil: 'domcontentloaded' });
    return await readCatalog(catalogPage);
  } finally {
    await catalogPage.close();
  }
}

test('корзина переживает смену города без полной перезагрузки', async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 900 });

  const togliattiItems = await readTogliattiCatalog(browser, baseURL);
  await page.goto('/samara', { waitUntil: 'domcontentloaded' });
  const samaraItems = await readCatalog(page);
  const product = samaraItems.find((item) =>
    togliattiItems.some(
      (other) =>
        Number(other.id) === Number(item.id) &&
        Number(other.price) !== Number(item.price)
    )
  );
  expect(
    product,
    'Нужен общий товар с разными ценами для проверки'
  ).toBeTruthy();
  if (!product) throw new Error('Нет общего товара');
  const togliattiPrice = Number(
    togliattiItems.find((item) => Number(item.id) === Number(product.id))?.price
  );

  await page.evaluate((item) => {
    localStorage.setItem('modalGoupVK', 'show');
    localStorage.setItem('setCookie', 'true');
    localStorage.setItem(
      'setCity',
      JSON.stringify({ name: 'Самара', link: 'samara' })
    );
    localStorage.setItem(
      'setCart',
      JSON.stringify({
        updatedAt: Date.now(),
        city: { name: 'Самара', link: 'samara' },
        items: [
          {
            ...item,
            item_id: item.id,
            count: 2,
            one_price: item.price,
            all_price: Number(item.price) * 2,
          },
        ],
        typeOrder: 'dev',
      })
    );
  }, product);
  await page.goto('/samara/cart', { waitUntil: 'domcontentloaded' });

  const documentNavigations: string[] = [];
  page.on('request', (request) => {
    if (
      request.isNavigationRequest() &&
      request.resourceType() === 'document' &&
      request.frame() === page.mainFrame()
    ) {
      documentNavigations.push(request.url());
    }
  });

  const chooseCity = async (
    cityName: string,
    cityLink: string,
    price: number
  ) => {
    await page.getByRole('button', { name: /^Выбрать город, сейчас/ }).click();
    await page.getByRole('button', { name: 'Нет, выберу город' }).click();
    await page.getByRole('menuitemradio', { name: cityName }).click();
    await expect(page).toHaveURL(new RegExp(`/${cityLink}/cart$`), {
      timeout: 20_000,
    });
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            JSON.parse(localStorage.getItem('setCart') || 'null')?.items?.[0]
        )
      )
      .toMatchObject({
        item_id: product.id,
        count: 2,
        one_price: price,
        all_price: price * 2,
      });
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            JSON.parse(localStorage.getItem('setCart') || 'null')?.city?.link
        )
      )
      .toBe(cityLink);
  };

  await chooseCity('Тольятти', 'togliatti', togliattiPrice);
  await chooseCity('Самара', 'samara', Number(product.price));
  expect(documentNavigations).toEqual([]);
});

test('мобильное меню переключает город и сохраняет корзину', async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 375, height: 812 });
  const togliattiItems = await readTogliattiCatalog(browser, baseURL);
  await page.goto('/samara', { waitUntil: 'domcontentloaded' });
  const samaraItems = await readCatalog(page);
  const product = samaraItems.find((item) =>
    togliattiItems.some(
      (other) =>
        Number(other.id) === Number(item.id) &&
        Number(other.price) !== Number(item.price)
    )
  );
  expect(product).toBeTruthy();
  if (!product) throw new Error('Нет общего товара');
  const newPrice = Number(
    togliattiItems.find((item) => Number(item.id) === Number(product.id))?.price
  );

  await page.evaluate((item) => {
    localStorage.setItem('modalGoupVK', 'show');
    localStorage.setItem(
      'setCity',
      JSON.stringify({ name: 'Самара', link: 'samara' })
    );
    localStorage.setItem(
      'setCart',
      JSON.stringify({
        updatedAt: Date.now(),
        city: { name: 'Самара', link: 'samara' },
        items: [
          {
            ...item,
            item_id: item.id,
            count: 2,
            one_price: item.price,
            all_price: Number(item.price) * 2,
          },
        ],
        typeOrder: 'dev',
      })
    );
  }, product);
  await page.reload({ waitUntil: 'domcontentloaded' });

  const documentNavigations: string[] = [];
  page.on('request', (request) => {
    if (
      request.isNavigationRequest() &&
      request.resourceType() === 'document' &&
      request.frame() === page.mainFrame()
    ) {
      documentNavigations.push(request.url());
    }
  });

  await page.getByRole('button', { name: 'Открыть меню' }).click();
  await page.getByLabel('Выбрать город, сейчас Самара').click();
  await page.getByRole('menuitemradio', { name: 'Тольятти' }).click();

  await expect(page).toHaveURL(/\/togliatti$/, { timeout: 20_000 });
  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem('setCart') || 'null')?.items?.[0]
      )
    )
    .toMatchObject({
      item_id: product.id,
      count: 2,
      one_price: newPrice,
      all_price: newPrice * 2,
    });
  expect(documentNavigations).toEqual([]);
});
