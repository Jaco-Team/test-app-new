import { useState, type ComponentProps } from 'react';
import HeaderSnowfall from '@/storefront/shared/ui/winter/HeaderSnowfall';
import { navigate } from '@storybook/addon-links';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, waitFor, within } from 'storybook/test';
import { authScenarios } from '@stories/features/auth/model/authDemo';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { comboBanner } from '@stories/widgets/home/ui/banner-list/banners';
import { homeFixture } from '../model/fixtures';
import { HomePage } from './HomePage';

const snowSettings = {
  shape: 'mixed',
  intensity: 10,
  density: 10,
  speed: 2,
  size: 3,
  direction: 0,
};

const targets = {
  promotions: 'promotions',
  about: 'about',
  contacts: 'contacts',
  docs: 'documents',
};

const meta = {
  title: 'Страницы / Главная',
  component: HomePage,
  argTypes: {
    authScenario: {
      control: 'select',
      options: authScenarios,
      name: 'Сценарий входа',
    },
  },
  parameters: { layout: 'fullscreen' },
  render: (args) => (
    <HomePage
      {...args}
      snowfall={
        window.matchMedia('(prefers-reduced-motion: no-preference)')
          .matches && <HeaderSnowfall settings={snowSettings} />
      }
    />
  ),
  args: {
    ...homeFixture,
    onNavigate: (target) => {
      navigate({ storyId: `витрина-сайт--${targets[target]}` });
    },
  },
} satisfies Meta<typeof HomePage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  name: 'Главная',
  args: { rememberAuth: true },
  play: async ({ canvas }) => {
    const first = within(
      canvas.getByRole('article', { name: 'Новогодний сет' })
    ).getByRole('img') as HTMLImageElement;
    await waitFor(
      () => {
        expect(first.naturalWidth).toBeGreaterThan(0);
        expect(first.closest('[data-image-state]')).toHaveAttribute(
          'data-image-state',
          'loaded'
        );
      },
      { timeout: 3000 }
    );
  },
};
export const Mobile: Story = { globals: responsiveStoryGlobals.Mobile };
export const Tablet: Story = { globals: responsiveStoryGlobals.Tablet };
export const Desktop: Story = { globals: responsiveStoryGlobals.Desktop };
export const Cookie: Story = {
  name: 'Уведомление о cookie',
  args: { showCookie: true },
};
export const WithBasket: Story = {
  name: 'Товары в корзине',
  args: { initialCounts: { '172': 1, '33': 2 } },
};
export const BasketOpen: Story = {
  name: 'Открытая корзина',
  args: { initialCounts: { '172': 1, '33': 2 }, initialBasket: 'summary' },
};
export const BasketRecommendations: Story = {
  name: 'Счётчик в рекомендациях корзины',
  globals: responsiveStoryGlobals.Desktop,
  args: { initialCounts: { '172': 1 }, initialBasket: 'summary' },
  play: async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    const basket = within(await body.findByRole('dialog', { name: 'Корзина' }));
    await expect(
      basket.queryByRole('button', { name: 'Открыть блюдо «Атлантида сет»' })
    ).toBeNull();
    const add = /Добавить «Картофель фри» в корзину за/;
    await userEvent.click(basket.getByRole('button', { name: add }));
    await userEvent.click(
      basket.getByRole('button', {
        name: 'Уменьшить количество «Картофель фри»',
      })
    );
    await expect(basket.getByRole('button', { name: add })).toBeVisible();
  },
};
export const Checkout: Story = {
  name: 'Оформление заказа',
  args: { initialCounts: { '172': 1, '33': 2 }, initialBasket: 'checkout' },
};
export const FirstVisit: Story = {
  name: 'Подтверждение города',
  args: { showCityConfirmation: true },
};
export const Vk: Story = {
  name: 'Приглашение ВКонтакте',
  args: { showVk: true },
};
export const Combo: Story = {
  name: 'Набор по промокоду',
  args: { banners: [comboBanner] },
};
export const PromoCheckout: Story = {
  name: 'Промокод из баннера в корзине',
  globals: responsiveStoryGlobals.Desktop,
  args: { banners: [comboBanner] },
  play: async ({ canvasElement, canvas, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      canvas.getByRole('button', { name: comboBanner.title })
    );
    const banner = within(
      await body.findByRole('dialog', { name: comboBanner.title })
    );
    await userEvent.click(
      banner.getByRole('button', { name: 'Воспользоваться акцией' })
    );
    await userEvent.click(
      await canvas.findByRole('button', {
        name: /^Корзина, количество 2, сумма 2\s?053/,
      })
    );
    const cart = within(await body.findByRole('dialog', { name: 'Корзина' }));
    await expect(cart.getByLabelText('Сумма заказа')).toHaveTextContent(
      /2\s?053 ₽/
    );
    await expect(cart.getByText('Атлантида сет')).toBeInTheDocument();
    await expect(cart.getByText('Пепперони')).toBeInTheDocument();
    await userEvent.click(
      cart.getByRole('button', { name: 'Убрать промокод' })
    );
    await expect(cart.getByLabelText('Сумма заказа')).toHaveTextContent(
      /2\s?158 ₽/
    );
  },
};

