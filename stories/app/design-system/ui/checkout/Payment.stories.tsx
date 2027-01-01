import { useState } from 'react';
import { Dialog, DialogContent } from '@mui/material';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, waitFor, within } from 'storybook/test';
import { useHomeMobileLayout } from '@/storefront/shared/lib/useHomeMobileLayout';
import {
  OrderPayment,
  type PaymentStep,
} from '@stories/features/checkout/ui/payment/OrderPayment';
import { PaymentStatus } from '@stories/pages/service/ui/PaymentStatus';
import { Storefront } from '@stories/app/storefront/ui/Storefront';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { CloseButton } from '@/storefront/shared/ui/button/SiteButton';
import { CaseGallery } from '../CaseGallery';

type PaymentCase = { group: string; label: string } & (
  { step: PaymentStep } | { token: string | null; loading?: boolean }
);
const cases: PaymentCase[] = [
  { group: 'Банковская карта', label: 'Доступность формы', step: 'loading' },
  { group: 'Банковская карта', label: 'Подготовка', step: 'creating' },
  { group: 'Банковская карта', label: 'Форма оплаты', step: 'form' },
  {
    group: 'Банковская карта',
    label: 'Ошибка и переход в ЮKassa',
    step: 'error',
  },
  { group: 'Банковская карта', label: 'Переход недоступен', step: 'storage' },
  {
    group: 'Банковская карта',
    label: 'Восстановление оплаты',
    step: 'existing',
  },
  {
    group: 'Банковская карта',
    label: 'Неизвестный результат',
    step: 'uncertain',
  },
  { group: 'Банковская карта', label: 'Отклонённый заказ', step: 'rejected' },
  { group: 'СБП и ответ банка', label: 'Оплатить СБП', step: 'sbp' },
  { group: 'СБП и ответ банка', label: 'Ожидание банка', step: 'bank' },
  { group: 'СБП и ответ банка', label: 'Проверка заказа', step: 'checking' },
  { group: 'СБП и ответ банка', label: 'Подтверждение', step: 'confirmed' },
  { group: 'СБП и ответ банка', label: 'Отмена', step: 'cancelled' },
  { group: 'СБП и ответ банка', label: 'Таймаут и повтор', step: 'timeout' },
  { group: 'Страница оплаты по ссылке', label: 'Нет токена', token: null },
  {
    group: 'Страница оплаты по ссылке',
    label: 'Загрузка',
    token: 'demo-link',
    loading: true,
  },
  {
    group: 'Страница оплаты по ссылке',
    label: 'Сбой загрузки',
    token: 'demo-error',
  },
  {
    group: 'Страница оплаты по ссылке',
    label: 'Готовая форма',
    token: 'demo-link',
  },
];

function Payment({ initial }: { initial?: string }) {
  const mobile = useHomeMobileLayout();
  const [history, showHistory] = useState(false);
  if (history) return <Storefront path="/togliatti/zakazy" authenticated />;
  return (
    <CaseGallery
      title="Оплата"
      examples={cases}
      initial={cases.find((item) => item.label === initial)}
      description="Переходы в банк и ответы платёжного сервиса воспроизводятся локально. Реквизиты не нужны. При отсутствии токена и после успешной оплаты по ссылке содержимое страницы пустое."
    >
      {(example, close) =>
        'step' in example ? (
          <OrderPayment
            mobile={mobile}
            start={example.step}
            preview
            orderId={44129}
            onHistory={() => showHistory(true)}
            onBack={close}
            onFinish={close}
          />
        ) : (
          <Dialog
            open
            onClose={close}
            fullWidth
            maxWidth="sm"
            slotProps={{ paper: { 'aria-label': 'Пример страницы оплаты' } }}
          >
            <DialogContent sx={{ minHeight: 220 }}>
              <CloseButton onClick={close} />
              <PaymentStatus token={example.token} loading={example.loading} />
            </DialogContent>
          </Dialog>
        )
      }
    </CaseGallery>
  );
}

const meta = {
  title: 'Дизайн-система/Оплата',
  component: Payment,
  parameters: { layout: 'fullscreen' },
  tags: ['!autodocs'],
} satisfies Meta<typeof Payment>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Карта, СБП и ссылка' };
export const Mobile: Story = {
  name: 'Телефон',
  globals: responsiveStoryGlobals.Mobile,
  args: { initial: 'Оплатить СБП' },
};
export const Tablet: Story = {
  name: 'Планшет',
  globals: responsiveStoryGlobals.Tablet,
  args: { initial: 'Восстановление оплаты' },
};
export const Desktop: Story = {
  name: 'Компьютер',
  globals: responsiveStoryGlobals.Desktop,
  args: { initial: 'Ошибка и переход в ЮKassa' },
};
export const Retry: Story = {
  name: 'Повтор проверки без повторной оплаты',
  args: { initial: 'Таймаут и повтор' },
  play: async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      await body.findByRole('button', { name: 'Проверить ещё раз' })
    );
    await expect(body.getByRole('status')).toHaveTextContent(
      'Проверяем оплату'
    );
    await waitFor(
      () =>
        expect(body.getByRole('status')).toHaveTextContent(
          'Оплата подтверждена'
        ),
      { timeout: 2400 }
    );
  },
};
export const Card: Story = {
  name: 'Резервная форма и отмена',
  args: { initial: 'Ошибка и переход в ЮKassa' },
  play: async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      await body.findByRole('button', { name: 'Оплатить на сайте ЮKassa' })
    );
    await userEvent.click(
      await body.findByRole('button', {
        name: 'Открыть оплату на сайте ЮKassa',
      })
    );
    await userEvent.click(
      await body.findByRole('button', { name: 'Отменить оплату' })
    );
    await expect(body.getByRole('status')).toHaveTextContent('Оплата отменена');
  },
};
export const PaymentLink: Story = {
  name: 'Закрытие формы по ссылке',
  render: () => <PaymentStatus token="demo-success" />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Подтвердить оплату' })
    );
    await expect(canvas.queryByRole('group')).toBeNull();
    await expect(canvas.queryByRole('status')).toBeNull();
  },
};
