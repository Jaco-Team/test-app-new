import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import '@fontsource/roboto-condensed/500.css';
import { getViewportMode } from '@/storefront/shared/lib/layout/breakpoints';
import {
  CatalogPage,
  CatalogSection,
  CopyValue,
  Specimen,
  SpecimenGrid,
  useViewportWidth,
} from '@stories/shared/lib/storybook/catalog/Catalog';
import { SiteText, siteTextVariants } from './SiteText';
import './Typography.scss';

const defaultText = 'Роллы и пицца';
const faces = [
  [100, 'Thin'],
  [300, 'Light'],
  [400, 'Regular'],
  [500, 'Medium'],
  [700, 'Bold'],
  [900, 'Black'],
] as const;

const roles = [
  ['Заголовок страницы', 'Выгодные предложения', 'promotions'],
  ['Заголовок карты сайта', 'Карта сайта', 'sitemap'],
  [
    'Заголовок доставки',
    'Доставка роллов и пиццы в Тольятти',
    'homeDeliveryTitle',
  ],
  [
    'Основной текст',
    'Закажите роллы и пиццу с доставкой на дом или заберите заказ в кафе.',
    'homePreFooterText__content',
  ],
  ['Ссылка на раздел', 'О компании', 'SitemapRootLink'],
  ['Ссылка на страницу', 'Доставка и оплата', 'SitemapLink'],
  ['Название блюда', 'Морской сет', 'product'],
  ['Состав', 'Лосось, сливочный сыр, огурец, рис, нори', 'description'],
  ['Вес блюда', '1 120 г', 'weight'],
  ['Цена на кнопке', '1 490 ₽', 'price'],
  ['Цена со скидкой', '1 290 ₽', 'discount'],
  ['Старая цена', '1 490 ₽', 'previous'],
  ['Метка товара', 'Новинка', 'big'],
  ['Компактная метка', 'Хит', 'small'],
  ['Выбор города', 'Тольятти', 'city'],
] as const;

// Вызовы fonsNew с явными размерами вне именованных миксинов settings.scss.
const fixedSizes = [
  0.7, 0.75, 0.8, 0.825, 0.875, 0.9, 1, 1.0625, 1.2, 1.25, 1.3, 1.5, 1.7, 2,
];
const decimals = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });

function pixels(value: string) {
  return value === 'normal'
    ? 'авто'
    : decimals.format(parseFloat(value)) + ' px';
}

type Metrics = {
  size: string;
  weight: string;
  leading: string;
  family: string;
};

