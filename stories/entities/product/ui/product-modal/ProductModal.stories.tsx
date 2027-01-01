import { productPrice } from '@/storefront/entities/product';
import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, waitFor, within } from 'storybook/test';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import {
  sampleGroups,
  sampleProduct,
  sampleProductForCdn,
} from '../../model/fixtures';
import { ProductModal } from './ProductModal';
import type { ProductModalProps } from '@/storefront/entities/product';

const set = sampleProduct('172');
const catalog = sampleGroups.flatMap((group) => group.items);
const recommendations = ['40', '33', '41'].map(sampleProduct);

function Example({
  product,
  isOpen,
  onClose,
  onQuantityChange,
  ...settings
}: ProductModalProps) {
  const [open, setOpen] = useState(isOpen);
  const [quantity, setQuantity] = useState(Number(product.count) || 0);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Открыть {product.name}
      </button>
      {open && (
        <ProductModal
          {...settings}
          catalog={catalog}
          product={{ ...product, count: String(quantity) }}
          isOpen
          onClose={() => {
            setOpen(false);
            onClose();
          }}
          onQuantityChange={(value) => {
            setQuantity(value);
            onQuantityChange(value);
          }}
        />
      )}
    </>
  );
}

const meta = {
  title: 'Сущности / Товар / Модалка',
  component: ProductModal,
  args: {
    isOpen: true,
    product: set,
    onClose: fn(),
    onQuantityChange: fn(),
  },
  render: (args) => <Example key={String(args.isOpen)} {...args} />,
} satisfies Meta<typeof ProductModal>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  name: 'Фото с CDN',
  args: { product: sampleProductForCdn('172'), heroMaxWidth: 350 },
};
export const LocalPhoto: Story = { name: 'Локальное фото' };
export const Closed: Story = { name: 'Закрыто', args: { isOpen: false } };
export const Mobile: Story = { globals: responsiveStoryGlobals.Mobile };
export const Tablet: Story = { globals: responsiveStoryGlobals.Tablet };
export const Desktop: Story = { globals: responsiveStoryGlobals.Desktop };

export const SetContents: Story = {
  name: 'Состав и вложенная карточка ролла',
  play: async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    const trigger = await body.findByRole('button', { name: '4 ролла' });
    await userEvent.click(trigger);
    const roll = set.rollsData![0];
    const open = await body.findByRole('button', {
      name: `Открыть ${roll.name}`,
    });
    await userEvent.click(open);
    const nested = within(await body.findByRole('dialog', { name: roll.name }));
    await expect(
      canvasElement.ownerDocument.querySelector('.story-product-dialog h1')
    ).toBeNull();
    await expect(
      canvasElement.ownerDocument.querySelectorAll('#modalCardItemMobile')
        .length
    ).toBeLessThanOrEqual(1);
    await userEvent.click(
      nested.getByRole('button', {
        name: `Добавить ${roll.name} в корзину за ${productPrice(sampleProduct(String(roll.id)).price)}`,
      })
    );
    await expect(nested.getByRole('status')).toHaveTextContent('1');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(open).toHaveFocus());
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(trigger).toHaveFocus());
    await userEvent.keyboard('{Enter}');
    await expect(
      await body.findByRole('button', { name: `Открыть ${roll.name}` })
    ).toBeVisible();
  },
};

// Фиксированная высота flex-ячейки может скрыть пересечение строк текста.
function textBounds(element: Element) {
  const range = element.ownerDocument.createRange();
  range.selectNodeContents(element);
  return range.getBoundingClientRect();
}

