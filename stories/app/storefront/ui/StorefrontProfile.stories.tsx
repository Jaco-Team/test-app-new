import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, waitFor, within } from 'storybook/test';
import { confirmInput } from '@stories/shared/lib/storybook/confirmInput';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { Storefront } from './Storefront';

const meta = {
  title: 'Витрина / Личный кабинет',
  component: Storefront,
  tags: ['!autodocs'],
  parameters: { layout: 'fullscreen' },
  args: { path: '/togliatti/zakazy', authenticated: true },
  render: args => <Storefront {...args} key={[args.path, args.authenticated, args.emptyProfile, args.profileScenario].join(':')} />,
} satisfies Meta<typeof Storefront>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Mobile: Story = { name: 'Заказы на телефоне', globals: responsiveStoryGlobals.Mobile };
export const Tablet: Story = { name: 'Заказы на планшете', globals: responsiveStoryGlobals.Tablet };
export const Desktop: Story = { name: 'Заказы на компьютере', globals: responsiveStoryGlobals.Desktop };
export const EmptyOrders: Story = {
  name: 'Нет заказов',
  args: { emptyProfile: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('У вас пока нет оформленных заказов.')).toBeVisible();
    await expect(canvas.queryByRole('button', { name: /Открыть заказ/ })).toBeNull();
  },
};
export const EmptyAddresses: Story = {
  name: 'Нет адресов', args: { path: '/togliatti/address', emptyProfile: true }, globals: responsiveStoryGlobals.Mobile,
};
export const EmptyPromos: Story = {
  name: 'Нет промокодов', args: { path: '/togliatti/promokody', emptyProfile: true },
};

