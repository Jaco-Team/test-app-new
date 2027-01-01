import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, waitFor, within } from 'storybook/test';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { ModalAlert } from '@/storefront/shared/ui/alert/ModalAlert';
import { ProfileContent } from '@stories/widgets/profile/ui/ProfileContent';
import { useBasket } from '@stories/widgets/cart/model/useBasket';
import { cityCatalog } from '@stories/pages/home/model/storeCatalog';
import {
  newAddress,
  streets,
  type ProfileScenario,
  type ProfileSection,
} from '@stories/entities/profile/model/demo';
import { useDemoSession } from '@stories/entities/profile/model/useDemoSession';
import { CaseGallery } from '../CaseGallery';

type ProfileCase = {
  group: string;
  label: string;
  section: ProfileSection;
  scenario?: ProfileScenario;
  empty?: boolean;
  editor?: 'new' | 'filled' | 'edit';
  order?: number;
  hint?: string;
};

const account = { group: 'Профиль', section: 'profile' } as const;
const address = { group: 'Адреса', section: 'address' } as const;
const history = { group: 'История заказов', section: 'zakazy' } as const;
const active = {
  group: 'Этапы и получение',
  section: 'zakazy',
  order: 44128,
} as const;
const finished = {
  group: 'Повтор и оценка',
  section: 'zakazy',
  order: 44127,
} as const;
const promo = { group: 'Промокоды', section: 'promokody' } as const;

const cases: ProfileCase[] = [
  {
    ...account,
    label: 'Меню и выход',
    section: 'account',
    hint: 'На телефоне выход нужно подтвердить. На планшете и компьютере ссылка находится под таблицей адресов.',
  },
  {
    ...account,
    label: 'Личные данные',
    hint: 'Отредактируйте имя и почту, выберите день рождения или отключите рассылку.',
  },
  { ...account, label: 'Дата сохранена', scenario: 'birthday' },
  {
    ...account,
    label: 'Уведомление о безопасности',
    scenario: 'security-notice',
  },
  { ...address, label: 'Основной и дополнительный' },
  { ...address, label: 'Удаление последнего', scenario: 'last-address' },
  { ...address, label: 'Пустой список', empty: true },
  { ...address, label: 'Новый адрес', editor: 'new' },
  { ...address, label: 'Подъезд', editor: 'edit' },
  {
    ...address,
    label: 'Загрузка адресов',
    scenario: 'addresses-loading',
    editor: 'new',
  },
  {
    ...address,
    label: 'Ошибка загрузки адресов',
    scenario: 'addresses-error',
    editor: 'new',
  },
  {
    ...address,
    label: 'Ошибка проверки',
    scenario: 'address-verify',
    editor: 'filled',
  },
  {
    ...address,
    label: 'Другой номер дома',
    scenario: 'address-house',
    editor: 'filled',
  },
  {
    ...address,
    label: 'Отказ при добавлении',
    scenario: 'address-save',
    editor: 'filled',
  },
  {
    ...address,
    label: 'Отказ при изменении',
    scenario: 'address-save',
    editor: 'edit',
  },
  { ...history, label: 'Все статусы' },
  { ...history, label: 'Нет заказов', empty: true },
  { ...history, label: 'Загрузка заказов', scenario: 'orders-loading' },
  { ...history, label: 'Ошибка и повтор', scenario: 'orders-error' },
  { ...active, label: 'Принят' },
  { ...active, label: 'Ко времени', scenario: 'preorder' },
  { ...active, label: 'Платная доставка', scenario: 'paid-delivery' },
  { ...active, label: 'Опоздание курьера', scenario: 'late' },
  { ...active, label: 'Готовится в кафе', scenario: 'pickup-cooking' },
  { ...active, label: 'Самовывоз задержан', scenario: 'pickup-late' },
  { ...active, label: 'Можно забрать', scenario: 'pickup' },
  { ...active, label: 'Ошибка отмены', scenario: 'cancel-error' },
  { ...finished, label: 'Доставлен' },
  { ...finished, label: 'Отменён', order: 44025 },
  { ...finished, label: 'Оценка уже есть', scenario: 'reviewed' },
  { ...finished, label: 'Часть блюд недоступна', scenario: 'unavailable' },
  { ...promo, label: 'Один код' },
  { ...promo, label: 'Разные сроки', scenario: 'promos' },
  { ...promo, label: 'Нет кодов', empty: true },
  { ...promo, label: 'Отказ при активации', scenario: 'promo-error' },
];

