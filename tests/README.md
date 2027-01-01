# Проверка действующего сайта

`npm run lint:all` проверяет сайт и Storybook. Для каждого проекта отдельно есть `npm run lint` и `npm run lint:storybook`. Любое предупреждение завершает проверку с ошибкой. В Storybook общие правила JavaScript и React Hooks действуют и на обычные компоненты. Проверку имён и неиспользуемых объявлений TypeScript выполняет `npm run typecheck`.

[Аудит сайта и Storybook](../docs/site-audit.md) описывает проверенные сценарии и открытые задачи перед выпуском.

`npm run test:core` запускает быстрые тесты корзины, дополнений к заказу, смены города, параметров маршрута и серверной выдачи графиков уборки. Внешние сервисы не нужны.

В этот набор входит [проверка архитектуры сайта](architecture/siteLayers.test.ts). Для отдельного запуска используйте `npm run test:architecture`. Команда `npm run typecheck` проверяет типы сайта и Storybook в обоих workspace.

`SITE_API_TEST_BASE_URL=http://localhost:8080/ npm run test:backend-contract` проверяет доступный только для чтения контракт каталога Самары и Тольятти. Без адреса API отдельный локальный тест пропускается. Для проверки образа и в CI адрес обязателен.

`npm run test:contract-sync` сравнивает [ответы API](contracts/site-responses.json) и [сценарии расчёта корзины](contracts/cart-quote-cases.json) с данными PHPUnit соседнего `../laravel-api-site`. Путь можно изменить через `LARAVEL_SITE_ROOT`. [Регрессии расчёта](city-switch/cartQuoteContract.test.ts) входят в `npm run test:core`. Для проверки обеих реализаций запустите также `vendor/bin/phpunit --filter CartGatewayTest` из корня Laravel на тестовой SQLite.

При запущенных локальных фронте и API выполните `PLAYWRIGHT_BASE_URL=http://localhost:3001 PLAYWRIGHT_PORT=3001 npm run test:e2e:recent`. Браузерные тесты проверяют ссылки выбора города, страницу графика уборки, сохранность корзины при загрузке каталога и пересчёт цен после смены города. Для фронта используйте `localhost`, поскольку локальное правило сайта переводит `127.0.0.1` на HTTPS.

Тесты не отправляют заказы и СМС.

## Регрессии P2

Для локального запуска проверок сборки используйте Node.js 24 и Chromium из Playwright.
После установки пакетов запустите следующие команды из корня проекта.

```sh
python3 -B -m unittest discover -s tests/release
npm run typecheck
npm run test:core
npm run test:pages
npx playwright install chromium
npm run test:ui
STORYBOOK_DISABLE_TELEMETRY=1 npm run test:storybook -- --run
npm run build-storybook
node tests/performance/storybook-assets.mts
```

Для проверки сайта в Docker используются локальный API и браузер Chrome.
Для входа и оплаты проверяется поведение интерфейса с тестовыми ответами.
Проверка доступности использует axe-core и режим уменьшенного движения.

```sh
export PLAYWRIGHT_BASE_URL=http://localhost:3001 PLAYWRIGHT_PORT=3001
npx playwright test tests/smoke/accessibility.spec.ts tests/smoke/analytics.spec.ts tests/performance --workers=1
node tests/performance/initial-assets.mts http://localhost:3001
```

После локальной сборки Next.js команду `node tests/performance/initial-assets.mts`
можно выполнить без адреса для проверки манифеста и наличия отложенных стилей.
Проверка SQL использует отдельную SQLite в памяти и не подключается к CMS.

## Регрессии P0 и P1

[Список проверенных сценариев](../docs/site-audit.md#исправления-p0-и-p1) включает смену пользователя, выход в другой вкладке, просроченную сессию, сохранение почты, подтверждение суммы, предзаказ и изоляцию оплаты.

```sh
npm run typecheck
npm run test:core
npx vitest run --config tests/client-feedback/vitest.config.mts tests/client-feedback/profileOrder.test.ts
npx vitest run --config tests/address/vitest.browser.config.mts tests/address/cartMenu.browser.tsx
npx vitest run --config tests/sbp/vitest.browser.config.mts
```

Для браузерной проверки на запущенном локальном сайте используйте команду ниже. Браузер перехватывает запись в API и подставляет тестовый виджет ЮKassa. Для серверной выдачи страниц кабинета нужен доступ к локальному API.

```sh
PLAYWRIGHT_BASE_URL=http://localhost:3001 PLAYWRIGHT_PORT=3001 npx playwright test tests/auth/profileSession.spec.ts tests/smoke/paymentIsolation.spec.ts
```

## Контракты API и события

При добавлении действия в клиент `api` укажите допустимый модуль и поля запроса в [RequestByAction](../site/shared/api/requests.ts) и форму ответа в [ResponseByAction](../site/shared/api/responses.ts). Общие модели хранятся в [models.ts](../site/shared/api/models.ts). Клиент выводит тип ответа из поля `type`. Запустите `npm run typecheck` и проверьте реальные варианты данных в тестах. Статическая проверка не валидирует ответы сервера во время выполнения.

[Сценарии промокодов](city-switch/promoCodes.test.ts) входят в `npm run test:core`. Они проверяют пересчёт цен, ограничения, неполные наборы и запоздалые ответы API. Для проверки вызовов счётчиков в браузере следуйте [инструкции по аналитике](../docs/umami.md#проверка-событий).
