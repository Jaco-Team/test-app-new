import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, waitFor, within } from 'storybook/test';
import {
  promotions,
  comboPromotion,
} from '@stories/widgets/promotions/model/fixtures';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { allergensUrl } from '@stories/shared/lib/storybook/siteLinks';
import { FooterCookie } from '@/storefront/shared/ui/footer-cookie/FooterCookie';
import { AkciiPagePC } from './AkciiPagePC';

const meta = {
  title: 'Страницы / Акции',
  component: AkciiPagePC,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  args: { city: 'Тольятти' },
} satisfies Meta<typeof AkciiPagePC>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    await expect(canvas.getAllByRole('article')).toHaveLength(6);
    for (const { title, slug } of promotions) {
      await expect(
        canvas.getByRole('heading', { level: 2, name: title })
      ).toBeVisible();
      await expect(canvas.getByRole('link', { name: title })).toHaveAttribute(
        'href',
        `/togliatti/akcii/${slug}`
      );
    }
  },
};
export const ArrowUp: Story = {
  name: 'Ссылка наверх',
  args: { showScrollTop: true },
};
export const Cookie: Story = {
  name: 'Уведомление о cookie',
  render: (args) => (
    <AkciiPagePC {...args} footer={<FooterCookie cityName="togliatti" />} />
  ),
};
export const Mobile: Story = { globals: responsiveStoryGlobals.Mobile };
export const Tablet: Story = { globals: responsiveStoryGlobals.Tablet };
export const Desktop: Story = { globals: responsiveStoryGlobals.Desktop };
export const DetailMobile: Story = {
  name: 'Отдельная акция — телефон',
  globals: responsiveStoryGlobals.Mobile,
  args: { slug: comboPromotion.slug },
};
export const DetailTablet: Story = {
  name: 'Отдельная акция — планшет',
  globals: responsiveStoryGlobals.Tablet,
  args: { slug: comboPromotion.slug },
};
export const DetailDesktop: Story = {
  name: 'Отдельная акция — компьютер',
  globals: responsiveStoryGlobals.Desktop,
  args: { slug: comboPromotion.slug },
};
export const SelectOffer: Story = {
  name: 'Переход к акции, состав и возврат',
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole('link', { name: comboPromotion.title })
    );
    await expect(
      canvas.getByRole('heading', { level: 1, name: comboPromotion.title })
    ).toBeVisible();
    await expect(
      canvas.getByRole('heading', { level: 2, name: 'Состав' })
    ).toBeVisible();
    await userEvent.click(
      canvas.getByRole('button', { name: 'Применить промокод МАМБО' })
    );
    await expect(canvas.getByText('Промокод активирован')).toBeVisible();
    await expect(
      canvas.getByLabelText('В корзине Атлантида сет')
    ).toHaveTextContent('1');
    await userEvent.click(
      canvas.getByRole('button', { name: 'Увеличить количество Пепперони' })
    );
    await userEvent.click(canvas.getByRole('link', { name: 'Все акции' }));
    const first = within(canvas.getAllByRole('article')[0]);
    await expect(first.getByLabelText('В корзине Пепперони')).toHaveTextContent(
      '2'
    );
  },
};
export const OpenProduct: Story = {
  name: 'Карточка блюда из акции',
  args: { slug: comboPromotion.slug },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const opener = canvas.getByRole('button', {
      name: 'Открыть Атлантида сет',
    });
    await userEvent.click(opener);
    const body = within(canvasElement.ownerDocument.body);
    const dialog = within(
      await body.findByRole('dialog', { name: 'Атлантида сет' })
    );
    await userEvent.click(
      dialog.getByRole('button', {
        name: /^Добавить Атлантида сет в корзину за [\d\s]+ ₽$/,
      })
    );
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(opener).toHaveFocus());
    await expect(
      canvas.getByLabelText('В корзине Атлантида сет')
    ).toHaveTextContent('1');
  },
};

