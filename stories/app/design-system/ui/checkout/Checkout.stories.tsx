import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, waitFor, within } from 'storybook/test';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { useHomeMobileLayout } from '@/storefront/shared/lib/useHomeMobileLayout';
import { initialCheckout } from '@stories/features/checkout/ui/home-fields/CheckoutFields';
import { CaseGallery } from '../CaseGallery';
import {
  BasketExample,
  delivery,
  pickup,
  zones,
  type BasketCase,
} from './BasketExample';

const card = { ...delivery, payment: 'Картой на сайте' };
const cases: BasketCase[] = [
  { group: 'Получение и оплата', label: 'Выбор адреса и оплаты' },
  { group: 'Получение и оплата', label: 'Самовывоз', fields: pickup },
  {
    group: 'Получение и оплата',
    label: 'Предвыбор СБП',
    fields: { ...delivery, payment: '' },
  },
  { group: 'Получение и оплата', label: 'Гость', guest: true },
  {
    group: 'Чек и сдача',
    label: 'Почта для чека',
    initialStep: 'email',
    email: '',
    fields: card,
  },
  {
    group: 'Чек и сдача',
    label: 'Сохранённая почта',
    initialStep: 'email',
    fields: card,
  },
  {
    group: 'Чек и сдача',
    label: 'Ошибка в адресе почты',
    initialStep: 'email',
    email: 'anna@',
    fields: card,
  },
  { group: 'Чек и сдача', label: 'Без сдачи', fields: delivery },
  {
    group: 'Чек и сдача',
    label: 'Сдача с 1 000 ₽',
    fields: { ...delivery, change: '1000' },
  },
  {
    group: 'Чек и сдача',
    label: 'Недостаточно наличных',
    fields: { ...delivery, change: '500' },
  },
  {
    group: 'Адрес и доставка',
    label: 'Новый адрес',
    fieldPreview: { popup: 'new-address' },
  },
  {
    group: 'Адрес и доставка',
    label: 'Платная доставка',
    fields: delivery,
    deliveryZones: zones,
  },
  {
    group: 'Адрес и доставка',
    label: 'Бесплатно от 1 000 ₽',
    counts: { '135': 2 },
    fields: delivery,
    deliveryZones: zones,
  },
  {
    group: 'Адрес и доставка',
    label: 'Не найдены координаты',
    fields: {
      ...delivery,
      addressId: 3,
      address: 'г. Тольятти, ул. Ленина, 90',
    },
    deliveryZones: zones,
  },
  {
    group: 'Дата и время',
    label: 'Открытый список',
    fields: delivery,
    fieldPreview: { popup: 'schedule' },
  },
  {
    group: 'Дата и время',
    label: 'Сохранённый интервал',
    fields: { ...delivery, time: 'Завтра к 12:00 - 12:30' },
    fieldPreview: { popup: 'schedule' },
  },
  {
    group: 'Дата и время',
    label: 'Нет доступных дат',
    fields: delivery,
    fieldPreview: { popup: 'schedule', state: 'empty' },
  },
  {
    group: 'Дата и время',
    label: 'День без интервалов',
    fields: delivery,
    fieldPreview: { popup: 'schedule', state: 'no-slots' },
  },
  {
    group: 'Дата и время',
    label: 'Ошибка загрузки времени',
    fields: delivery,
    fieldPreview: { popup: 'schedule', state: 'error' },
  },
  {
    group: 'Проверка заказа',
    label: 'Доставка и промокод',
    fields: delivery,
    initialStep: 'review',
    promo: 'МАМБО',
    counts: { '135': 1, '172': 1 },
  },
  {
    group: 'Проверка заказа',
    label: 'Кафе на карте',
    fields: pickup,
    initialStep: 'review',
  },
  {
    group: 'Проверка заказа',
    label: 'Загрузка карты',
    fields: delivery,
    initialStep: 'review',
    reviewState: 'waiting-map',
  },
  {
    group: 'Проверка заказа',
    label: 'Прошло 10 минут',
    fields: delivery,
    initialStep: 'review',
    reviewState: 'expired',
  },
  {
    group: 'Проверка заказа',
    label: 'Сегодня после 21:35',
    fields: delivery,
    initialStep: 'review',
    reviewState: 'cutoff',
  },
  {
    group: 'Проверка заказа',
    label: 'Отправка',
    fields: delivery,
    initialStep: 'review',
    reviewState: 'pending',
  },
  {
    group: 'Проверка заказа',
    label: 'Отказ',
    fields: delivery,
    initialStep: 'review',
    reviewState: 'rejected',
  },
  {
    group: 'Проверка заказа',
    label: 'Успех',
    fields: delivery,
    initialStep: 'review',
    reviewState: 'success',
  },
];