export const Delivery: Story = {
  name: 'Доставка и возврат к редактированию',
  globals: responsiveStoryGlobals.Mobile,
  args: {
    initialCounts: { '135': 1 },
    initialBasket: 'checkout',
    initialAuth: true,
  },
  play: async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      await body.findByRole('button', { name: 'Выберите адрес' })
    );
    await userEvent.click(await body.findByText('Работа'));
    await userEvent.click(
      await body.findByRole('button', { name: /Способ оплаты|СБП на сайте/ })
    );
    await userEvent.click(await body.findByText('Картой на сайте'));
    await userEvent.click(
      await body.findByRole('button', { name: 'Проверить заказ' })
    );
    const review = within(
      await body.findByRole('dialog', { name: 'Состав заказа' })
    );
    await expect(review.getByText('Пепперони')).toBeInTheDocument();
    await expect(
      review.getByRole('button', { name: 'Подтвердить заказ' })
    ).toBeEnabled();
    await userEvent.click(
      review.getByRole('button', { name: 'Изменить заказ' })
    );
    await expect(
      await body.findByRole('button', { name: /Работа/ })
    ).toBeInTheDocument();
    await expect(
      body.getByRole('button', { name: 'Картой на сайте' })
    ).toBeInTheDocument();
  },
};

export const Loading: Story = {
  name: 'Загрузка меню',
  args: { status: 'loading', groups: [] },
};
export const Empty: Story = {
  name: 'Пустой каталог',
  args: { page: { page_h: '  ', content: '' }, banners: [], groups: [] },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('heading', { level: 1 })).toBeNull();
    await expect(canvas.getByRole('status')).toHaveTextContent(
      'пока нет доступных блюд'
    );
  },
};

function RetryExample(props: ComponentProps<typeof HomePage>) {
  const [failed, setFailed] = useState(true);
  return (
    <HomePage
      {...props}
      status={failed ? 'error' : 'ready'}
      onRetry={() => setFailed(false)}
    />
  );
}

export const Retry: Story = {
  name: 'Ошибка загрузки',
  render: (args) => <RetryExample {...args} />,
};

