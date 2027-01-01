import type { MouseEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { sanitizeHtml } from '@/storefront/shared/lib/sanitizeHtml';
import {
  winterThemeEnabled,
  winterLogoSrc,
} from '@/storefront/shared/ui/winter/winterTheme';
import styles from './CitySelectionContent.module.scss';

const FALLBACK_PAGE = {
  page_h: 'Выберите город доставки',
  content:
    '<p>Мы доставляем роллы и пиццу в Самаре и Тольятти. Выберите город, чтобы увидеть актуальное меню, цены, акции и условия доставки.</p>',
};

export const cities = [
  {
    name: 'Тольятти',
    link: 'togliatti',
    href: '/togliatti',
    goal: 'click_mainpage_tlt',
    description: 'Открыть меню и условия доставки в Тольятти',
  },
  {
    name: 'Самара',
    link: 'samara',
    href: '/samara',
    goal: 'click_mainpage_smr',
    description: 'Открыть меню и условия доставки в Самаре',
  },
] as const;

interface CitySelectionContentProps {
  page?: { page_h?: string; content?: string };
  showCookieNotice: boolean;
  onAccept: () => void;
  onSelect: (
    city: (typeof cities)[number],
    event: MouseEvent<HTMLAnchorElement>
  ) => void;
  onPolicy?: (event: MouseEvent<HTMLAnchorElement>) => void;
  urlSuffix?: string;
  fontClassName?: string;
}

export function CitySelectionContent({
  page,
  showCookieNotice,
  onAccept,
  onSelect,
  onPolicy,
  urlSuffix = '',
  fontClassName = '',
}: CitySelectionContentProps) {
  const heading = String(page?.page_h ?? '').trim() || FALLBACK_PAGE.page_h;
  const content = String(page?.content ?? '').trim() || FALLBACK_PAGE.content;

  return (
    <>
      <main
        className={`${styles.page} ${
          showCookieNotice ? styles.pageWithCookieNotice : ''
        } ${fontClassName}`}
      >
        <section
          className={styles.panel}
          aria-labelledby="city-selection-title"
        >
          <Image
            className={styles.logo}
            src={winterThemeEnabled ? winterLogoSrc : '/Jaco-Logo-PC.png'}
            width={250}
            height={winterThemeEnabled ? 72 : 60}
            preload
            alt="Жако"
          />

          <div className={styles.intro}>
            <p className={styles.eyebrow}>Доставка роллов и пиццы</p>
            <h1 id="city-selection-title">{heading}</h1>
            <div
              className={styles.description}
              data-testid="city-selection-description"
              dangerouslySetInnerHTML={{ __html: sanitizeHtml(content) }}
            />
          </div>

          <nav className={styles.cityList} aria-label="Выбор города">
            {cities.map((city) => (
              <Link
                className={styles.cityLink}
                href={`${city.href}${urlSuffix}`}
                key={city.href}
                onClick={(event) => onSelect(city, event)}
              >
                <span className={styles.cityName}>{city.name}</span>
                <span className={styles.cityDescription}>
                  {city.description}
                </span>
                <span className={styles.arrow} aria-hidden="true">
                  →
                </span>
              </Link>
            ))}
          </nav>
        </section>
      </main>

      {showCookieNotice ? (
        <aside
          className={`${styles.cookieNotice} ${fontClassName}`}
          aria-label="Информация об использовании cookie"
          data-testid="cookie-notice"
        >
          <p>
            Мы{' '}
            <Link href="/togliatti/politika-legal" onClick={onPolicy}>
              используем
            </Link>{' '}
            файлы «Cookie» и метрическую систему «Яндекс.Метрика» для сбора и
            анализа информации о производительности и использовании сайта.
            Продолжая пользоваться сайтом, вы соглашаетесь на размещение файлов
            «Cookie» и обработку данных метрических систем.
          </p>
          <button type="button" onClick={onAccept}>
            Согласен
          </button>
        </aside>
      ) : null}
    </>
  );
}