const maps: BasketCase[] = [
  {
    group: 'Выбор кафе на карте',
    label: 'Без выбора',
    fields: { ...pickup, cafe: '' },
    fieldPreview: { popup: 'pickup-map' },
  },
  {
    group: 'Выбор кафе на карте',
    label: 'Выбранное кафе',
    fields: pickup,
    fieldPreview: { popup: 'pickup-map' },
  },
  {
    group: 'Выбор кафе на карте',
    label: 'Загрузка',
    fields: pickup,
    fieldPreview: { popup: 'pickup-map', state: 'loading' },
  },
  {
    group: 'Выбор кафе на карте',
    label: 'Повтор загрузки кафе',
    fields: pickup,
    fieldPreview: { popup: 'pickup-map', state: 'error' },
  },
];

function Checkout({ initial }: { initial?: string }) {
  const mobile = useHomeMobileLayout();
  const examples = mobile ? [...cases, ...maps] : cases;
  return (
    <CaseGallery
      title="Оформление"
      examples={examples}
      initial={examples.find((item) => item.label === initial)}
      description="В платной зоне выберите адрес «Работа», чтобы пересчитать доставку. В поиске введите «ул.» для выбора из нескольких адресов. На телефоне кафе можно выбрать на схеме. Заказы и оплата имитируются локально."
    >
      {(example, close) => (
        <BasketExample
          example={{
            initialStep: 'checkout',
            fields: initialCheckout,
            ...example,
          }}
          close={close}
        />
      )}
    </CaseGallery>
  );
}

const meta = {
  title: 'Дизайн-система/Оформление',
  component: Checkout,
  parameters: { layout: 'fullscreen' },
  tags: ['!autodocs'],
} satisfies Meta<typeof Checkout>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Поля и проверка заказа' };
export const Mobile: Story = {
  name: 'Телефон',
  globals: responsiveStoryGlobals.Mobile,
  args: { initial: 'Доставка и промокод' },
};
export const Tablet: Story = {
  name: 'Планшет',
  globals: responsiveStoryGlobals.Tablet,
  args: { initial: 'Самовывоз' },
};
export const Desktop: Story = {
  name: 'Компьютер',
  globals: responsiveStoryGlobals.Desktop,
  args: { initial: 'Сохранённая почта' },
};
export const Review: Story = {
  name: 'Возврат к редактированию',
  globals: responsiveStoryGlobals.Mobile,
  args: { initial: 'Доставка и промокод' },
  play: async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    const review = await body.findByRole('dialog', { name: 'Состав заказа' });
    await expect(review).toHaveClass('MuiDrawer-paper');
    await expect(review).toHaveTextContent('Применили промокод МАМБО');
    await userEvent.click(
      within(review).getByRole('button', { name: 'Изменить заказ' })
    );
    await expect(await body.findByLabelText('Самовывоз')).not.toBeChecked();
  },
};
export const Map: Story = {
  name: 'Выбор кафе на карте',
  globals: responsiveStoryGlobals.Mobile,
  args: { initial: 'Повтор загрузки кафе' },
  play: async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      await body.findByRole('button', { name: 'Повторить' })
    );
    await userEvent.click(
      await body.findByRole('button', { name: 'Цветной 1' })
    );
    await userEvent.click(body.getByRole('button', { name: 'Заберу здесь' }));
    await expect(
      await body.findByRole('button', { name: 'Цветной 1' })
    ).toBeVisible();
  },
};
export const Delivery: Story = {
  name: 'Пересчёт по адресу',
  globals: responsiveStoryGlobals.Tablet,
  args: { initial: 'Платная доставка' },
  play: async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(await body.findByLabelText('Сумма заказа')).toHaveTextContent(
      '808 ₽'
    );
    await userEvent.click(await body.findByRole('button', { name: /Дом/ }));
    await userEvent.click(
      await body.findByRole('menuitem', { name: /Революционная/ })
    );
    await waitFor(() =>
      expect(body.getByLabelText('Сумма заказа')).toHaveTextContent('659 ₽')
    );
  },
};
export const Schedule: Story = {
  name: 'Ошибка и повтор запроса времени',
  args: { initial: 'Ошибка загрузки времени' },
  play: async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      await body.findByRole('button', { name: 'Выбрать' })
    ).toBeDisabled();
    await userEvent.click(body.getByRole('button', { name: 'Повторить' }));
    const wheel = await body.findByRole('listbox', { name: 'Дата' });
    wheel.focus();
    await userEvent.keyboard('{ArrowDown}');
    await expect(body.getByRole('button', { name: 'Выбрать' })).toBeEnabled();
  },
};
export const CardOrder: Story = {
  name: 'Проверка заказа и локальная оплата картой',
  globals: responsiveStoryGlobals.Tablet,
  args: { initial: 'Сохранённая почта' },
  play: async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      await body.findByRole('button', { name: 'Сохранить' })
    );
    await userEvent.click(
      await body.findByRole('button', { name: 'Подтвердить заказ' })
    );
    const payment = within(
      await body.findByRole(
        'dialog',
        { name: 'Оплата заказа' },
        { timeout: 2400 }
      )
    );
    await userEvent.click(
      await payment.findByRole(
        'button',
        { name: 'Подтвердить оплату' },
        { timeout: 3200 }
      )
    );
    await waitFor(
      () =>
        expect(payment.getByRole('status')).toHaveTextContent(
          'Оплата подтверждена'
        ),
      { timeout: 2200 }
    );
  },
};
