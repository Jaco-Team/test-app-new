import { spawn } from 'node:child_process';
import { cp, mkdir, mkdtemp, rm, symlink } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const artifacts = path.join(root, '.codex');
await mkdir(artifacts, { recursive: true });
const testApp = await mkdtemp(path.join(artifacts, 'cookie-e2e-'));
const port = Number(process.env.COOKIE_E2E_PORT || 3189);
const apiPort = Number(process.env.COOKIE_E2E_API_PORT || 3188);
const apiURL = `http://127.0.0.1:${apiPort}`;

// Изолируем .next/dev, next-env.d.ts и служебные файлы Next от рабочего сервера разработчика.
for (const name of [
  'components', 'config', 'modules', 'pages', 'styles', 'ui', 'utils', 'package.json',
  'jsconfig.json', 'tsconfig.json', 'instrumentation-client.js', 'instrumentation.js', 'proxy.js',
  'sentry.edge.config.js', 'sentry.server.config.js', 'next.config.mjs',
]) {
  await cp(path.join(root, name), path.join(testApp, name), { recursive: true });
}
for (const name of ['public', 'node_modules']) {
  await symlink(path.join(root, name), path.join(testApp, name));
}

let visits = 0;
const fixture = createServer((req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.url === '/first-visit') {
    if (req.method === 'POST') visits++;
    req.resume();
    res.end(JSON.stringify({ visits }));
    return;
  }
  req.resume();
  res.end(JSON.stringify({
    st: true,
    page: { title: 'Жако', page_h: 'Выберите город доставки', content: '<p>Тестовая страница.</p>' },
    cities: [{ name: 'Самара', id: 2, link: 'samara' }],
    all_items: [], free_items: [], need_dop: [], cats: [], main_cat: [],
  }));
});
await new Promise((resolve, reject) => fixture.once('error', reject).listen(apiPort, '127.0.0.1', resolve));

const next = spawn(process.execPath, [path.join(root, 'node_modules/next/dist/bin/next'),
  'dev', testApp, '-H', '127.0.0.1', '-p', String(port)], {
  cwd: testApp,
  stdio: 'inherit',
  env: {
    ...process.env,
    NEXT_TELEMETRY_DISABLED: '1', SENTRY_ENABLED: 'false', NEXT_PUBLIC_SENTRY_ENABLED: 'false',
    SENTRY_DSN: '', NEXT_PUBLIC_SENTRY_DSN: '',
    SITE_API_INTERNAL_BASE_URL: apiURL,
    NEXT_PUBLIC_SITE_API_BASE_URL: apiURL,
    TRACKING_API_ENDPOINT: apiURL + '/first-visit',
    TRACKING_API_TOKEN: '',
    NEXT_PUBLIC_COOKIE_CONSENT_VERSION: '1', NEXT_PUBLIC_COOKIE_CONSENT_DAYS: '180',
    NEXT_PUBLIC_MAILING_CONSENT_URL: 'https://jacofood.ru/togliatti/legal',
    NEXT_PUBLIC_COOKIE_POLICY_URL: 'https://jacofood.ru/togliatti/politika-legal',
    NEXT_PUBLIC_COOKIE_PROCESSING_CONSENT_URL: 'https://jacofood.ru/togliatti/legal',
    UMAMI_WEBSITE_ID: 'cookies-e2e',
    YM_ANALYTICS_ONLY_COUNTER_IDS: '123456',
  },
});
for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => next.kill(signal));
next.once('exit', async (code) => {
  await rm(testApp, { recursive: true, force: true });
  fixture.closeAllConnections();
  fixture.close(() => process.exit(code ?? 0));
});
