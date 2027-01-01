import { useState } from 'react';
import { useMediaQuery } from '@mui/material';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, waitFor, within } from 'storybook/test';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { BREAKPOINTS } from '@/storefront/shared/lib/layout/breakpoints';
import {
  demoOrders,
  type ProfileScenario,
} from '@stories/entities/profile/model/demo';
import { OrderReviewDialog } from '@stories/features/order-review/ui/OrderReviewDialog';
import { CaseGallery } from '../CaseGallery';

const cases: { group: string; label: string; scenario: ProfileScenario }[] = [
  { group: 'Анкета', label: 'Доставка и блюда', scenario: 'default' },
  { group: 'Анкета', label: 'Самовывоз и блюда', scenario: 'pickup' },
  { group: 'Анкета', label: 'Один раздел', scenario: 'review-single' },
  { group: 'Загрузка вопросов', label: 'Загрузка', scenario: 'review-loading' },
  {
    group: 'Загрузка вопросов',
    label: 'Пустая анкета',
    scenario: 'review-empty',
  },
  {
    group: 'Загрузка вопросов',
    label: 'Ошибка и повтор',
    scenario: 'review-error',
  },
  { group: 'Отправка', label: 'Ожидание ответа', scenario: 'review-pending' },
  {
    group: 'Отправка',
    label: 'Сбой отправки',
    scenario: 'review-submit-error',
  },
  { group: 'Отправка', label: 'Благодарность', scenario: 'review-success' },
  { group: 'Отправка', label: 'Заказ уже оценён', scenario: 'reviewed' },
];

function ReviewExample({
  scenario,
  close,
}: {
  scenario: ProfileScenario;
  close: () => void;
}) {
  const mobile = useMediaQuery('(max-width:' + BREAKPOINTS.compactMax + 'px)', {
    noSsr: true,
  });
  const [order, setOrder] = useState(() => demoOrders('Тольятти', scenario)[1]);
  return (
    <OrderReviewDialog
      mobile={mobile}
      scenario={scenario}
      order={order}
      onClose={close}
      onSubmit={() => setOrder((current) => ({ ...current, reviewed: true }))}
    />
  );
}

function ReviewGallery({ initial }: { initial?: ProfileScenario }) {
  return (
    <CaseGallery
      title="Отзыв о заказе"
      examples={cases}
      initial={cases.find((item) => item.scenario === initial)}
      description="Поставьте от одной до трёх звёзд, затем четыре или пять и сравните вопросы. Попробуйте отправить пустую форму или закрыть её с заполненным ответом. Данные остаются в примере."
    >
      {({ scenario }, close) => (
        <ReviewExample scenario={scenario} close={close} />
      )}
    </CaseGallery>
  );
}

const meta = {
  title: 'Дизайн-система/Отзыв о заказе',
  component: ReviewGallery,
  parameters: { layout: 'fullscreen' },
  tags: ['!autodocs'],
} satisfies Meta<typeof ReviewGallery>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Вопросы и отправка' };
export const Mobile: Story = {
  name: 'Телефон',
  globals: responsiveStoryGlobals.Mobile,
  args: { initial: 'default' },
};
export const Tablet: Story = {
  name: 'Планшет',
  globals: responsiveStoryGlobals.Tablet,
  args: { initial: 'pickup' },
};
export const Desktop: Story = {
  name: 'Компьютер',
  globals: responsiveStoryGlobals.Desktop,
  args: { initial: 'default' },
};
export const Single: Story = {
  name: 'Короткая анкета',
  args: { initial: 'review-single' },
  globals: responsiveStoryGlobals.Mobile,
  play: async ({ canvasElement, userEvent }) => {
    const panel = await within(canvasElement.ownerDocument.body).findByRole(
      'dialog'
    );
    const form = within(panel);
    await waitFor(() => expect(form.getByText('Как вам заказ?')).toBeVisible());
    await expect(form.queryByRole('navigation')).toBeNull();
    const height = panel.offsetHeight;
    await userEvent.click(
      form.getByRole('button', { name: 'Отправить отзыв' })
    );
    await expect(form.getByRole('alert')).toHaveTextContent(
      'Поставьте общую оценку заказу'
    );
    form.getByLabelText('2 из 5, Плохо').focus();
    await userEvent.keyboard(' ');
    await expect(form.getByText('Что нам улучшить?')).toBeVisible();
    form.getByLabelText('5 из 5, Отлично').focus();
    await userEvent.keyboard(' ');
    await expect(form.getByText('Что особенно понравилось?')).toBeVisible();
    await expect(panel.offsetHeight).toBe(height);
  },
};

export const Discard: Story = {
  name: 'Закрытие черновика',
  args: { initial: 'default' },
  play: async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    const dialog = within(await body.findByRole('dialog'));
    dialog.getByLabelText('4 из 5, Хорошо').focus();
    await userEvent.keyboard(' ');
    await userEvent.click(
      dialog.getByRole('button', { name: 'Закрыть форму отзыва' })
    );
    const confirmation = within(
      await body.findByRole('dialog', { name: 'Закрыть форму?' })
    );
    await waitFor(() =>
      expect(
        confirmation.getByRole('button', { name: 'Закрыть без сохранения' })
      ).toBeVisible()
    );
  },
};
export const SubmitError: Story = {
  name: 'Ошибка отправки и повтор',
  args: { initial: 'review-submit-error' },
  play: async ({ canvasElement, userEvent }) => {
    const form = within(
      await within(canvasElement.ownerDocument.body).findByRole('dialog')
    );
    form.getByLabelText('5 из 5, Отлично').focus();
    await userEvent.keyboard(' ');
    const send = form.getByRole('button', { name: 'Отправить отзыв' });
    await userEvent.click(send);
    await expect(
      form.getByRole('button', { name: 'Закрыть форму отзыва' })
    ).toBeDisabled();
    await expect(
      await form.findByText('Не удалось отправить отзыв')
    ).toBeVisible();
    await userEvent.click(send);
    await expect(await form.findByText('Спасибо за отзыв!')).toBeVisible();
  },
};
