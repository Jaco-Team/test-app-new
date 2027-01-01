import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, waitFor, within } from 'storybook/test';
import { useHomeMobileLayout } from '@/storefront/shared/lib/useHomeMobileLayout';
import { homeFixture } from '@stories/pages/home/model/fixtures';
import { cartSummary, type Counts } from '@stories/widgets/cart/model/summary';
import { ProductModal } from '@stories/entities/product/ui/product-modal/ProductModal';
import { Recommendations } from '@stories/entities/product/ui/product-modal/Recommendations';
import {
  CatalogPage,
  CatalogSection,
} from '@stories/shared/lib/storybook/catalog/Catalog';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import './RecommendationSamples.scss';

const items = homeFixture.groups.flatMap((group) => group.items);
const dishId = '205';

function RecommendationGallery({
  initialCounts = {},
}: {
  initialCounts?: Counts;
}) {
  const mobile = useHomeMobileLayout();
  const [counts, setCounts] = useState<Counts>({
    [dishId]: 1,
    ...initialCounts,
  });
  const [selectedId, setSelectedId] = useState<string>();
  const { catalog, sauces } = cartSummary(items, counts);
  const byId = new Map(catalog.map((product) => [product.id, product]));
  const dish = byId.get(dishId)!;
  const selected = selectedId && byId.get(selectedId);
  const products = (ids: string[]) =>
    ids
      .flatMap((id) => {
        const item = byId.get(id);
        return item ? [item] : [];
      })
      .slice(0, mobile ? 6 : 8);
  const onChange = (id: string, value: number) =>
    setCounts((current) => ({ ...current, [id]: value }));
  const actions = { onChange, onSelect: setSelectedId };

  return (
    <CatalogPage
      title="Рекомендации"
      description="Листайте ленту за фото или название. Нажмите на фото, чтобы открыть блюдо, или на цену, чтобы добавить его в корзину. Количество обновится во всех лентах, а уведомление исчезнет через три секунды или при следующем нажатии."
    >
      <CatalogSection
        title="В карточке блюда"
        description={`Так выглядит лента после добавления ролла «${dish.name}» в корзину.`}
        actions={
          <a
            className="ds-recommendations-link"
            href="./?path=/story/сущности-товар-модалка--caravella-recommendations"
            target="_top"
          >
            Открыть карточку ↗
          </a>
        }
      >
        <Recommendations
          products={products(dish.recommendationIds ?? [])}
          {...actions}
        />
      </CatalogSection>
      <CatalogSection
        title="В корзине"
        description="Соусы и приправы зависят от состава заказа. В подборке можно изменить количество добавленных блюд."
        actions={
          <a
            className="ds-recommendations-link"
            href="./?path=/story/страницы-главная--basket-recommendations"
            target="_top"
          >
            Открыть корзину ↗
          </a>
        }
      >
        <Recommendations
          variant="cart"
          title="Добавим соусы и приправы?"
          products={sauces.map((line) => line.product)}
          {...actions}
        />
        <Recommendations
          variant="cart"
          title="Подобрали для вас"
          products={products(homeFixture.cartRecommendationIds)}
          {...actions}
        />
      </CatalogSection>
      {selected && (
        <ProductModal
          isOpen
          product={selected}
          catalog={catalog}
          onClose={() => setSelectedId(undefined)}
          onQuantityChange={(value) => onChange(selected.id, value)}
          onProductQuantityChange={onChange}
        />
      )}
    </CatalogPage>
  );
}

const meta = {
  title: 'Дизайн-система / Рекомендации',
  component: RecommendationGallery,
  parameters: { layout: 'fullscreen' },
  tags: ['!autodocs'],
} satisfies Meta<typeof RecommendationGallery>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Все ленты' };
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