const pizzaNutrition: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    const combo = canvas
      .getByRole('heading', { name: comboPromotion.title })
      .closest('article');
    if (!combo) throw new Error('Не найдена акция МАМБО');
    await userEvent.click(
      within(combo).getByRole('button', { name: 'Открыть Пепперони' })
    );
    const pizza = within(
      await body.findByRole('dialog', { name: 'Пепперони' })
    );
    await userEvent.click(
      pizza.getByRole('button', { name: 'Пищевая ценность' })
    );

    const per100 = await body.findByRole('button', { name: 'на 100 г' });
    const pdf = body.getByRole('link', { name: 'скачать в формате PDF' });
    await expect(pdf).toHaveAttribute('href', allergensUrl);
    await expect(pdf).toHaveAttribute('target', '_blank');
    await expect(pdf.parentElement).toHaveTextContent(
      /Полное описание состава .*возможных аллергенов можно/
    );
    await waitFor(() => {
      expect(pdf).toBeVisible();
      expect(body.getByText(/Размер заготовки/)).toBeVisible();
      expect(pdf.getBoundingClientRect().height).toBeGreaterThan(0);
      expect(pdf.getBoundingClientRect().bottom).toBeLessThan(
        per100.getBoundingClientRect().top
      );
    });
    await expect(per100).toHaveAttribute('aria-pressed', 'true');
    await expect(body.getByText('232')).toBeVisible();
    await userEvent.click(body.getByRole('button', { name: 'на всё блюдо' }));
    for (const value of ['1 485', '64,0 г', '55,0 г', '184,3 г']) {
      await expect(body.getByText(value)).toBeVisible();
    }
    const carbs = canvasElement.ownerDocument.createRange();
    carbs.selectNodeContents(body.getByText('184,3 г'));
    // У числа и единицы измерения могут быть отдельные прямоугольники на одной строке.
    const lines = new Set(
      Array.from(carbs.getClientRects(), (rect) => Math.round(rect.top))
    );
    await expect(lines.size).toBe(1);
    const label = body.getByText('углеводы').getBoundingClientRect();
    await expect(carbs.getBoundingClientRect().left).toBeGreaterThan(
      label.right
    );
    await userEvent.click(per100);
    await expect(body.getByText('232')).toBeVisible();
  },
};

export const PizzaNutritionMobile: Story = {
  ...pizzaNutrition,
  name: 'БЖУ Пепперони из МАМБО · телефон',
  globals: responsiveStoryGlobals.Mobile,
};
export const PizzaNutritionTablet: Story = {
  ...pizzaNutrition,
  name: 'БЖУ Пепперони из МАМБО · планшет',
  globals: responsiveStoryGlobals.Tablet,
};
export const PizzaNutritionDesktop: Story = {
  ...pizzaNutrition,
  name: 'БЖУ Пепперони из МАМБО · компьютер',
  globals: responsiveStoryGlobals.Desktop,
};

export const Empty: Story = {
  name: 'Нет доступных акций',
  args: { promotions: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent(
      'Сейчас нет акций.'
    );
    await expect(canvas.queryByRole('article')).toBeNull();
  },
};

export const Samara: Story = {
  name: 'Акции Самары',
  args: { city: 'Самара' },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole('article')).toHaveLength(7);
    await expect(
      canvas.getByRole('link', { name: 'Вкусная паста по выгодной цене!' })
    ).toHaveAttribute('href', '/samara/akcii/3_pasty');
    await expect(canvas.getByText('всего за 2113 ₽:')).toBeInTheDocument();
  },
};

export const Pasta: Story = {
  name: 'Промокод на выбранные блюда в Самаре',
  args: { city: 'Самара', slug: '3_pasty' },
  play: async ({ canvas, userEvent }) => {
    const apply = () =>
      canvas.getByRole('button', { name: 'Применить промокод ПАСТАЖАКО' });
    await userEvent.click(apply());
    await expect(
      canvas.getByText('Не удалось применить промокод')
    ).toBeVisible();
    await userEvent.click(
      canvas.getByRole('button', {
        name: /^Добавить Паста с курицей в корзину за [\d\s]+ ₽$/,
      })
    );
    await userEvent.click(apply());
    await expect(canvas.getByText('Промокод активирован')).toBeVisible();
    await expect(
      canvas.getByLabelText('В корзине Паста с курицей')
    ).toHaveTextContent('1');
    await expect(
      canvas.getAllByRole('button', { name: /^Добавить/ })
    ).toHaveLength(2);
  },
};
