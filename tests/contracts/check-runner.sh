#!/usr/bin/env bash
# Локальная сборка поставляемого слоя. Не обращается к реестру для публикации.
set -euo pipefail
: "${SITE_API_TEST_BASE_URL:?Укажите адрес тестового Laravel}"
# В CI возможна отдельная рабочая копия фронтенда без исходников Laravel.
if [[ -n "${LARAVEL_SITE_ROOT:-}" || -d ../laravel-api-site ]]; then
  npm run test:contract-sync
fi
REQUIRE_SITE_API=1 npm run test:backend-contract
scratch=$(mktemp -d)
container=''
cleanup() {
  if [[ -n "$container" ]]; then docker stop "$container" >/dev/null || true; fi
  rm -f "$scratch/image"
  rmdir "$scratch"
}
trap cleanup EXIT
docker build --target runner --iidfile "$scratch/image" \
  --build-arg NEXT_PUBLIC_SITE_ISOLATED=true \
  --build-arg NEXT_PUBLIC_SITE_API_BASE_URL=http://localhost:8080/ \
  --build-arg NEXT_PUBLIC_CAFE_REVIEW_API_URL=http://localhost:8080/cafe_review .
image=$(cat "$scratch/image")
docker run --rm --network none -i "$image" node --input-type=module-typescript - < tests/performance/initial-assets.mts
docker run --rm --network none -i -e HOSTNAME=127.0.0.1 \
  -e SITE_API_INTERNAL_BASE_URL=http://127.0.0.1:8080/ \
  -e TRACKING_API_TOKEN=synthetic -e TRACKING_API_ENDPOINT=http://127.0.0.1:8080/visit \
  -e SITE_RECOMMENDATIONS_MODE_URL=http://127.0.0.1:8080/mode \
  "$image" node --input-type=module-typescript - < tests/contracts/bank-return.mts

# Контейнер обращается к тестовому API только при SSR. В браузере вызовы перехватываются.
container=$(docker run --rm -d -p 127.0.0.1::3000 -e CAFE_FEEDBACK_PAGE_ENABLED=true \
  -e SITE_API_INTERNAL_BASE_URL="${SITE_API_TEST_INTERNAL_URL:-$SITE_API_TEST_BASE_URL}" "$image")
PLAYWRIGHT_BASE_URL="http://$(docker port "$container" 3000/tcp)"
export PLAYWRIGHT_BASE_URL
curl --retry 20 --retry-all-errors --retry-delay 1 --max-time 5 --fail --silent --show-error \
  "$PLAYWRIGHT_BASE_URL/api/health" >/dev/null
node tests/performance/initial-assets.mts "$PLAYWRIGHT_BASE_URL"
CAFE_FEEDBACK_PAGE_ENABLED=true node_modules/.bin/playwright test --output=test-results/pr-runner --workers=1 --retries=0 \
  tests/smoke/isolatedCity.spec.ts tests/smoke/startup.spec.ts tests/smoke/accessibility.spec.ts \
  tests/auth/profileSession.spec.ts tests/smoke/paymentIsolation.spec.ts tests/smoke/cafeFeedbackIsolation.spec.ts
