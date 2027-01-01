# Production-сборка и конфигурация

Production `jacofood.ru` получает frontend только как неизменяемый Docker-образ,
собранный GitHub Actions из ветки `main`.

- Workflow: `.github/workflows/production-image.yml`. На pull request и push в
  `main` выполняются `npm ci`, `npm run typecheck` и `npm run test:core`.
  После закреплённого workflow запускается `ui_checks` на GitHub-hosted машине.
  Он проверяет ESLint, страницы, сценарии в Chromium, Storybook, SQL и публичную
  конфигурацию. Публикация зависит от успеха обеих задач.
- Публикацию запускает только Ansible-контроллер через `workflow_dispatch`.
  Он передаёт публичные `NEXT_PUBLIC_*` из OpenBao
  (`projects/site/prod/frontend-build`), их SHA256, версию KV и идентификатор
  запроса. `.github/scripts/jaco-site/prepare-public-build.py` проверяет
  обязательные и разрешённые необязательные ключи, домены и отпечаток, после чего значения передаются
  в Docker как build args. Параметры production не хранятся в переменных
  репозитория. Actions secret `SENTRY_SITE_AUTH_TOKEN` передаётся
  как BuildKit secret `SENTRY_AUTH_TOKEN` только для загрузки sourcemaps.
- Образ: `ghcr.io/jaco-team/jaco-site-frontend:sha-<commit>` с меткой
  `io.jaco.site.public-config-sha256`. Артефакт `image-metadata` содержит
  digest для контроллера.
- Runtime env (`projects/site/prod/frontend-runtime`) контроллер доставляет
  на сервер отдельно; build args runtime env не заменяет.
- Все env-файлы исключаются из Docker context перед сборкой.

Существующий `deploy-dev.yml` относится к `dev.jacofood.ru` и production не
затрагивает. Файлы `.github/workflows/production-image.yml` и
`.github/scripts/jaco-site/*` проверяются контроллером по SHA256: любое
изменение требует обновления доверенных хешей на контроллере.

## Проверка образа в pull request

Для задачи `ui_checks` задайте переменную репозитория `SITE_API_TEST_BASE_URL`.
Это публичный адрес тестового Laravel с непустыми каталогами Самары и Тольятти.
Он должен быть доступен с GitHub-hosted runner и из контейнера. Используйте
отдельный стенд без персональных данных. Проверка отклонит пропущенный адрес,
учётные данные в URL, параметры, фрагмент и домены `jacofood.ru`, `jacochef.ru`
вместе с их поддоменами.

Для запуска на Docker Desktop с локальным Laravel нужны Node.js 24, зависимости
обоих workspace и Chromium для Playwright. Из корня frontend выполните

```bash
CI=true SITE_API_TEST_BASE_URL=http://127.0.0.1:8080/ \
  SITE_API_TEST_INTERNAL_URL=http://host.docker.internal:8080/ \
  bash tests/contracts/check-runner.sh
```

Для SSR локально можно переопределить адрес через `SITE_API_TEST_INTERNAL_URL`.
Оба адреса проходят одинаковую проверку до первого запроса. Без переопределения
SSR обращается к `SITE_API_TEST_BASE_URL`.
Скрипт проверяет контракт обоих городов, собирает слой `runner` с изоляцией
аналитики и проверяет возвраты из банка при недоступном API в контейнере
без сети. Проверяет отдельные лимиты JS и CSS по манифесту и по серверному HTML
шести маршрутов. Затем запускает браузерные проверки доступности, смены города,
холодного входа с сохранённой корзиной, истечения сессии, выхода в другой вкладке,
возврата из банка, QR-форм и оплаты. Образ PR не публикуется.

Для проверки компактного каталога на стенде сначала обновите Laravel.
Старые клиенты по-прежнему получают полный ответ без параметра `catalog_mode`.
Контракт PR сравнивает его с ответами `compact` и `menu` для обоих городов.

[Примеры ответов](../tests/contracts/site-responses.json) и
[сценарии расчёта](../tests/contracts/cart-quote-cases.json) хранятся в
`tests/contracts/` сайта и `tests/Fixtures/Site/` Laravel. Данные синтетические.
При любой правке обновите обе копии. Команда `npm run test:contract-sync`
сравнивает содержимое JSON с учётом порядка товаров, игнорируя пробелы
и порядок ключей объектов. По умолчанию она ищет API в `../laravel-api-site`.
Другой путь укажите в `LARAVEL_SITE_ROOT`.

`check-runner.sh` выполняет сверку при наличии соседнего репозитория или
явного пути. При отдельном checkout сайта в CI остаются проверка примеров в
`npm run test:core` и запросы к каталогу тестового API. Перед совместным
выпуском выполните сверку обеих копий и запустите PHPUnit в Laravel.

## Перед публикацией

При локальной сверке с `projects/site/vars/release.yml` контроллера выявлены
три расхождения. Перед выпуском проверьте изменения каждого файла и согласуйте
SHA256 по итоговым коммитам соответствующих репозиториев.

| Репозиторий | Файлы для сверки                                                                              |
| ----------- | --------------------------------------------------------------------------------------------- |
| Frontend    | `.github/workflows/production-image.yml`, `.github/scripts/jaco-site/prepare-public-build.py` |
| Laravel     | `.github/workflows/production-image.yml`                                                      |

Снимки без параметров Telegram сохраняют
прежний отпечаток. Перед добавлением ключей `NEXT_PUBLIC_TELEGRAM_ADD_TO_CART_EVENT_ID`
и `NEXT_PUBLIC_TELEGRAM_PURCHASE_EVENT_ID` нужно согласовать список разрешённых
ключей на контроллере. Каждый ключ необязателен. Если указаны оба ID, они должны
различаться. Формат и поведение описаны в [проверке аналитики](umami.md).

Настройка self-hosted Sentry и порядок миграции публичного DSN описаны в
[`sentry-self-hosted.md`](sentry-self-hosted.md).
