import { createContext, useContext, useEffect, useRef, useState } from 'react';
import Dialog from '@mui/material/Dialog';
import { getCookieConsent, saveCookieConsent, subscribeCookieConsent } from '@/utils/cookieConsent';
import { getConsentDocumentLinks } from '@/utils/consentDocuments';
import { getSessionStorageItem, removeSessionStorageItem, setSessionStorageItem } from '@/utils/browserStorage';
import styles from './CookieConsent.module.scss';

const SettingsContext = createContext(null);
const RESTORE_FOCUS = 'jaco.cookie-settings.restore-focus';

const categories = [
  {
    id: 'necessary',
    name: 'Необходимые cookies',
    description: 'Всегда включены. Эти файлы необходимы для корректной работы сайта. Они обеспечивают основные функции, такие как безопасность, навигация по сайту, авторизация и сохранение корзины. Без этих cookies сайт или его отдельные функции не смогут работать должным образом.',
  },
  {
    id: 'analytics',
    name: 'Аналитические cookies',
    description: 'Используются для сбора информации о том, как пользователи посещают и используют сайт: какие страницы открывают, как долго находятся на сайте и какие ошибки возникают. Для этих целей мы используем сервисы аналитики, включая Яндекс Метрику. Они включаются только после вашего согласия.',
  },
  {
    id: 'advertising',
    name: 'Рекламные cookies',
    description: 'Эти файлы применяются для показа наиболее релевантной рекламы, анализа эффективности рекламных кампаний и ограничения числа показов одной и той же рекламы.',
  },
];

export function CookieSettingsButton() {
  const openSettings = useContext(SettingsContext);
  return (
    <button className={styles.settingsLink} type="button" data-cookie-settings-trigger
      aria-haspopup="dialog" onClick={openSettings}>
      Настройки cookies
    </button>
  );
}

function DocumentLinks({ city }) {
  const { cookiePolicy, cookieProcessing } = getConsentDocumentLinks(city);
  return (
    <div className={styles.links}>
      <a href={cookiePolicy} target="_blank" rel="noopener noreferrer">Политика cookies</a>
      <a href={cookieProcessing} target="_blank" rel="noopener noreferrer">Согласие на обработку cookies</a>
    </div>
  );
}

function CookieCategory({ category, draft, setDraft }) {
  const [expanded, setExpanded] = useState(false);
  const { id, name, description } = category;
  const required = id === 'necessary';
  return (
    <section className={styles.category}>
      <div className={styles.row}>
        <button type="button" className={styles.disclosure} aria-expanded={expanded}
          aria-controls={`cookie-description-${id}`} onClick={() => setExpanded(!expanded)}>
          <span aria-hidden="true">{expanded ? '−' : '+'}</span> {name}
        </button>
        {required ? (
          <span className={styles.always}>Всегда разрешено</span>
        ) : (
          <div className={styles.choice}>
            <span className={styles.status} aria-hidden="true">{draft[id] ? 'Разрешено' : 'Запрещено'}</span>
            <label className={styles.switch}>
              <input type="checkbox" role="switch" aria-label={name} checked={draft[id]}
                onChange={(event) => setDraft({ ...draft, [id]: event.target.checked })} />
              <span aria-hidden="true" />
            </label>
          </div>
        )}
      </div>
      <p id={`cookie-description-${id}`} hidden={!expanded}>{description}</p>
    </section>
  );
}

