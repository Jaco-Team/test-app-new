import { useLayoutEffect, useRef, useState } from 'react';
import {
  CatalogSection,
  useViewportWidth,
} from '@stories/shared/lib/storybook/catalog/Catalog';
import { Field } from '@stories/shared/ui/text-input/Field';
import { CitySample } from '../navigation/CitySample';
import { Recommendations } from '@stories/entities/product/ui/product-modal/Recommendations';
import { useHomeMobileLayout } from '@/site/shared/lib/useHomeMobileLayout';
import type { ProductItem } from '@stories/entities/product/ui/product-card/model/types';
import '../RecommendationSamples.scss';
import './Measurements.scss';

const radius = (css: CSSStyleDeclaration) =>
  css.borderRadius || css.borderTopLeftRadius;
const size = (element: HTMLElement) =>
  element.offsetWidth + ' × ' + element.offsetHeight + ' px';
function describe(
  node: HTMLElement,
  element = node,
  backdrop?: HTMLElement | null
) {
  const style = getComputedStyle(node);
  const target = node.querySelector<HTMLElement>(
    'button, input, [role=menuitemradio]'
  );
  const fields = [
    ['Размер', size(node)],
    ['Скругление', radius(style)],
    ['Контур', style.borderTop],
    ['Отступы', getComputedStyle(element).padding],
    ['Тень', style.boxShadow === 'none' ? 'Нет' : style.boxShadow],
  ];
  if (backdrop)
    fields.push(['Подложка', getComputedStyle(backdrop).backgroundColor]);
  if (target) {
    fields.push(['Область нажатия', size(target)]);
    if (
      target.classList.contains('RecommendationModalCardMobileCounterButton')
    ) {
      const circle = getComputedStyle(target, '::before');
      fields.push(['Видимый круг', circle.width + ' × ' + circle.height]);
    }
  }
  return fields;
}

type Readings = Record<string, string[][]>;
export function Measurements({
  product,
  onOpen,
  onCount,
}: {
  product: ProductItem;
  onOpen: () => void;
  onCount: (id: string, count: number) => void;
}) {
  const width = useViewportWidth();
  const mobile = useHomeMobileLayout();
  const [city, setCity] = useState('Тольятти');
  const root = useRef<HTMLDivElement>(null);
  const [readings, setReadings] = useState<Readings>({});

  useLayoutEffect(() => {
    const preview = root.current!;
    function measure(reset = false) {
      const data: Readings = {};
      const card = preview.querySelector<HTMLElement>(
        '.RecommendationModalCardMobileItem'
      );
      const field = preview.querySelector<HTMLElement>(
        '.MuiOutlinedInput-root'
      );
      if (field) {
        const input = field.querySelector('input')!;
        const outline = getComputedStyle(field.querySelector('fieldset')!);
        data['Поле'] = describe(field, input).map((row) =>
          row[0] === 'Контур' ? [row[0], outline.borderTop] : row
        );
      }
      if (card) {
        data['Карточка'] = describe(card);
        const counter = card.querySelector<HTMLElement>(
          '.RecommendationModalCardMobileCounter'
        );
        if (counter) data['Счётчик'] = describe(counter);
      }
      for (const [label, selector] of [
        ['Меню', '#chooseCityModal'],
        ['Диалог', '.story-product-dialog'],
        [
          mobile ? 'Нижняя панель' : 'Выбор города',
          '.home-city:not(#chooseCityModal)',
        ],
        ['Корзина', '.story-cart'],
      ]) {
        const modal = document.querySelector(selector);
        const paper = modal?.querySelector<HTMLElement>('.MuiPaper-root');
        if (paper)
          data[label] = describe(
            paper,
            paper.querySelector<HTMLElement>('.MuiDialogContent-root, ul') ??
              paper,
            modal?.querySelector('.MuiBackdrop-root')
          );
      }
      setReadings((previous) => (reset ? data : { ...previous, ...data }));
    }
    // MUI монтирует открытые окна в портале вне образца. После закрытия оставляем последние замеры.
    measure(true);
    const observer = new MutationObserver((changes) => {
      if (
        changes.some(
          (change) =>
            !preview.contains(change.target) || change.target === preview
        )
      )
        measure();
    });
    observer.observe(document.body, { childList: true, subtree: false });
    const timer = window.setTimeout(measure, 350);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, [width, mobile, product.count]);

  return (
    <CatalogSection
      title="Размеры, контуры и тени"
      description="Откройте список, карточку или окно выше и закройте его. Замеры останутся для сравнения до изменения ширины экрана."
    >
      <div className="ds-measurements" ref={root}>
        <Field field="name" initialValue="Анна" />
        <CitySample city={city} onSelect={setCity} />
        <Recommendations
          title="Карточка в ленте"
          products={[product]}
          onChange={onCount}
          onSelect={onOpen}
        />
      </div>
      <div className="ds-grid">
        {Object.entries(readings).map(([name, values]) => (
          <article className="ds-measure" key={name}>
            <h3>{name}</h3>
            <dl>
              {values.map(([key, value]) => (
                <div key={key}>
                  <dt>{key}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </article>
        ))}
      </div>
    </CatalogSection>
  );
}
