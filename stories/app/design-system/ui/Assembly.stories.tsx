import { useLayoutEffect, useRef, useState } from 'react';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, waitFor } from 'storybook/test';
import {
  sampleGroups,
  sampleProduct,
} from '@stories/entities/product/model/fixtures';
import {
  CatalogCard,
  ProductListFrame,
} from '@stories/entities/product/ui/product-card/ItemHome';
import {
  CatalogPage,
  useViewportWidth,
} from '@stories/shared/lib/storybook/catalog/Catalog';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import './Assembly.scss';

const products = ['172', '33', '135'].map(sampleProduct);
const catalog = sampleGroups.flatMap((group) => group.items);
const parts = [
  {
    title: 'Вся карточка',
    component: 'CatalogCard',
    selector: '.ItemHomePc',
    story: 'сущности-товар-карточка--local-photo',
  },
  {
    title: 'Фото',
    component: 'ResponsiveImage',
    selector: '.ResponsiveImage',
    story: 'общие-элементы-адаптивное-изображение--loaded',
  },
  {
    title: 'Метки',
    component: 'ProductBadges',
    selector: '.badgecontainer',
    story: 'сущности-товар-тег--hit',
  },
  {
    title: 'Название и состав',
    component: 'ProductSummary',
    selector: '.CardNameItem, .dop_text, .desc_text',
    story: 'сущности-товар-цена-и-количество--summary',
  },
  {
    title: 'Цена и счётчик',
    component: 'ProductAction',
    selector: '.containerBTN, .containerBTNMobile',
    story: 'сущности-товар-цена-и-количество--price',
  },
];

function Assembly() {
  const [product, setProduct] = useState(products[0]);
  const [count, setCount] = useState(0);
  const [part, setPart] = useState(parts[0]);
  const preview = useRef<HTMLDivElement>(null);
  const [area, setArea] = useState<DOMRect>();
  const width = useViewportWidth();

  // Измеряем узлы действующей карточки после изменения товара, количества или ширины.
  useLayoutEffect(() => {
    const parent = preview.current!;
    const nodes = [...parent.querySelectorAll(part.selector)];
    const update = () => {
      const origin = parent.getBoundingClientRect();
      const bounds = nodes
        .map((node) => node.getBoundingClientRect())
        .filter((r) => r.width && r.height);
      if (!bounds.length) {
        setArea(undefined);
        return;
      }
      const left = Math.min(...bounds.map((r) => r.left));
      const top = Math.min(...bounds.map((r) => r.top));
      setArea(
        new DOMRect(
          left - origin.left,
          top - origin.top,
          Math.max(...bounds.map((r) => r.right)) - left,
          Math.max(...bounds.map((r) => r.bottom)) - top
        )
      );
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(parent);
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [product, count, part, width]);

  return (
    <CatalogPage
      title="Сборка карточки"
      description="Выберите часть карточки, чтобы подсветить её и узнать размер. Нажмите на фото, чтобы открыть блюдо, или на цену, чтобы добавить его в корзину примера."
    >
      <div className="ds-assembly">
        <div className="ds-assembly__panel">
          <div className="ds-assembly__toolbar">
            <label>
              Товар
              <select
                value={product.id}
                onChange={(event) => {
                  setProduct(
                    products.find((item) => item.id === event.target.value)!
                  );
                  setCount(0);
                }}
              >
                {products.map((item) => (
                  <option value={item.id} key={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => {
                setCount(0);
                setPart(parts[0]);
              }}
            >
              Сбросить
            </button>
          </div>
          <div ref={preview} className="ds-assembly__preview">
            <ProductListFrame className="ds-assembly__frame">
              {(mobile) => (
                <CatalogCard
                  key={product.id}
                  {...product}
                  mobile={mobile}
                  count={String(count)}
                  onQuantityChange={setCount}
                  relations={{ catalog }}
                />
              )}
            </ProductListFrame>
            {area && part !== parts[0] && (
              <span
                className="ds-assembly__highlight"
                aria-hidden="true"
                style={{
                  left: area.x,
                  top: area.y,
                  width: area.width,
                  height: area.height,
                }}
              />
            )}
          </div>
        </div>
        <div className="ds-assembly__parts">
          <h2>Компоненты</h2>
          {parts.map((entry) => (
            <button
              key={entry.component}
              type="button"
              aria-pressed={part === entry}
              onClick={() => setPart(entry)}
            >
              {entry.title}
              <code>{entry.component}</code>
            </button>
          ))}
          <div className="ds-assembly__detail">
            <strong>{part.title}</strong>
            <output>
              {area
                ? Math.round(area.width) +
                  ' × ' +
                  Math.round(area.height) +
                  ' px'
                : 'У товара нет меток'}
            </output>
            <a href={'./?path=/story/' + part.story} target="_top">
              Открыть в Storybook ↗
            </a>
          </div>
        </div>
      </div>
    </CatalogPage>
  );
}

const meta = {
  title: 'Дизайн-система / Сборка карточки',
  component: Assembly,
  parameters: { layout: 'fullscreen' },
  tags: ['!autodocs'],
} satisfies Meta<typeof Assembly>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Карточка по частям' };
export const Mobile: Story = {
  name: 'Телефон',
  globals: responsiveStoryGlobals.Mobile,
};
export const Tablet: Story = {
  name: 'Планшет',
  globals: responsiveStoryGlobals.Tablet,
};
export const Desktop: Story = {
  name: 'Компьютер',
  globals: responsiveStoryGlobals.Desktop,
};

export const Actions: Story = {
  name: 'Изменение товара и количества',
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole('button', { name: /Метки ProductBadges/ })
    );
    await userEvent.selectOptions(
      canvas.getByRole('combobox', { name: 'Товар' }),
      '33'
    );
    await expect(await canvas.findByText('У товара нет меток')).toBeVisible();
    await userEvent.click(
      canvas.getByRole('button', { name: /Цена и счётчик/ })
    );
    await userEvent.click(
      canvas.getByRole('button', {
        name: /^Добавить Закат в корзину за [\d\s]+ ₽$/,
      })
    );
    await expect(
      canvas.getByRole('status', { name: 'В корзине Закат' })
    ).toHaveTextContent('1');
    await waitFor(() => expect(canvas.getByText(/× .* px/)).toBeVisible());
    await userEvent.click(canvas.getByRole('button', { name: 'Сбросить' }));
    await expect(
      canvas.getByRole('button', {
        name: /^Добавить Закат в корзину за [\d\s]+ ₽$/,
      })
    ).toBeVisible();
  },
};