const city = 'Тольятти';
function ProfileExample({ item }: { item: ProfileCase }) {
  const session = useDemoSession(
    city,
    true,
    undefined,
    item.empty,
    item.scenario
  );
  const [section, navigate] = useState(item.section);
  const basket = useBasket(cityCatalog(city).items, {}, city);
  const editor =
    item.editor === 'edit'
      ? session.addresses[0]
      : item.editor
        ? {
            ...newAddress(city),
            street: item.editor === 'filled' ? streets[city][2] : '',
          }
        : undefined;
  if (!session.user)
    return (
      <p className="ds-case-note" role="status">
        Вы вышли из профиля
      </p>
    );
  return (
    <div className="ds-case-preview">
      {basket.cart.count > 0 && (
        <p className="ds-case-note" role="status">
          В корзине{' '}
          {basket.cart.lines
            .map((line) => line.product.name + ' × ' + line.quantity)
            .join(', ')}
          . Итого {basket.cart.total.toLocaleString('ru-RU')} ₽.{' '}
          {basket.cart.promo && 'Промокод ' + basket.cart.promo}
        </p>
      )}
      <ProfileContent
        onlineMap={false}
        section={section}
        session={session}
        city={city}
        initialAddress={editor}
        initialOrder={item.order}
        onNavigate={(next) => navigate(next === 'home' ? 'account' : next)}
        onSignOut={() => navigate('account')}
        onApplyPromo={basket.applyPromo}
        onRepeatOrder={basket.repeatOrder}
      />
      {basket.notice && (
        <ModalAlert message={basket.notice} onClose={basket.dismissNotice} />
      )}
    </div>
  );
}

function ProfileGallery({ initial = 'Все статусы' }: { initial?: string }) {
  return (
    <CaseGallery
      inline
      title="Личный кабинет"
      examples={cases}
      initial={cases.find((item) => item.label === initial)}
      description="Выберите состояние для проверки. В редакторе адреса нажмите «Сохранить», чтобы увидеть отказ и повторить действие. Для предупреждения измените подъезд. Смена примера сбрасывает тестовую сессию."
    >
      {(item) => <ProfileExample item={item} />}
    </CaseGallery>
  );
}

