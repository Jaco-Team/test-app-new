# test-app-new

This is a [Next.js](https://nextjs.org/) project bootstrapped with [`create-next-app`](https://github.com/vercel/next.js/tree/canary/packages/create-next-app).

## Getting Started

Use Node.js 24 for local development and tests to match Docker and CI.
Run `npm ci` at the repository root to install the site and the private
[`@jaco/storybook` workspace](stories/package.json) from one lockfile.
Vitest 5 supports Node.js `^22.12.0 || ^24.0.0 || >=26.0.0`.

Base app:

```bash
npm run dev
```

Storybook:

```bash
npm run storybook
```

Default local URLs:

- App: `http://localhost:3000`
- Storybook: `http://localhost:6007`

## Workspace commands

Run these commands from the repository root.

| Command                           | Scope                                                                  |
| --------------------------------- | ---------------------------------------------------------------------- |
| `npm run lint:all`                | Lint both workspaces and fail on warnings                              |
| `npm run lint`                    | Lint the site, configs and tests                                       |
| `npm run lint:storybook`          | Lint Storybook components, stories and config                          |
| `npm run typecheck`               | Check the site and Storybook with their own TypeScript versions        |
| `npm run typecheck:site`          | Check the site and its tests                                           |
| `npm run typecheck:storybook`     | Check Storybook                                                        |
| `npm run test:architecture`       | Check site layer boundaries and prevent imports of Storybook demo data |
| `npm run test:core`               | Run fast site tests including the architecture check                   |
| `npm run test:storybook -- --run` | Run stories in Chromium with Playwright                                |
| `npm run build-storybook`         | Build the workspace into `stories/storybook-static/`                   |
| `npm run build`                   | Build the Next.js site                                                 |

For a site-only installation, use `npm ci --workspaces=false` as in Docker.
Next.js and Storybook share TSX views and pricing functions from [storefront/](storefront/).
The site builds independently of Storybook. Run `npm ci` again for the full test suite,
including comparisons with the Storybook demo.

## Docker

Production-сборка использует Next.js standalone output и запускается без полного
`node_modules` из исходного проекта.

Для работы с локальным Laravel на `http://localhost:8080`:

```env
NEXT_PUBLIC_SITE_API_BASE_URL=http://localhost:8080/
NEXT_PUBLIC_CAFE_REVIEW_API_URL=http://localhost:8080/cafe_review
SITE_API_INTERNAL_BASE_URL=http://host.docker.internal:8080/
FRONTEND_PORT=3001
```

```bash
docker compose up --build -d
docker compose ps
curl http://localhost:3001/api/health
```

Для production-сборки обязательны оба публичных адреса API. Они встраиваются
в клиентский код, поэтому после их изменения образ нужно пересобрать.
`SITE_API_INTERNAL_BASE_URL` используется для SSR внутри Node-контейнера.

В режиме разработки и в Compose по умолчанию включена изоляция аналитики.
В ней отключены счётчики, отправка первого визита и запись показов рекомендаций.
Для локальных проверок используйте тестовый Laravel. Порядок запуска проверок
Docker-образа описан в [инструкции для pull request](docs/deployment-openbao.md#проверка-образа-в-pull-request).

Если Laravel и frontend подключены к одной Docker network, внутренним адресом можно
назначить имя backend-сервиса, например `http://laravel.test/`; браузеру это имя
передавать нельзя.

## Project structure

- [Pages Router](pages/) defines Next.js routes, SSR and API handlers. [Site modules](site/README.md) connect screens, session state and actions to the Laravel API, analytics, captcha and payments.
- [Shared components](storefront/README.md) provide the same TSX views, styles and pure rules such as cart pricing to both applications.
- [Storybook](stories/README_FSD.md#общие-компоненты-с-сайтом) supplies local fixtures and simulated actions to these views. Run `npm run test:architecture` to check FSD imports and shared calculations.

## Storybook Breakpoints

- Mobile: `320-667`
- Tablet: `668-990`
- Desktop: `991+`

Tablet is a separate required design variant.
Indexed FSD stories should expose `Mobile`, `Tablet`, and `Desktop` stories
using the shared Storybook viewport helper.

## Storybook Structure

New Storybook work belongs in:

- `stories/app`
- `stories/pages`
- `stories/widgets`
- `stories/features`
- `stories/entities`
- `stories/shared`

Only the six FSD layers are indexed by [the Storybook configuration](stories/.storybook/main.ts). Start with
[the storefront](stories/app/storefront/README.md) to review complete flows.

## Development Notes

The `glob` override is scoped to `@sentry/bundler-plugins` 11.30.0.
Versions 15.0.16–15.0.20 fail in Sentry's source map upload filter when it
matches file paths. Recheck the filter when upgrading the Sentry packages.

- Keep changes scoped and simple.
- Prefer existing project patterns before adding abstractions.
- Update README or task docs when workflow or project direction changes.
- For Storybook behavior changes, add or run relevant automatic Storybook checks when practical.
- Use Chrome MCP against the already-running local Storybook when visual or interaction verification is needed.
- The site uses `tsconfig.json` and Storybook uses `stories/tsconfig.json`. Both disable `allowJs` and enable `noImplicitAny`, `noUnusedLocals` and `noUnusedParameters`.

## Existing Docs

- `AGENTS.md`: project instructions for Codex.
- `stories/README_FSD.md`: FSD Storybook structure.
- `STORYBOOK_REDESIGN_TODO.md` contains the original migration plan.

## Migration Status

The storefront runs independently of the Next.js app. The [original comparison](stories/app/storefront/audit/README.md) records the gaps found before integration. See the [current component map](stories/README_FSD.md#общие-компоненты-с-сайтом) for the shared views and their site adapters. Use Sass `@use` for new header and footer styles.

## Storybook Static

The existing root `storybook-static/` is a historical snapshot. Run `npm run storybook` to review current source. Custom output paths are relative to `stories/`. To build a local snapshot under the repository root, use `npm run build-storybook -- --output-dir "$PWD/.codex/storybook-static"`.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js/) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/deployment) for more details.
