import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, waitFor, within } from 'storybook/test';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { Storefront } from '@stories/app/storefront/ui/Storefront';
import { CaseGallery } from '../CaseGallery';
import { BasketExample, delivery, pickup, type BasketCase } from './BasketExample';

const restored = { ...delivery, payment: 'Картой на сайте', time: 'Завтра к 12:00 - 12:30' };
const bundle = { '172': 1, '135': 1 };
const cases: BasketCase[] = [
  { group: 'Состав заказа', label: 'Пустая корзина', counts: {} },
  { group: 'Состав заказа', label: 'Гость', guest: true },
  { group: 'Состав заказа', label: 'Одна позиция' },
  { group: 'Состав заказа', label: 'Две позиции', counts: bundle },
  { group: 'Состав заказа', label: 'Пять позиций', counts: { '135': 3, '33': 2 } },
  { group: 'Приборы и добавки', label: 'Без приборов', counts: { '33': 1 } },
  { group: 'Приборы и добавки', label: 'Палочки и вилка', counts: { '33': 1, '17': 1, '237': 1 } },
  { group: 'Приборы и добавки', label: 'Максимум приборов', counts: { '33': 1, '17': 2, '237': 2 } },
  { group: 'Приборы и добавки', label: 'Напоминание', initialStep: 'extras', counts: { '33': 1 }, fields: delivery },
  { group: 'Промокод', label: 'Ввод', promoPreview: 'typing' },
  { group: 'Промокод', label: 'Проверка', promoPreview: 'checking' },
  { group: 'Промокод', label: 'Отказ', promoPreview: 'invalid' },
  { group: 'Промокод', label: 'Ошибка сети', promoPreview: 'offline' },
  { group: 'Промокод', label: 'Другой день', promoPreview: 'weekday' },
  { group: 'Промокод', label: 'Не хватает суммы', promoPreview: 'minimum' },
  { group: 'Промокод', label: 'Только доставка', fields: pickup, promoPreview: 'pickup', counts: bundle },
  { group: 'Скидки', label: 'Заблокированная строка', promo: 'ПОДАРОК' },
  { group: 'Скидки', label: 'Набор', counts: bundle, promo: 'МАМБО' },
  { group: 'Скидки', label: 'Скидка на позицию', counts: bundle, promo: 'СЕТ' },
  { group: 'Скидки', label: 'Скидка на категорию', counts: { '33': 2, '135': 1 }, promo: 'РОЛЛЫ' },
  { group: 'Скидки', label: 'Скидка на заказ', counts: bundle, promo: 'ДОСТАВКА' },
  { group: 'Восстановление', label: 'Заказ и адрес', counts: bundle, fields: restored, initialStep: 'checkout' },
  { group: 'Восстановление', label: 'Истёк срок хранения', counts: bundle, fields: restored, expired: true, initialStep: 'checkout' },
];

function Cart({ initial }: { initial?: string }) {
  return <CaseGallery title="Корзина" examples={cases} initial={cases.find(item => item.label === initial)}
    description="Выберите состав заказа. Раскройте информацию об аллергенах, измените количество или введите промокод МАМБО и нажмите Enter. В сценариях скидок попробуйте убрать товар из набора.">
    {(example, close) => <BasketExample example={example} close={close} />}
  </CaseGallery>;
}

const meta = {
  title: 'Дизайн-система/Корзина',
  component: Cart,
  parameters: { layout: 'fullscreen' },
  tags: ['!autodocs'],
} satisfies Meta<typeof Cart>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Состав, приборы и промокоды' };
export const Mobile: Story = { name: 'Телефон', globals: responsiveStoryGlobals.Mobile, args: { initial: 'Две позиции' } };
export const Tablet: Story = { name: 'Планшет', globals: responsiveStoryGlobals.Tablet, args: { initial: 'Напоминание' } };
export const Desktop: Story = { name: 'Компьютер', globals: responsiveStoryGlobals.Desktop, args: { initial: 'Пять позиций' } };
export const Direct: Story = {
  name: 'Страница корзины до 1200 px', globals: responsiveStoryGlobals.Tablet,
  render: () => <Storefront path="/togliatti/cart" initialCounts={bundle} authenticated />,
};
export const Gift: Story = {
  name: 'Товар по акции', args: { initial: 'Заблокированная строка' },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(await body.findByText('По акции за 1 ₽')).toBeInTheDocument();
    for (const verb of ['Увеличить', 'Уменьшить']) {
      await expect(body.getByRole('button', { name: verb + ' количество Закат' })).toBeDisabled();
    }
    await expect(body.getByLabelText('Сумма заказа')).toHaveTextContent('660 ₽');
  },
};
export const Network: Story = {
  name: 'Повтор проверки промокода', args: { initial: 'Ошибка сети' },
  play: async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(await body.findByRole('button', { name: 'Повторить' }));
    await expect(body.getByLabelText('Сумма заказа')).toHaveTextContent(/2\s?053 ₽/);
  },
};
export const Recalculate: Story = {
  name: 'Пересчёт скидки', args: { initial: 'Скидка на заказ' },
  play: async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(await body.findByRole('button', { name: 'Уменьшить количество Атлантида сет' }));
    await waitFor(() => expect(body.getByText(/не хватает суммы/)).toBeInTheDocument());
    await expect(body.getByLabelText('Сумма заказа')).toHaveTextContent('659 ₽');
  },
};