export function Typography() {
  const [text, setText] = useState(defaultText);
  const [query, setQuery] = useState('');
  const [weight, setWeight] = useState('');
  const [metrics, setMetrics] = useState<Record<string, Metrics>>({});
  const root = useRef<HTMLDivElement>(null);
  const width = useViewportWidth();
  const mobile = getViewportMode(width) === 'compact';
  const example = text.trim() || defaultText;

  useLayoutEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const next: Record<string, Metrics> = {};
      root.current
        ?.querySelectorAll<HTMLElement>('[data-specimen]')
        .forEach((element) => {
          const css = getComputedStyle(element);
          next[element.dataset.specimen!] = {
            size: pixels(css.fontSize),
            weight: css.fontWeight,
            leading: pixels(css.lineHeight),
            family: css.fontFamily.split(',')[0].replaceAll('"', ''),
          };
        });
      setMetrics(next);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [width]);

  const filter = query.trim().toLowerCase().replace('.', ',');
  const matches = siteTextVariants.filter(
    (name) =>
      (!weight || metrics[name]?.weight === weight) &&
      (name.toLowerCase().includes(filter) ||
        metrics[name]?.size.includes(filter))
  );

  function details(key: string) {
    const style = metrics[key];
    return (
      style &&
      [style.family, style.weight, style.size, 'строка ' + style.leading].join(
        ' · '
      )
    );
  }

  return (
    <CatalogPage
      title="Типографика"
      description="Шрифты, начертания и размеры текста на сайте. Измените ширину окна, чтобы увидеть, как меняются образцы и их параметры."
    >
      <div className="ds-type" ref={root}>
        <CatalogSection title="Гарнитуры">
          <div className="ds-type__editor">
            <label>
              <span>Текст образца</span>
              <input
                value={text}
                placeholder={defaultText}
                maxLength={70}
                onChange={(event) => setText(event.target.value)}
              />
            </label>
            <button type="button" onClick={() => setText(defaultText)}>
              Сбросить
            </button>
          </div>
          <div className="ds-type__families">
            <div className="ds-type__primary">
              <strong>Roboto</strong>
              <SiteText variant="font120_500" data-specimen="lead">
                {example}
              </SiteText>
              <span>{details('lead')}</span>
            </div>
            <div className="ds-type__condensed">
              <strong>Roboto Condensed</strong>
              <span data-specimen="condensed">{example}</span>
              <span>{details('condensed')}</span>
            </div>
          </div>
          <div className="ds-type__weights">
            {faces.map(([value, name]) => (
              <div key={value}>
                <span style={{ fontWeight: value }}>Аа</span>
                <span>
                  {value} · {name}
                </span>
              </div>
            ))}
          </div>
          <p className="ds-type__note">
            У Roboto шесть начертаний. Для веса 600 браузер выбирает ближайшее
            из подключённых. Roboto Condensed Medium (500) используется в метках
            товаров. Резервные шрифты основного текста — Helvetica Neue,
            Helvetica, Arial и системный шрифт без засечек.
          </p>
        </CatalogSection>

        <CatalogSection
          title="Текст в интерфейсе"
          description="Измените текст образца выше, чтобы проверить перенос длинного названия."
        >
          <div className="ds-type__roles">
            <SpecimenGrid>
              <Specimen title="Полное имя">
                <span
                  className="product"
                  style={{ maxWidth: '100%', overflowWrap: 'anywhere' }}
                >
                  {text === defaultText
                    ? 'Александра Константинопольская'
                    : example}
                </span>
              </Specimen>
              <Specimen title="Одна строка">
                <span
                  className="product"
                  style={{
                    maxWidth: 'min(100%, 14ch)',
                    overflow: 'hidden',
                    whiteSpace: 'nowrap',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {text === defaultText
                    ? 'Александра Константинопольская'
                    : example}
                </span>
              </Specimen>
              <Specimen title="Две строки в рекомендациях">
                <span
                  className="product"
                  style={{
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    maxWidth: 'min(100%, 14ch)',
                    overflowWrap: 'anywhere',
                    overflow: 'hidden',
                  }}
                >
                  {text === defaultText
                    ? 'Цезарь с курицей запечённый унаги'
                    : example}
                </span>
              </Specimen>
              <Specimen title="Подсказка и ошибка">
                <span className="description">Укажите квартиру или офис</span>
                <span className="description" style={{ color: '#cc0033' }}>
                  Проверьте номер дома
                </span>
              </Specimen>
              <Specimen title="До повторной отправки">
                <span
                  className="description"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  Запросить код через 00:45
                </span>
              </Specimen>
              <Specimen title="Скидка и сумма в рублях">
                <div>
                  <s className="previous">{'1\u00a0490\u00a0₽'}</s>{' '}
                  <span className="discount">{'1\u00a0290\u00a0₽'}</span>
                </div>
              </Specimen>
            </SpecimenGrid>
          </div>
        </CatalogSection>

        <CatalogSection
          title="Текст на сайте"
          description="Примеры из меню, корзины, карты сайта и формы выбора города. Под каждым образцом указаны шрифт, вес, размер и высота строки."
        >
          <div className="ds-type__roles">
            <SpecimenGrid>
              {roles.map(([title, sample, variant]) => {
                const className =
                  variant === 'sitemap'
                    ? mobile
                      ? 'SitemapTitleMobile'
                      : 'SitemapTitle'
                    : variant;
                return (
                  <Specimen
                    key={variant}
                    title={title}
                    description={details(variant)}
                  >
                    {variant === 'big' || variant === 'small' ? (
                      <span
                        className={
                          'badge container ' + (mobile ? 'mobile' : 'pc')
                        }
                      >
                        <span className={'box ' + variant}>
                          <span
                            className="MuiTypography-root"
                            data-specimen={variant}
                          >
                            {sample}
                          </span>
                        </span>
                      </span>
                    ) : (
                      <span className={className} data-specimen={variant}>
                        {sample}
                      </span>
                    )}
                  </Specimen>
                );
              })}
            </SpecimenGrid>
          </div>
        </CatalogSection>

        <CatalogSection
          title="Именованные стили"
          description="Варианты из styles/settings.scss. Цифры в названии относятся к макету. Рядом приведён размер, который браузер применяет сейчас."
        >
          <div className="ds-type__filters">
            <label>
              <span>Поиск стилей</span>
              <input
                type="search"
                value={query}
                placeholder="Название или размер в px"
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <label>
              <span>Вес шрифта</span>
              <select
                value={weight}
                onChange={(event) => setWeight(event.target.value)}
              >
                <option value="">Все</option>
                {[300, 400, 500, 600, 700].map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
            <span role="status">
              {matches.length} из {siteTextVariants.length}
            </span>
          </div>
          {!matches.length && (
            <div className="ds-type__empty">
              Стили не найдены
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setWeight('');
                }}
              >
                Сбросить фильтры
              </button>
            </div>
          )}
          <div className="ds-type__list">
            {siteTextVariants.map((name) => (
              <div
                className="ds-type__row"
                key={name}
                hidden={!matches.includes(name)}
              >
                <div>
                  <code>{name}</code>
                  <CopyValue value={name} />
                </div>
                <SiteText variant={name} data-specimen={name}>
                  {example}
                </SiteText>
                <span className="ds-type__info">{details(name)}</span>
              </div>
            ))}
          </div>
        </CatalogSection>

        <CatalogSection
          title="Размеры в rem"
          description="Значения, с которыми на сайте вызывают fonsNew напрямую. Для телефона задан минимум 13 px. От 668 до 800 px минимум составляет 12 px."
        >
          <div className="ds-type__sizes">
            {fixedSizes.map((size) => {
              const rem = size + 'rem';
              return (
                <div key={rem}>
                  <span
                    className="ds-type__rem"
                    style={{ '--sample-size': rem } as CSSProperties}
                    data-specimen={rem}
                  >
                    {example}
                  </span>
                  <div>
                    <code>{rem}</code>
                    <span>{metrics[rem]?.size}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </CatalogSection>
      </div>
    </CatalogPage>
  );
}