export const InCart: Story = {
  name: 'Счётчик и лимит',
  args: { initialCounts: { '201': 1, '59': 99, '83': 2 } },
  play: async ({ canvas, userEvent }) => {
    const plus = canvas.getByRole('button', {
      name: 'Добавить «Цезарь с курицей жареный» в корзину',
    });
    await expect(plus).toBeDisabled();
    await userEvent.click(
      canvas.getByRole('button', {
        name: 'Уменьшить количество «Цезарь с курицей жареный»',
      })
    );
    await expect(plus).toBeEnabled();
    await userEvent.click(plus);
    await expect(plus).toBeDisabled();
  },
};

export const Interaction: Story = {
  name: 'Добавление и просмотр блюда',
  play: async ({ canvas, canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    const [dish, cart] = canvas.getAllByRole('group', {
      name: 'Картофель фри',
    });
    const add = /Добавить «Картофель фри» в корзину за/;
    const minus = 'Уменьшить количество «Картофель фри»';
    await expect(canvas.getByRole('group', { name: 'Васаби' })).toBeVisible();
    await expect(dish).toHaveStyle({ backgroundColor: 'rgb(255, 255, 255)' });
    within(cart).getByRole('button', { name: add }).focus();
    await userEvent.keyboard('{Enter}');
    await expect(
      within(cart).getByRole('button', {
        name: 'Добавить «Картофель фри» в корзину',
      })
    ).toHaveFocus();
    await expect(dish).toHaveAttribute('data-selected', 'true');
    await expect(within(dish).getByText('1')).toBeVisible();
    await userEvent.click(
      within(dish).getByRole('button', { name: /Открыть блюдо/ })
    );
    const dialog = within(
      await body.findByRole('dialog', { name: 'Картофель фри' })
    );
    await userEvent.click(
      dialog.getByRole('button', { name: 'Увеличить количество Картофель фри' })
    );
    await userEvent.click(dialog.getByRole('button', { name: 'Закрыть' }));
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull());
    await expect(within(cart).getByText('2')).toBeVisible();
    await userEvent.click(within(dish).getByRole('button', { name: minus }));
    within(cart).getByRole('button', { name: minus }).focus();
    await userEvent.keyboard('{Enter}');
    await expect(within(cart).getByRole('button', { name: add })).toHaveFocus();
    await expect(within(dish).getByRole('button', { name: add })).toBeVisible();
    await expect(cart).toHaveAttribute('data-selected', 'false');
  },
};

export const Feedback: Story = {
  name: 'Плашка после добавления',
  play: async ({ canvas, canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    const dish = within(
      canvas.getAllByRole('group', { name: 'Картофель фри' })[0]
    );
    const notice = 'Готово! Товар добавлен в корзину';
    await userEvent.click(dish.getByRole('button', { name: /Добавить .* за/ }));
    const first = await body.findByText(notice);
    await expect(first).toBeVisible();
    await userEvent.click(
      dish.getByRole('button', { name: 'Добавить «Картофель фри» в корзину' })
    );
    await expect(first).not.toBeInTheDocument();
    await expect(await body.findByText(notice)).toBeVisible();
    await userEvent.click(
      canvas.getByRole('heading', { name: 'Рекомендации' })
    );
    await expect(body.queryByText(notice)).toBeNull();
    await userEvent.click(
      dish.getByRole('button', { name: 'Добавить «Картофель фри» в корзину' })
    );
  },
};

export const Scroll: Story = {
  name: 'Защита от нажатия после прокрутки',
  globals: responsiveStoryGlobals.Mobile,
  play: async ({ canvas, canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    const item = canvas.getAllByRole('group', { name: 'Картофель фри' })[0];
    const open = within(item).getByRole('button', { name: /Открыть блюдо/ });
    const add = within(item).getByRole('button', { name: /Добавить .* за/ });
    const list = item.parentElement!;
    list.dispatchEvent(new Event('scroll'));
    open.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 })
    );
    add.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 })
    );
    await expect(body.queryByRole('dialog')).toBeNull();
    await expect(item).toHaveAttribute('data-selected', 'false');
    add.focus();
    await userEvent.keyboard('{Enter}');
    await expect(item).toHaveAttribute('data-selected', 'true');
  },
};