export const Delivered: Story = {
  name: 'Доставленный заказ',
  globals: responsiveStoryGlobals.Mobile,
  play: async ({ canvasElement, canvas, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(canvas.getByRole('button', { name: /Открыть заказ 44127/ }));
    const panel = await body.findByRole('dialog', { name: 'Заказ доставлен' });
    const dialog = within(panel);
    await waitFor(() => expect(dialog.getByText('44127')).toBeVisible());
    await expect(dialog.getByText('Доставка')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Оценить заказ' })).toBeVisible();
    const hide = dialog.queryByRole('button', { name: 'Скрыть адрес' });
    if (hide) await userEvent.click(hide);
    const show = dialog.getByRole('button', { name: 'Показать адрес' });
    const city = dialog.getByText('г. Тольятти');
    const mask = city.nextElementSibling;
    if (!mask) throw new Error('В скрытом адресе после города должна быть маска');
    await expect(mask).toBeVisible();
    const dots = mask.getBoundingClientRect();
    const label = city.getBoundingClientRect();
    await expect(dots.right).toBeLessThan(show.getBoundingClientRect().left);
    await expect(dots.left).toBeGreaterThanOrEqual(label.right);
    await expect(dots.top).toBeLessThan(label.bottom);
    await expect(dialog.queryByText(/Революционная/)).toBeNull();
    const height = panel.offsetHeight;
    await userEvent.click(show);
    await expect(dialog.getByText(/Революционная, 52/)).toBeVisible();
    await expect(panel.offsetHeight).toBe(height);
    await userEvent.click(dialog.getByRole('button', { name: 'Скрыть адрес' }));
    await expect(panel.offsetHeight).toBe(height);
    if (hide) await userEvent.click(show);
  },
};

export const RepeatOrder: Story = {
  name: 'Повтор заказа',
  args: { initialCounts: { '33': 2 } },
  globals: responsiveStoryGlobals.Tablet,
  play: async ({ canvasElement, canvas, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(canvas.getByRole('button', { name: /Открыть заказ 44127/ }));
    const dialog = within(await body.findByRole('dialog'));
    const show = dialog.queryByRole('button', { name: 'Показать адрес' });
    if (show) await userEvent.click(show);
    await waitFor(() => expect(dialog.getByText(/Революционная, 52/)).toBeVisible());
    await userEvent.click(dialog.getByRole('button', { name: 'Скрыть адрес' }));
    await expect(dialog.queryByText(/Революционная/)).toBeNull();
    await userEvent.click(dialog.getByRole('button', { name: 'Повторить заказ' }));
    await waitFor(() => {
      expect(body.getByRole('button', { name: 'Уменьшить количество Пепперони' })).toBeVisible();
      expect(body.getByRole('button', { name: 'Уменьшить количество Атлантида сет' })).toBeVisible();
      expect(body.queryByRole('button', { name: 'Уменьшить количество Закат' })).toBeNull();
    });
  },
};

export const Cancellation: Story = {
  name: 'Отмена заказа',
  globals: responsiveStoryGlobals.Mobile,
  play: async ({ canvasElement, canvas, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(canvas.getByRole('button', { name: /Открыть заказ 44128/ }));
    await userEvent.click(await body.findByRole('button', { name: 'Отменить заказ' }));
    const cancel = within(await body.findByRole('dialog', { name: 'Отменить заказ?' }));
    const submit = cancel.getByRole('button', { name: /^Отменить( заказ)?$/ });
    await userEvent.click(submit);
    const alert = within(await body.findByRole('alertdialog'));
    await waitFor(() => expect(alert.getByText('Укажите причину отмены заказа')).toBeVisible());
    await userEvent.click(alert.getByRole('button', { name: 'Закрыть уведомление' }));
    await userEvent.click(await cancel.findByRole('button', { name: 'Изменились планы' }));
    await userEvent.click(submit);
    await userEvent.click(await canvas.findByRole('button', { name: /Открыть заказ 44128/ }));
    const panel = await body.findByRole('dialog', { name: 'Заказ отменён' });
    const cancelled = within(panel);
    await waitFor(() => expect(cancelled.getByText('44128')).toBeVisible());
    await expect(cancelled.getByText(/Отменили в/)).toBeVisible();
    const height = panel.offsetHeight;
    const show = cancelled.queryByRole('button', { name: 'Показать адрес' });
    if (show) await userEvent.click(show);
    await expect(cancelled.getByText(/Юбилейная, 40, кв. 15/)).toBeVisible();
    await userEvent.click(cancelled.getByRole('button', { name: 'Скрыть адрес' }));
    await expect(panel.offsetHeight).toBe(height);
    await userEvent.click(cancelled.getByRole('button', { name: 'Показать адрес' }));
    await expect(panel.offsetHeight).toBe(height);
    await expect(cancelled.queryByRole('button', { name: 'Оценить заказ' })).toBeNull();
  },
};

export const Review: Story = {
  name: 'Отзыв о заказе',
  globals: responsiveStoryGlobals.Desktop,
  play: async ({ canvasElement, canvas, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(canvas.getByRole('button', { name: /Открыть заказ 44127/ }));
    await userEvent.click(await body.findByRole('button', { name: 'Оценить заказ' }));
    const panel = await body.findByRole('dialog', { name: 'Отзыв о заказе №44127' });
    const dialog = within(panel);
    await waitFor(() => expect(dialog.getByText('Как вам заказ?')).toBeVisible());
    const height = panel.offsetHeight;
    await userEvent.click(dialog.getByRole('button', { name: 'Доставка' }));
    await expect(dialog.getByText('Оцените доставку')).toBeVisible();
    await expect(panel.offsetHeight).toBe(height);
    await userEvent.click(dialog.getByRole('button', { name: 'Общая оценка' }));
    await expect(panel.offsetHeight).toBe(height);
    await expect(dialog.getByRole('button', { name: 'Отправить отзыв' })).toBeVisible();
  },
};

export const CreateAddress: Story = {
  name: 'Добавление адреса',
  globals: responsiveStoryGlobals.Mobile,
  args: { path: '/samara/address', emptyProfile: true },
  play: async ({ canvasElement, canvas, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(await canvas.findByRole('button', { name: 'Добавить адрес' }));
    const panel = await body.findByRole('dialog', { name: 'Новый адрес' });
    const dialog = within(panel);
    const height = panel.offsetHeight;
    await userEvent.click(dialog.getByRole('button', { name: 'Сохранить' }));
    await expect(dialog.getByRole('alert')).toHaveTextContent('Укажите улицу и номер дома');
    await expect(panel.offsetHeight).toBe(height);
    const openSearch = dialog.queryByRole('button', { name: 'Улица и номер дома' });
    if (openSearch) await userEvent.click(openSearch);
    const streetInput = await body.findByRole('combobox', { name: 'Улица и номер дома' });
    await userEvent.type(streetInput, 'ул. л');
    await confirmInput(streetInput);
    const choices = within(await body.findByRole('dialog', { name: 'Выбор адреса' }));
    await userEvent.click(choices.getByRole('button', { name: 'Самара, ул. Ленинградская, 27' }));
    await expect(panel.offsetHeight).toBe(height);
    await userEvent.type(dialog.getByLabelText('Квартира'), '8');
    await userEvent.click(dialog.getByRole('button', { name: 'Сохранить' }));
    await expect(await canvas.findByText(/Ленинградская, (д. )?27, кв. 8/)).toBeVisible();
  },
};

export const DeleteAddress: Story = {
  name: 'Удаление основного адреса',
  args: { path: '/togliatti/address' },
  globals: responsiveStoryGlobals.Desktop,
  play: async ({ canvasElement, canvas, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    const remove = canvas.queryByRole('button', { name: /Удалить ул. Юбилейная/ });
    if (remove) {
      await userEvent.click(remove);
    } else {
      await userEvent.click(canvas.getByRole('button', { name: /Юбилейная/ }));
      await userEvent.click(await body.findByRole('button', { name: 'Удалить адрес' }));
    }
    await expect(canvas.queryByText(/Юбилейная/)).toBeNull();
    await expect(canvas.getByText(/Революционная/)).toBeVisible();
  },
};

export const EditEmail: Story = {
  name: 'Редактирование и проверка почты',
  args: { path: '/togliatti/profile' },
  globals: responsiveStoryGlobals.Tablet,
  play: async ({ canvas, canvasElement, userEvent }) => {
    const form = within(canvasElement);
    const email = canvas.getByLabelText('Электронная почта');
    await userEvent.clear(email);
    await userEvent.type(email, 'test{Enter}');
    await expect(await form.findByRole('alert')).toHaveTextContent('Проверьте электронную почту');
    await userEvent.clear(email);
    await userEvent.type(email, 'test@example.com{Enter}');
    await expect(form.queryByRole('alert')).toBeNull();
    await expect(email).toHaveValue('test@example.com');
  },
};

export const ActivatePromo: Story = {
  name: 'Активация промокода в корзине',
  globals: responsiveStoryGlobals.Mobile,
  args: { path: '/togliatti/promokody' },
  play: async ({ canvasElement, canvas, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(canvas.getByRole('button', { name: 'МАМБО' }));
    const alert = within(await body.findByRole('alertdialog'));
    await waitFor(() => expect(alert.getByText('Промокод активирован')).toBeVisible());
    await userEvent.click(alert.getByRole('button', { name: 'Закрыть уведомление' }));
    await userEvent.click(await canvas.findByRole('button', { name: /Открыть корзину/ }));
    await waitFor(() => expect(body.getByText(/Скидка по промокоду МАМБО/)).toBeVisible());
    await expect(body.getByRole('button', { name: 'Убрать промокод' })).toBeVisible();
  },
};

export const SignOut: Story = {
  name: 'Подтверждение выхода',
  globals: responsiveStoryGlobals.Mobile,
  args: { path: '/togliatti/account' },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    const exit = canvas.getByText('Выйти');
    await userEvent.click(exit);
    const dialog = within(await body.findByRole('dialog'));
    await expect(dialog.getByText('Остаться')).toBeVisible();
    await userEvent.click(dialog.getByRole('button', { name: 'Выйти' }));
    await expect(await canvas.findByRole('heading', { name: 'Доставка роллов и пиццы в Тольятти' })).toBeVisible();
  },
};

type Play = NonNullable<Story['play']>;

const openOrder = (number: number): Play => async ({ canvas, canvasElement, userEvent }) => {
  const body = within(canvasElement.ownerDocument.body);
  await userEvent.click(canvas.getByRole('button', { name: new RegExp('Открыть заказ ' + number) }));
  const panel = within(await body.findByRole('dialog'));
  await waitFor(() => expect(panel.getByText(String(number))).toBeVisible());
};

export const Active: Story = { name: 'Принятый заказ', play: openOrder(44128) };
export const Pickup: Story = { name: 'Заказ готов к самовывозу', args: { profileScenario: 'pickup' }, play: openOrder(44128) };
export const Late: Story = { name: 'Задержка доставки', args: { profileScenario: 'late' }, play: openOrder(44128) };
export const Preorder: Story = { name: 'Заказ ко времени', args: { profileScenario: 'preorder' }, play: openOrder(44128) };
export const OrdersLoading: Story = { name: 'Загрузка заказов', args: { profileScenario: 'orders-loading' } };
export const OrdersError: Story = { name: 'Ошибка загрузки заказов', args: { profileScenario: 'orders-error' } };

export const CancelReason: Story = {
  name: 'Выбор причины отмены',
  globals: responsiveStoryGlobals.Mobile,
  play: async ({ canvasElement, canvas, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(canvas.getByRole('button', { name: /Открыть заказ 44128/ }));
    await userEvent.click(await body.findByRole('button', { name: 'Отменить заказ' }));
    const panel = await body.findByRole('dialog', { name: 'Отменить заказ?' });
    const cancel = within(panel);
    const height = panel.offsetHeight;
    await userEvent.click(cancel.getByRole('button', { name: 'Изменились планы' }));
    await expect(panel.offsetHeight).toBe(height);
    await userEvent.click(cancel.getByRole('button', { name: 'Другое' }));
    await waitFor(() => expect(cancel.getByRole('textbox')).toBeVisible());
    await expect(panel.offsetHeight).toBe(height);
  },
};

export const Unavailable: Story = {
  name: 'При повторе часть блюд недоступна',
  args: { profileScenario: 'unavailable' },
  play: async ({ canvasElement, canvas, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(canvas.getByRole('button', { name: /Открыть заказ 44127/ }));
    await userEvent.click(await body.findByRole('button', { name: 'Повторить заказ' }));
    await waitFor(() => expect(body.getByRole('alertdialog')).toHaveTextContent('больше не в продаже'));
  },
};

export const CancelError: Story = {
  name: 'Ошибка отмены заказа',
  args: { profileScenario: 'cancel-error' },
  play: async ({ canvasElement, canvas, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(canvas.getByRole('button', { name: /Открыть заказ 44128/ }));
    await userEvent.click(await body.findByRole('button', { name: 'Отменить заказ' }));
    const cancel = within(await body.findByRole('dialog', { name: 'Отменить заказ?' }));
    await userEvent.click(cancel.getByRole('button', { name: 'Изменились планы' }));
    await userEvent.click(cancel.getByRole('button', { name: /^Отменить( заказ)?$/ }));
    await waitFor(() => expect(body.getByRole('alertdialog')).toHaveTextContent('Не удалось отменить заказ'));
  },
};

const openReview: Play = async ({ canvasElement, canvas, userEvent }) => {
  const body = within(canvasElement.ownerDocument.body);
  await userEvent.click(canvas.getByRole('button', { name: /Открыть заказ 44127/ }));
  await userEvent.click(await body.findByRole('button', { name: 'Оценить заказ' }));
  await waitFor(() => expect(body.getByRole('dialog', { name: 'Отзыв о заказе №44127' })).toBeVisible());
};
export const ReviewLoading: Story = { name: 'Загрузка формы отзыва', args: { profileScenario: 'review-loading' }, play: openReview };
export const ReviewError: Story = { name: 'Ошибка загрузки отзыва', args: { profileScenario: 'review-error' }, play: openReview };
export const ReviewEmpty: Story = { name: 'Нет вопросов для отзыва', args: { profileScenario: 'review-empty' }, play: openReview };
export const ReviewSubmitError: Story = {
  name: 'Повторная отправка отзыва',
  args: { profileScenario: 'review-submit-error' },
  play: async context => {
    await openReview(context);
    const { userEvent, canvasElement } = context;
    const body = within(canvasElement.ownerDocument.body);
    const panel = body.getByRole('dialog', { name: 'Отзыв о заказе №44127' });
    const dialog = within(panel);
    const height = panel.offsetHeight;
    await userEvent.click(dialog.getByRole('radio', { name: /5 из 5/ }));
    const submit = dialog.getByRole('button', { name: 'Отправить отзыв' });
    await userEvent.click(submit);
    await expect(submit).toBeDisabled();
    await expect(await dialog.findByText('Не удалось отправить отзыв')).toBeVisible();
    await expect(panel.offsetHeight).toBe(height);
    await userEvent.click(submit);
    await expect(await dialog.findByText('Спасибо за отзыв!')).toBeVisible();
    await expect(panel.offsetHeight).toBe(height);
  },
};

const openAddress: Play = async ({ canvasElement, canvas, userEvent }) => {
  const body = within(canvasElement.ownerDocument.body);
  await userEvent.click(await canvas.findByRole('button', { name: 'Добавить адрес' }));
  await waitFor(() => expect(body.getByRole('dialog', { name: 'Новый адрес' })).toBeVisible());
};
const address = { path: '/togliatti/address' };
export const AddressForm: Story = { name: 'Форма нового адреса', args: address, play: openAddress };
export const AddressLoading: Story = {
  name: 'Загрузка адресов', args: { ...address, profileScenario: 'addresses-loading' }, play: openAddress,
};
export const AddressError: Story = {
  name: 'Ошибка загрузки адресов', args: { ...address, profileScenario: 'addresses-error' }, play: openAddress,
};
export const Birthday: Story = {
  name: 'Дата рождения уже указана', args: { path: '/togliatti/profile', profileScenario: 'birthday' },
};
export const Calendar: Story = {
  name: 'Выбор даты рождения', args: { path: '/togliatti/profile' },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByLabelText('Дата рождения'));
    await waitFor(() => expect(within(canvasElement.ownerDocument.body).getByRole('dialog')).toBeVisible());
  },
};
export const SecurityNotice: Story = {
  name: 'Уведомление о безопасности', args: { path: '/togliatti/profile', profileScenario: 'security-notice' },
};
export const PromoError: Story = {
  name: 'Ошибка активации промокода',
  args: { path: '/togliatti/promokody', profileScenario: 'promo-error' },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'МАМБО' }));
    const body = within(canvasElement.ownerDocument.body);
    await waitFor(() => expect(body.getByRole('alertdialog')).toHaveTextContent('Сервис временно недоступен'));
  },
};