const seaSet: Story = {
  args: { product: sampleProduct('238') },
  play: async ({ canvasElement, args, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    const rolls = args.product.rollsData ?? [];
    await expect(rolls).toHaveLength(4);
    await userEvent.click(await body.findByRole('button', { name: '4 ролла' }));
    const last = await body.findByRole('button', {
      name: `Открыть ${rolls[3].name}`,
    });
    const list = last.closest<HTMLElement>('.List, .ItemModalCardMobileSet');
    if (!list) throw new Error('Не найден состав Морского сета');
    const rows = list.querySelectorAll<HTMLElement>('.SetItem');
    await expect(rows).toHaveLength(4);
    await list.ownerDocument.fonts.ready;

    // Сравниваем размеры в одном кадре, пока мобильное окно выезжает снизу.
    await waitFor(() => {
      rolls.forEach((roll, index) => {
        const row = rows[index];
        const item = within(row);
        const bounds = row.getBoundingClientRect();
        const title = textBounds(
          item.getByText(roll.name, { selector: '.itemDesc > .ItemName' })
        );
        const description = item.getByText(roll.description, {
          selector: '.itemDesc > .ItemDesk',
        });
        const text = textBounds(description);
        expect(title.height).toBeGreaterThan(0);
        expect(text.height).toBeGreaterThan(0);
        expect(title.top).toBeGreaterThanOrEqual(bounds.top - 1);
        expect(title.bottom).toBeLessThanOrEqual(text.top + 1);
        expect(text.bottom).toBeLessThanOrEqual(
          description.getBoundingClientRect().bottom + 1
        );
        expect(description.getBoundingClientRect().bottom).toBeLessThanOrEqual(
          bounds.bottom + 1
        );

        if (list.classList.contains('ItemModalCardMobileSet')) {
          const quantity = row.querySelector('.dop_text_set');
          if (!quantity)
            throw new Error(`У ролла «${roll.name}» нет количества и веса`);
          const details = textBounds(quantity);
          expect(title.bottom).toBeLessThanOrEqual(details.top + 1);
          expect(details.bottom).toBeLessThanOrEqual(text.top + 1);
        }

        // Квадрат под фото резервируется до загрузки изображения.
        const image = item.getByAltText(roll.name);
        const frame = image
          .closest('.ProductModal-roll-image')
          ?.getBoundingClientRect();
        const photo = image
          .closest('.ResponsiveImage')
          ?.getBoundingClientRect();
        if (!frame || !photo)
          throw new Error(`Не найдено место для фото «${roll.name}»`);
        expect(photo.width).toBeGreaterThan(0);
        expect(photo.height).toBeGreaterThanOrEqual(photo.width - 1);
        expect(photo.top).toBeGreaterThanOrEqual(
          Math.max(bounds.top, frame.top) - 1
        );
        expect(photo.bottom).toBeLessThanOrEqual(
          Math.min(bounds.bottom, frame.bottom) + 1
        );
      });
    });

    const clip = list.closest('.FirstItem, .ContainerSet') ?? list;
    try {
      list.scrollTop = list.scrollHeight;
      await waitFor(() => {
        const viewport = list.getBoundingClientRect();
        const container = clip.getBoundingClientRect();
        const visibleTop = Math.max(viewport.top, container.top);
        const visibleBottom = Math.min(viewport.bottom, container.bottom);
        if (list.scrollHeight > list.clientHeight)
          expect(list.scrollTop).toBeGreaterThan(0);
        for (const part of rows[3].querySelectorAll(
          '.ResponsiveImage, .itemDesc > .ItemName, .itemDesc > .ItemDesk'
        )) {
          const rect = part.getBoundingClientRect();
          expect(rect.top).toBeGreaterThanOrEqual(visibleTop - 1);
          expect(rect.bottom).toBeLessThanOrEqual(visibleBottom + 1);
        }
        expect(last).toBeEnabled();
      });
    } finally {
      list.scrollTop = 0;
    }
  },
};

export const SeaSetMobile: Story = {
  ...seaSet,
  name: 'Морской сет · телефон',
  globals: responsiveStoryGlobals.Mobile,
};
export const SeaSetTablet: Story = {
  ...seaSet,
  name: 'Морской сет · планшет',
  globals: responsiveStoryGlobals.Tablet,
};
export const SeaSetDesktop: Story = {
  ...seaSet,
  name: 'Морской сет · компьютер',
  globals: responsiveStoryGlobals.Desktop,
};

export const FoodValue: Story = {
  name: 'Пищевая ценность сета',
  globals: responsiveStoryGlobals.Mobile,
  play: async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      await body.findByRole('button', { name: 'Пищевая ценность' })
    );
    const portion = await body.findByRole('button', { name: 'на всё блюдо' });
    await userEvent.click(portion);
    await expect(portion).toHaveAttribute('aria-pressed', 'true');
    const calories = body.getAllByText('ккал');
    await expect(calories).toHaveLength(4);
    await expect(
      body.getByRole('link', { name: 'скачать в формате PDF' })
    ).toHaveAttribute('target', '_blank');
    const list = portion
      .closest('.ContainerModalCardMobileValue, .Table')
      ?.querySelector<HTMLElement>('.ItemModalCardMobileValue, .List');
    if (!list) throw new Error('Не найден список пищевой ценности');
    await expect(getComputedStyle(list).overflowY).toBe('auto');
    list.scrollTop = list.scrollHeight;
    await waitFor(() => {
      const last = calories[3].getBoundingClientRect();
      const viewport = list.getBoundingClientRect();
      expect(last.top).toBeGreaterThanOrEqual(viewport.top);
      expect(last.bottom).toBeLessThanOrEqual(viewport.bottom);
    });
    list.scrollTop = 0;
  },
};

