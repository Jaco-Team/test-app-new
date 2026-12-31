import { useState } from 'react';
import { sanitizeHtml } from '@/utils/sanitizeHtml';
import { winterThemeEnabled, winterLogoSrc } from '@/modules/winterPreview/winterTheme';
import styles from '@/pages/index.module.scss';
import './CitySelection.scss';

const FALLBACK_PAGE = {
  page_h: 'Выберите город доставки',
  content:
    '<p>Мы доставляем роллы и пиццу в Самаре и Тольятти. Выберите город, чтобы увидеть актуальное меню, цены, акции и условия доставки.</p>',
};

const cities = [
  {
    name: 'Тольятти',
    href: '/togliatti',
    description: 'Открыть меню и условия доставки в Тольятти',
  },
  {
    name: 'Самара',
    href: '/samara',
    description: 'Открыть меню и условия доставки в Самаре',
  },
];


interface CityProps {
  page?: { page_h?: string; content?: string };
  showCookie?: boolean;
  onSelect: (name: string) => void;
  onPolicy: () => void;
}

// Разметка pages/index.jsx. Выбор города живёт в истории и не затрагивает сохранённый город посетителя.
export function CitySelection({ page, showCookie = true, onSelect, onPolicy }: CityProps) {
  const [showCookieNotice, setNotice] = useState(showCookie);
  const heading = page?.page_h?.trim() || FALLBACK_PAGE.page_h;
  const content = page?.content?.trim() || FALLBACK_PAGE.content;
  return (
    <div className="story-city-selection">
      <main
        className={`${styles.page} ${
          showCookieNotice ? styles.pageWithCookieNotice : ''
        } `}
      >
        <section
          className={styles.panel}
          aria-labelledby="city-selection-title"
        >
          <img
            className={styles.logo}
            src={winterThemeEnabled ? winterLogoSrc : '/Jaco-Logo-PC.png'}
            width={250}
            height={winterThemeEnabled ? 72 : 60}
            fetchPriority="high"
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
              <a
                className={styles.cityLink}
                href={city.href}
                key={city.href}
                onClick={(event) => { event.preventDefault(); onSelect(city.name); }}
              >
                <span className={styles.cityName}>{city.name}</span>
                <span className={styles.cityDescription}>
                  {city.description}
                </span>
                <span className={styles.arrow} aria-hidden="true">
                  →
                </span>
              </a>
            ))}
          </nav>
        </section>
      </main>

      {showCookieNotice ? (
        <aside
          className={`${styles.cookieNotice}`}
          aria-label="Информация об использовании cookie"
          data-testid="cookie-notice"
        >
          <p>
            Мы <a href="/togliatti/politika-legal" onClick={(event) => { event.preventDefault(); onPolicy(); }}>используем</a> файлы
            «Cookie» и метрическую систему «Яндекс.Метрика» для сбора и анализа
            информации о производительности и использовании сайта. Продолжая
            пользоваться сайтом, вы соглашаетесь на размещение файлов «Cookie» и
            обработку данных метрических систем.
          </p>
          <button type="button" onClick={() => setNotice(false)}>
            Согласен
          </button>
        </aside>
      ) : null}
    </div>
  );
}
