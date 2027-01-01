# Project Codex Instructions

## Scope

- The production Next.js site and Storybook share components from `storefront/`.
- Keep Storybook-only tasks in `stories/`. A shared component change affects the site and requires checks in both consumers.
- The original scope limits for isolated features still apply. The following exceptions refer to paths at the time of approval.
- User-approved exception: the production cafe feedback flow may change only
  `pages/feedback/**`, `modules/cafeFeedback/**`, `public/cafe-feedback/**`,
  its documentation, and its environment example. Do not change Storybook or
  the existing `modules/clientFeedback` flow for this feature.
- User-approved exception: production SEO heading (`H1`/`H2`) SSR fixes for
  promotions and the About page may change `pages/[city]/akcii/[name].js`,
  `modules/akcii/**`, `modules/about/pc/aboutPC.js`, `components/store.js`,
  `styles/akcii/**`, and `tests/seo/**`.

## Architecture Direction

- Use TypeScript and FSD. Root `pages/` defines Next.js Pages Router routes, SSR and API handlers.
- Keep production screens, actions, session models and API adapters in `site/`. Import session state through its public entries, not `session/model`.
- Put shared TSX views, styles, prop contracts and pure rules such as cart pricing in `storefront/`. Keep this tree independent of `site/`, Next.js routes and `stories/`.
- Keep stories, fixtures, demo actions and Storybook-only components inside `stories/{app,pages,widgets,features,entities,shared}`.
- Do not add new work to `stories/legacy`; migrate from it into FSD layers when needed.
- Follow dependency direction: `app -> pages -> widgets -> features -> entities -> shared`.

## Responsive Targets

- Mobile: `320px` through `667px`.
- Tablet: `668px` through `990px`.
- Desktop: `991px` and wider.
- Tablet is a required separate design variation, not a stretched mobile or desktop variant.

## Workflow

- For UI work, cover the shared view in Storybook and wire real data and actions through the site when in scope. Never call live services from stories.
- Coordinate server contracts with the Laravel API. Keep the two projects' synthetic response fixtures in sync when contracts change.
- See [site](site/README.md), [shared views](storefront/README.md) and [Storybook](stories/README_FSD.md). The Storybook config is [main.ts](stories/.storybook/main.ts).

## Agent Roles

- A team of specialized agent roles is defined as Cursor rules in `.cursor/rules/`. Role charters are written in Russian.
- The orchestrator is always applied; the other roles are agent-requested (pulled in on demand). To act as a role, follow the matching file in `.cursor/rules/`.
- Roles:
  - `00-orchestrator.mdc` — Team Lead / Оркестратор: routing, pipelines, stage context, shared Definition of Done (always applied).
  - `10-analyst.mdc` — Аналитик: requirements, legacy inventory, acceptance criteria.
  - `11-solution-analyst.mdc` — Аналитик решений: technical design, FSD layer choice, decomposition, trade-offs.
  - `12-product-analyst.mdc` — Продукт-аналитик: priorities, user flows, metrics.
  - `20-developer.mdc` — Разработчик: FSD TypeScript components and Storybook stories.
  - `21-design-steward.mdc` — UX/UI дизайн-стюард: design tokens, Storybook tree, Figma.
  - `22-a11y-responsive.mdc` — Доступность и адаптив: breakpoints, separate tablet, a11y.
  - `23-devops-release.mdc` — DevOps / релиз: build, Docker, Chromatic, CI, Sentry.
  - `30-tester.mdc` — Тестировщик / QA: Storybook play + Vitest, smoke checks.
  - `31-code-reviewer.mdc` — Ревьюер кода: FSD boundaries, types, SCSS `@use`, story variants.
  - `32-critic.mdc` — Критик: holistic critique, risks, edge cases.
  - `40-marketer.mdc` — Маркетолог: promotions, SEO, campaigns.
  - `41-rewriter.mdc` — Рерайтер: RU copy editing, microcopy.
- Typical slice pipeline: Продукт-аналитик → Аналитик → Аналитик решений → Дизайн-стюард → Разработчик → Доступность/адаптив → Тестировщик → Ревьюер → Критик → DevOps.

## Language

- Reply in the language used in the user's latest prompt unless they explicitly request another language.
- Write documentation, code comments, UI labels, and Storybook titles in Russian unless the surrounding file clearly uses another language.

## Commit Messages

- Use the format `<type>: <short description>`, where `<type>` is `feat`, `fix`, `refactor`, or `docs`.
- Keep the description concise and lowercase; avoid title case, filler, and verbose summaries.

## Local Notes

- Do not run format, lint, prettier, or eslint commands unless explicitly requested.
- Keep generated local Codex files under `.codex/`; this directory is ignored by git.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