export const ChooseProduct: Story = {
  name: 'Выбор блюда и пересчёт корзины',
  globals: responsiveStoryGlobals.Tablet,
  play: async ({ canvas, canvasElement, userEvent, step }) => {
    const body = within(canvasElement.ownerDocument.body);
    const open = canvas.getByRole('button', { name: 'Открыть Закат' });

    await step('Открыть именно «Закат» и добавить одну порцию', async () => {
      await userEvent.click(open);
      const dialog = within(await body.findByRole('dialog', { name: 'Закат' }));
      await waitFor(() => expect(dialog.getByText('389 ₽')).toBeVisible());
      await userEvent.click(
        dialog.getByRole('button', {
          name: /^Добавить Закат в корзину за [\d\s]+ ₽$/,
        })
      );
      await userEvent.keyboard('{Escape}');
      await waitFor(() => expect(open).toHaveFocus());
    });

    await step(
      'Синхронизировать рекомендацию с её карточкой в каталоге',
      async () => {
        await userEvent.click(open);
        const dialog = within(
          await body.findByRole('dialog', { name: 'Закат' })
        );
        await userEvent.click(
          await dialog.findByRole('button', {
            name: /Добавить «Филадельфия с креветкой» в корзину за/,
          })
        );
        const counter = dialog.getByRole('group', {
          name: 'Количество блюда «Филадельфия с креветкой» в корзине',
        });
        await expect(counter).toHaveTextContent('1');
        await userEvent.click(
          within(counter).getByRole('button', {
            name: 'Добавить «Филадельфия с креветкой» в корзину',
          })
        );
        await expect(counter).toHaveTextContent('2');
        await userEvent.keyboard('{Escape}');
        await waitFor(() => expect(open).toHaveFocus());
        const card = within(
          canvas.getByRole('article', { name: 'Филадельфия с креветкой' })
        );
        await expect(card.getByRole('status')).toHaveTextContent('2');
        const minus = card.getByRole('button', {
          name: 'Уменьшить количество Филадельфия с креветкой',
        });
        await userEvent.click(minus);
        await userEvent.click(minus);
      }
    );

    await step('Изменить количество на карточке и в корзине', async () => {
      await userEvent.click(
        canvas.getByRole('button', { name: 'Увеличить количество Закат' })
      );
      await userEvent.click(
        canvas.getByRole('button', {
          name: /^Корзина, количество 2, сумма 778/,
        })
      );
      const basket = within(
        await body.findByRole('dialog', { name: 'Корзина' })
      );
      await userEvent.click(
        basket.getByRole('button', { name: 'Уменьшить количество Закат' })
      );
      await expect(basket.getByLabelText('Сумма заказа')).toHaveTextContent(
        '389 ₽'
      );
      await userEvent.click(
        basket.getByRole('button', { name: 'Уменьшить количество Закат' })
      );
      await waitFor(() => expect(basket.getByText(/Пока пусто/)).toBeVisible());
      await userEvent.keyboard('{Escape}');
      await waitFor(() => expect(body.queryByRole('dialog')).toBeNull());
      await expect(
        canvas.getByRole('button', {
          name: /^Добавить Закат в корзину за [\d\s]+ ₽$/,
        })
      ).toBeVisible();
    });
  },
};

export const Utensils: Story = {
  name: 'Приборы без блюд',
  globals: responsiveStoryGlobals.Mobile,
  play: async ({ canvasElement, canvas, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      canvas.getByRole('button', {
        name: /^Добавить Палочки в корзину за [\d\s]+ ₽$/,
      })
    );
    const notice = await body.findByRole('alertdialog', {
      name: 'Приборы положены только к блюдам',
    });
    await userEvent.click(
      within(notice).getByRole('button', { name: 'Закрыть уведомление' })
    );
    await expect(
      canvas.getByRole('button', {
        name: /^Добавить Палочки в корзину за [\d\s]+ ₽$/,
      })
    ).toBeInTheDocument();
  },
};

export const FilterProducts: Story = {
  name: 'Фильтр и сброс',
  globals: responsiveStoryGlobals.Mobile,
  play: async ({ canvas, canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    const choose = async (name: string) => {
      const open = canvas.queryByRole('button', { name: /^Фильтры/ });
      if (open) await userEvent.click(open);
      const filter = open
        ? within(await body.findByRole('dialog', { name: 'Фильтры' }))
        : canvas;
      await userEvent.click(filter.getByRole('button', { name }));
    };
    await choose('Хит');
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull());
    await expect(canvas.queryByRole('article', { name: 'Закат' })).toBeNull();
    await expect(
      canvas.getByRole('article', { name: 'Филадельфия' })
    ).toBeVisible();
    await choose('Сбросить фильтр Хит');
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull());
    await expect(canvas.getByRole('article', { name: 'Закат' })).toBeVisible();
  },
};