export const RollNutrition: Story = {
  name: 'Каравелла — на 100 г и на всё блюдо',
  globals: responsiveStoryGlobals.Desktop,
  args: { product: sampleProduct('205') },
  play: async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    const open = await body.findByRole('button', { name: 'Пищевая ценность' });
    await userEvent.click(open);
    const kcal = await body.findByText('ккал');
    const header = kcal.closest('.itemValueRowMain');
    if (!header) throw new Error('Не найдена шапка таблицы БЖУ');
    const [name, energy] = header.children;
    await expect(name.getBoundingClientRect().height).toBeCloseTo(
      energy.getBoundingClientRect().height,
      0
    );
    for (const value of ['156', '6,9 г', '7,5 г', '15,4 г']) {
      await expect(body.getByText(value)).toBeInTheDocument();
    }
    await userEvent.click(body.getByRole('button', { name: 'на всё блюдо' }));
    for (const value of ['417', '18,4 г', '20,0 г', '41,1 г']) {
      await expect(body.getByText(value)).toBeInTheDocument();
    }
    await userEvent.click(
      body.queryByRole('button', { name: 'Закрыть таблицу' }) ?? open
    );
    await userEvent.click(open);
    await expect(
      await body.findByRole('button', { name: 'на всё блюдо' })
    ).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(body.getByRole('button', { name: 'на 100 г' }));
    await expect(body.getByText('156')).toBeInTheDocument();
  },
};

export const Pizza: Story = {
  name: 'Пицца и пояснение к размеру',
  args: { product: sampleProduct('135') },
  play: async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      await body.findByRole('button', { name: 'Пищевая ценность' })
    );
    await expect(await body.findByText(/Размер заготовки/)).toBeInTheDocument();
  },
};

export const CaravellaRecommendations: Story = {
  name: 'Каравелла с рекомендациями',
  args: { product: { ...sampleProduct('205'), count: '1' } },
  play: async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    const dialog = within(
      await body.findByRole('dialog', { name: 'Каравелла' })
    );
    const [first, second] = dialog.getAllByRole('button', {
      name: /^Открыть блюдо/,
    });
    await expect(first).toHaveAccessibleName(
      'Открыть блюдо «Мачете запечённый унаги»'
    );
    await expect(second).toHaveAccessibleName(
      'Открыть блюдо «Цезарь с курицей жареный»'
    );
    const image = within(first).getByRole('img').closest('.ResponsiveImage');
    await expect(image).toHaveStyle({ backgroundColor: 'rgba(0, 0, 0, 0)' });
    await userEvent.click(
      dialog.getByRole('button', {
        name: /Добавить «Мачете запечённый унаги» в корзину за/,
      })
    );
    await expect(image).toHaveStyle({ backgroundColor: 'rgba(0, 0, 0, 0)' });
    await userEvent.click(
      dialog.getByRole('button', {
        name: 'Уменьшить количество «Мачете запечённый унаги»',
      })
    );
    await userEvent.click(
      dialog.getByRole('button', { name: 'Уменьшить количество Каравелла' })
    );
    await expect(dialog.queryByText('С этим блюдом заказывают')).toBeNull();
    await userEvent.click(
      dialog.getByRole('button', {
        name: /^Добавить Каравелла в корзину за [\d\s]+ ₽$/,
      })
    );
    await expect(dialog.getByText('С этим блюдом заказывают')).toBeVisible();
  },
};

export const Related: Story = {
  name: 'Дополнительные блюда',
  args: { product: { ...set, count: '1' }, recommendations },
  play: async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      await body.findByRole('button', {
        name: /Добавить «Сёрфинг» в корзину за/,
      })
    );
    await userEvent.click(
      body.getByRole('button', { name: 'Уменьшить количество «Сёрфинг»' })
    );
    await waitFor(() =>
      expect(
        body.getByRole('button', { name: /Добавить «Сёрфинг» в корзину за/ })
      ).toBeVisible()
    );
    await userEvent.click(
      body.getByRole('button', { name: 'Открыть блюдо «Сёрфинг»' })
    );
    await waitFor(() =>
      expect(body.getByRole('dialog', { name: 'Сёрфинг' })).toBeVisible()
    );
  },
};
