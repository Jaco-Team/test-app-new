# Общие компоненты сайта и Storybook

В `storefront/` лежат представления, их стили, контракты свойств и расчёты, которые нужны обеим сборкам. [Сайт](../site/README.md) подключает маршруты, серверные данные, сессию и аналитику. [Storybook](../stories/README_FSD.md) передаёт этим же компонентам фикстуры и обработчики для демонстрации. [StoreLayout](../stories/pages/home/ui/StoreLayout.tsx) объединяет виджеты на уровне страницы витрины.

## Подключение

- Импортируйте представления через соответствующий модуль `@/storefront/`, например [BasketView](widgets/cart/ui/basket/BasketView.tsx) или [AuthView](features/auth/ui/auth-modal/AuthView.tsx). У виджетов и окон отдельные точки входа, чтобы сайт мог загружать их по требованию.
- [Типы товара и форматирование цены](entities/product/index.ts) экспортирует `@/storefront/entities/product`. [Форма отзыва](features/order-review/index.ts) и [проверка доступности](features/order-review/eligibility.ts) разделены, чтобы определять доступность без загрузки формы.
- Для [расчёта корзины](entities/cart/index.ts) используйте `@/storefront/entities/cart`. Функция `priceCart` принимает позиции, каталог, параметры получения, акцию и дату расчёта. Витрина задаёт дату снимка меню и моделирует ответ на промокод. Сайт передаёт условия сервера и время заказа.
- [PageMaterial](shared/ui/PageMaterial.ts) связывает компоненты с MUI. Next.js использует корневую версию, а [Vite](../stories/.storybook/main.ts) выбирает версию из workspace Storybook через `resolve.dedupe`.
- Сохраняйте направление зависимостей `pages → widgets → features → entities → shared`. Код общего слоя не импортирует `site`, маршруты Next.js, истории и фикстуры. События аналитики подключаются в адаптерах сайта.

`npm run test:architecture` проверяет [границы импортов](../tests/architecture/storefrontLayers.test.ts) и [расчёты на одинаковых данных](../tests/architecture/storefrontCart.test.ts). Для проверки обеих конфигураций TypeScript запустите `npm run typecheck`, для проверки витрины в Chromium — `npm run test:storybook -- --run`.