export default function CookieConsent({ children, city, standaloneFooter = false }) {
  // undefined до гидратации, null после чтения, если действующего решения нет.
  const [consent, setConsent] = useState(undefined);
  const [draft, setDraft] = useState(null);
  const [showBanner, setShowBanner] = useState(false);
  const [error, setError] = useState('');
  const banner = useRef(null);
  const bannerSettings = useRef(null);
  const opener = useRef(null);
  const bannerVisible = consent === null || showBanner;

  useEffect(() => {
    if (getSessionStorageItem(RESTORE_FOCUS)) {
      removeSessionStorageItem(RESTORE_FOCUS);
      if (performance.getEntriesByType('navigation')[0]?.type === 'reload') {
        requestAnimationFrame(() => document.querySelector('[data-cookie-settings-trigger]')?.focus({ preventScroll: true }));
      }
    }
    const sync = () => setConsent(getCookieConsent());
    const unsubscribe = subscribeCookieConsent(sync);
    sync();
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!bannerVisible || !banner.current) return undefined;
    // Корзина и запас места под плашкой следуют за её высотой при переносе строк.
    const element = banner.current;
    const root = document.documentElement;
    const resize = () => root.style.setProperty('--cookie-banner-inset',
      `${Math.max(0, Math.ceil(window.innerHeight - element.getBoundingClientRect().top))}px`);
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    window.addEventListener('resize', resize);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', resize);
      root.style.removeProperty('--cookie-banner-inset');
    };
  }, [bannerVisible]);

  const openSettings = (event) => {
    opener.current = event.currentTarget;
    const saved = getCookieConsent();
    setDraft({ analytics: Boolean(saved?.analytics), advertising: Boolean(saved?.advertising) });
    setError('');
  };

  const closeSettings = (back = false) => {
    setDraft(null);
    setError('');
    if (back) setShowBanner(true);
    requestAnimationFrame(() => {
      const element = back ? bannerSettings.current : opener.current;
      if (element?.isConnected) element.focus({ preventScroll: true });
    });
  };

  const save = (choice) => {
    if (!saveCookieConsent(choice)) {
      setError('Не удалось сохранить выбор. Проверьте, разрешены ли cookies в браузере, и повторите попытку.');
      return;
    }
    // После отзыва уже загруженный SDK может потребовать перезагрузки страницы.
    // Сохраняем только цель фокуса, если браузер действительно покидает документ.
    if ((consent?.analytics && !choice.analytics) || (consent?.advertising && !choice.advertising)) {
      const rememberFocus = () => setSessionStorageItem(RESTORE_FOCUS, '1');
      window.addEventListener('pagehide', rememberFocus, { once: true });
      window.setTimeout(() => window.removeEventListener('pagehide', rememberFocus), 1500);
    }
    const trigger = opener.current;
    setConsent(getCookieConsent());
    setDraft(null);
    setShowBanner(false);
    setError('');
    requestAnimationFrame(() => {
      const element = trigger?.isConnected ? trigger : document.querySelector('[data-cookie-settings-trigger]');
      element?.focus({ preventScroll: true });
    });
  };

  return (
    <SettingsContext.Provider value={openSettings}>
      {children}
      {standaloneFooter && <div className={styles.standaloneFooter}><CookieSettingsButton /></div>}
      {bannerVisible && (
        <aside className={styles.banner} style={draft ? { visibility: 'hidden' } : undefined}
          ref={banner} aria-labelledby="cookie-banner-heading" data-testid="cookie-notice">
          <div>
            <h2 id="cookie-banner-heading">УПРАВЛЕНИЕ COOKIES</h2>
            <p>Мы используем необходимые cookies для работы сайта. С вашего согласия мы также используем аналитические cookies, включая Яндекс Метрику, и рекламные cookies. Вы можете принять все cookies или выбрать категории в настройках.</p>
            <DocumentLinks city={city} />
          </div>
          <div className={styles.actions}>
            <button type="button" className={styles.primary}
              onClick={() => save({ analytics: true, advertising: true })}>Принять все</button>
            <button type="button" ref={bannerSettings} className={styles.settingsLink}
              aria-haspopup="dialog" onClick={openSettings}>Установки cookies</button>
            {showBanner && consent && (
              <button type="button" className={styles.settingsLink} onClick={() => {
                setShowBanner(false);
                setError('');
                opener.current?.focus({ preventScroll: true });
              }}>Закрыть</button>
            )}
          </div>
          {error && !draft && <p role="alert" className={styles.error}>{error}</p>}
        </aside>
      )}
      {bannerVisible && <div className={styles.spacer} aria-hidden="true" />}
      <Dialog open={Boolean(draft)} aria-labelledby="cookie-settings-heading" disableRestoreFocus
        onClose={() => closeSettings()} transitionDuration={0}
        slotProps={{ paper: { className: styles.dialog } }}>
        {draft && (
          <>
            <header className={styles.header}>
              <button type="button" className={styles.iconButton} onClick={() => closeSettings(true)}
                aria-label="Назад к плашке cookies">←</button>
              <h2 id="cookie-settings-heading">Установки Cookies</h2>
              <button type="button" className={styles.iconButton} onClick={() => closeSettings()}
                aria-label="Закрыть настройки cookies">×</button>
            </header>
            <div className={styles.content}>
              <p>Cookies для корректной работы сайта включены постоянно. Остальные можно настроить.</p>
              {categories.map((category) => (
                <CookieCategory key={category.id} category={category} draft={draft} setDraft={setDraft} />
              ))}
              <DocumentLinks city={city} />
            </div>
            <div className={styles.confirm}>
              {error && <p role="alert" className={styles.error}>{error}</p>}
              <button type="button" className={styles.primary} onClick={() => save(draft)}>Подтвердить</button>
            </div>
          </>
        )}
      </Dialog>
    </SettingsContext.Provider>
  );
}