const meta = {
  title: 'Дизайн-система/Личный кабинет',
  component: ProfileGallery,
  parameters: { layout: 'fullscreen' },
  tags: ['!autodocs'],
} satisfies Meta<typeof ProfileGallery>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Профиль, адреса и заказы' };
export const Mobile: Story = {
  name: 'Телефон',
  globals: responsiveStoryGlobals.Mobile,
  args: { initial: 'Меню и выход' },
};
export const Tablet: Story = {
  name: 'Планшет',
  globals: responsiveStoryGlobals.Tablet,
  args: { initial: 'Личные данные' },
};
export const Desktop: Story = {
  name: 'Компьютер',
  globals: responsiveStoryGlobals.Desktop,
};
export const PaidDelivery: Story = {
  name: 'Платная доставка',
  args: { initial: 'Платная доставка' },
  globals: responsiveStoryGlobals.Mobile,
  play: async ({ canvasElement, userEvent }) => {
    const panel = await within(canvasElement.ownerDocument.body).findByRole(
      'dialog'
    );
    const order = within(panel);
    await waitFor(() => expect(order.getByText('149 ₽')).toBeVisible());
    await expect(order.getByText(/1\s586 ₽/)).toBeVisible();
    const height = panel.offsetHeight;
    await userEvent.click(
      order.getByRole('button', { name: 'Показать адрес' })
    );
    await expect(panel.offsetHeight).toBe(height);
  },
};
export const Cooking: Story = {
  name: 'Самовывоз в приготовлении',
  args: { initial: 'Готовится в кафе' },
  globals: responsiveStoryGlobals.Tablet,
  play: async ({ canvasElement }) => {
    const panel = await within(canvasElement.ownerDocument.body).findByRole(
      'dialog'
    );
    await waitFor(() =>
      expect(within(panel).getByText('Будет готов до 19:30')).toBeVisible()
    );
    await expect(within(panel).queryByText('Доставка')).toBeNull();
  },
};
export const Delayed: Story = {
  name: 'Задержка самовывоза',
  args: { initial: 'Самовывоз задержан' },
  play: async ({ canvasElement }) => {
    const panel = await within(canvasElement.ownerDocument.body).findByRole(
      'dialog'
    );
    await waitFor(() =>
      expect(within(panel).getByText(/Ваш заказ задерживается/)).toBeVisible()
    );
    await expect(within(panel).queryByText('Доставка')).toBeNull();
  },
};
export const Promos: Story = {
  name: 'Выбор конкретного промокода',
  args: { initial: 'Разные сроки' },
  play: async ({ canvasElement, canvas, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    for (const term of ['1 день', '3 дня', '7 дней'])
      await expect(canvas.getByText(new RegExp(term))).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'ЖАКОМБО' }));
    await expect(await body.findByRole('alertdialog')).toHaveTextContent(
      'Промокод активирован'
    );
    await userEvent.click(
      body.getByRole('button', { name: 'Закрыть уведомление' })
    );
    await waitFor(() =>
      expect(canvas.getByRole('status')).toHaveTextContent('Промокод ЖАКОМБО')
    );
  },
};
export const LongPromos: Story = {
  name: 'Длинные условия на телефоне',
  globals: responsiveStoryGlobals.Mobile,
  args: { initial: 'Разные сроки' },
};

function addressFailure(initial: string, message: string): Story {
  return {
    name: initial,
    args: { initial },
    play: async ({ canvasElement, userEvent }) => {
      const body = within(canvasElement.ownerDocument.body);
      const dialog = within(await body.findByRole('dialog'));
      const save = dialog.getByRole('button', { name: 'Сохранить' });
      await userEvent.click(save);
      await expect(await body.findByRole('alertdialog')).toHaveTextContent(
        message
      );
      await userEvent.click(
        body.getByRole('button', { name: 'Закрыть уведомление' })
      );
      await waitFor(() => expect(save).toBeEnabled());
      await userEvent.click(save);
      await waitFor(() => expect(body.queryByRole('dialog')).toBeNull());
    },
  };
}

export const VerifyError: Story = {
  ...addressFailure('Ошибка проверки', 'не удаётся проверить адрес'),
};
export const WrongHouse: Story = {
  ...addressFailure('Другой номер дома', 'Найден другой номер дома'),
};
export const CreateError: Story = {
  ...addressFailure('Отказ при добавлении', 'Не удалось сохранить адрес'),
  globals: responsiveStoryGlobals.Mobile,
};
export const EditError: Story = {
  ...addressFailure('Отказ при изменении', 'Не удалось сохранить адрес'),
  globals: responsiveStoryGlobals.Tablet,
};
export const Entrance: Story = {
  name: 'Предупреждение о подъезде',
  args: { initial: 'Подъезд' },
  play: async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    const entrance = await body.findByLabelText('Подъезд');
    await userEvent.clear(entrance);
    await userEvent.type(entrance, '2');
    await userEvent.tab();
    await expect(await body.findByRole('alertdialog')).toHaveTextContent(
      'Дом найден'
    );
  },
};
