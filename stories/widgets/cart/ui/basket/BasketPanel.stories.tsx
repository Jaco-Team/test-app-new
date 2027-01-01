import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, waitFor, within } from 'storybook/test';
import { isSbpEnabled } from '@/storefront/shared/lib/sbpEnabled';
import { sampleGroups } from '@stories/entities/product/model/fixtures';
import { demoAddresses } from '@stories/entities/profile/model/demo';
import { AuthDialog } from '@stories/features/auth/ui/auth-modal/AuthDialog';
import { confirmInput } from '@stories/shared/lib/storybook/confirmInput';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import type { Counts } from '../../model/summary';
import { useBasket } from '../../model/useBasket';
import { BasketPanel } from './BasketPanel';

const products = sampleGroups.flatMap((group) => group.items);

interface ExampleProps {
  initial: Counts;
  asPage?: boolean;
  authenticated?: boolean;
  onRequestAuth?: () => void;
  email?: string;
  onEmailChange?: (email: string) => void;
}

function Example({
  initial,
  asPage,
  authenticated,
  onRequestAuth,
  email,
  onEmailChange,
}: ExampleProps) {
  const [city, setCity] = useState('Тольятти');
  const [open, setOpen] = useState(true);
  const [signedIn, setSignedIn] = useState(authenticated);
  const [login, setLogin] = useState(false);
  const [addresses, setAddresses] = useState(() => demoAddresses(city));
  const [profileEmail, setProfileEmail] = useState(email);
  const { cart, changeQuantity, applyPromo } = useBasket(
    products,
    initial,
    city
  );
  return (
    <>
      {!open && (
        <button type="button" onClick={() => setOpen(true)}>
          Открыть корзину
        </button>
      )}
      <BasketPanel
        open={open}
        onClose={() => setOpen(false)}
        city={city}
        onCityChange={(name) => {
          setCity(name);
          setAddresses(demoAddresses(name));
        }}
        asPage={asPage}
        startCheckout={asPage}
        authenticated={signedIn}
        addresses={signedIn ? addresses : undefined}
        onAddressesChange={setAddresses}
        email={profileEmail}
        onEmailChange={
          onEmailChange &&
          ((next) => {
            setProfileEmail(next);
            onEmailChange(next);
          })
        }
        onRequestAuth={
          onRequestAuth &&
          (() => {
            onRequestAuth();
            if (!asPage) setOpen(false);
            setLogin(true);
          })
        }
        cart={cart}
        onQuantityChange={changeQuantity}
        onApplyPromo={applyPromo}
      />
      {login && (
        <AuthDialog
          city={city}
          onClose={() => setLogin(false)}
          onComplete={() => {
            setSignedIn(true);
            setLogin(false);
          }}
        />
      )}
    </>
  );
}

const meta = {
  title: 'Виджеты / Корзина / Панель заказа',
  component: Example,
  args: { initial: { '172': 1, '33': 2 } as Counts },
} satisfies Meta<typeof Example>;
export default meta;
type Story = StoryObj<typeof meta>;

const checkCheckoutButton: Story['play'] = async ({ canvasElement }) => {
  const body = within(canvasElement.ownerDocument.body);
  const button = await body.findByRole('button', { name: 'Оформить заказ' });
  await expect(button.offsetWidth).toBeGreaterThan(0);
  await expect(button.offsetHeight / button.offsetWidth).toBeCloseTo(
    66 / 388.16,
    2
  );
};

export const Mobile: Story = { globals: responsiveStoryGlobals.Mobile };
export const Tablet: Story = {
  globals: responsiveStoryGlobals.Tablet,
  play: checkCheckoutButton,
};
export const Desktop: Story = {
  globals: responsiveStoryGlobals.Desktop,
  play: checkCheckoutButton,
};
export const Empty: Story = { name: 'Пустая корзина', args: { initial: {} } };
export const GuestPage: Story = {
  name: 'Вход со страницы корзины',
  globals: responsiveStoryGlobals.Mobile,
  args: { asPage: true, authenticated: false, onRequestAuth: fn() },
  play: async ({ canvasElement, userEvent, args }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      await body.findByRole('button', { name: 'В ближайшее время' })
    );
    await expect(await body.findByRole('alertdialog')).toHaveTextContent(
      'Необходимо выбрать Адрес доставки'
    );
    await userEvent.click(
      body.getByRole('button', { name: 'Закрыть уведомление' })
    );
    await expect(args.onRequestAuth).not.toHaveBeenCalled();
    for (const name of [
      'Выберите адрес',
      'Способ оплаты',
      'Сообщение курьеру',
      'Проверить заказ',
    ]) {
      await userEvent.click(await body.findByRole('button', { name }));
      const login = within(
        await body.findByRole('dialog', { name: 'Мой Жако' })
      );
      await userEvent.click(
        login.getByRole('button', { name: 'Закрыть вход' })
      );
    }
    await expect(args.onRequestAuth).toHaveBeenCalledTimes(4);
    await expect(
      await body.findByRole('button', { name: 'Выберите адрес' })
    ).toBeVisible();
    await expect(body.queryByRole('alertdialog')).toBeNull();
  },
};

export const GuestDialog: Story = {
  name: 'Вход при вводе сообщения и выборе кафе',
  globals: responsiveStoryGlobals.Desktop,
  args: { authenticated: false, onRequestAuth: fn() },
  play: async ({ canvasElement, userEvent, args }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      await body.findByRole('button', { name: 'Оформить заказ' })
    );
    await waitFor(() =>
      expect(
        body.getByText(/на сайте указано приблизительное время/)
      ).toBeVisible()
    );
    const comment = await body.findByLabelText('Сообщение курьеру');
    await userEvent.click(comment);
    await expect(args.onRequestAuth).not.toHaveBeenCalled();
    await userEvent.keyboard('А');
    await userEvent.click(
      await body.findByRole('button', { name: 'Закрыть вход' })
    );
    await userEvent.click(
      await body.findByRole('button', { name: 'Открыть корзину' })
    );
    await userEvent.click(
      await body.findByRole('button', { name: 'Оформить заказ' })
    );
    await expect(await body.findByLabelText('Сообщение курьеру')).toHaveValue(
      ''
    );
    await userEvent.click(body.getByLabelText('Самовывоз'));
    await userEvent.click(
      body.getByRole('button', { name: 'В ближайшее время' })
    );
    await expect(await body.findByRole('alertdialog')).toHaveTextContent(
      'Необходимо выбрать Кафе'
    );
    await userEvent.click(
      body.getByRole('button', { name: 'Закрыть уведомление' })
    );
    await userEvent.click(body.getByRole('button', { name: 'Выберите кафе' }));
    await waitFor(() =>
      expect(body.getByRole('dialog', { name: 'Мой Жако' })).toBeVisible()
    );
    await expect(args.onRequestAuth).toHaveBeenCalledTimes(2);
  },
};

export const ProfileDelivery: Story = {
  name: 'Доставка на адрес из профиля',
  globals: responsiveStoryGlobals.Tablet,
  args: { initial: { '135': 1 }, authenticated: true, onRequestAuth: fn() },
  play: async ({ canvasElement, userEvent, args }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      await body.findByRole('button', { name: 'Оформить заказ' })
    );
    await userEvent.click(
      await body.findByRole('button', { name: 'Выберите адрес' })
    );
    const menu = within(
      await body.findByRole('menu', { name: 'Выберите адрес' })
    );
    await expect(
      menu.getByRole('menuitem', { name: /Юбилейная/i })
    ).toHaveTextContent('Пд: 1, Этаж: 4');
    await userEvent.click(
      menu.getByRole('menuitem', { name: /Революционная/i })
    );
    await expect(
      await body.findByRole('button', { name: /Работа/i })
    ).toBeVisible();
    await userEvent.click(body.getByRole('button', { name: 'Способ оплаты' }));
    await userEvent.click(await body.findByText('Наличными курьеру'));
    await userEvent.type(await body.findByLabelText('Сдача с суммы'), '500');
    await userEvent.click(
      body.getByRole('button', { name: 'Проверить заказ' })
    );
    await expect(body.getByRole('alert')).toHaveTextContent(
      'Сумма для сдачи меньше суммы заказа'
    );
    await userEvent.type(body.getByLabelText('Сдача с суммы'), '0');
    await userEvent.click(
      body.getByRole('button', { name: 'Проверить заказ' })
    );
    const review = within(
      await body.findByRole('dialog', { name: 'Состав заказа' })
    );
    await waitFor(() =>
      expect(
        review.getByText('г. Тольятти, ул. Революционная, 52')
      ).toBeVisible()
    );
    await expect(
      review.getByRole('button', { name: 'Подтвердить заказ' })
    ).toBeEnabled();
    await expect(args.onRequestAuth).not.toHaveBeenCalled();
  },
};

export const ReceiptEmail: Story = {
  name: 'Почта для чека и продолжение заказа',
  globals: responsiveStoryGlobals.Mobile,
  args: {
    initial: { '33': 1 },
    asPage: true,
    authenticated: true,
    email: '',
    onEmailChange: fn(),
  },
  play: async ({ canvasElement, userEvent, args }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      await body.findByRole('button', { name: 'Выберите адрес' })
    );
    await userEvent.click(
      await body.findByRole('button', { name: /Революционная/i })
    );
    await userEvent.click(
      await body.findByRole('button', { name: 'Способ оплаты' })
    );
    await userEvent.click(await body.findByText('Картой на сайте'));
    await userEvent.click(
      await body.findByRole('button', { name: 'Проверить заказ' })
    );
    const form = within(
      await body.findByRole('dialog', { name: 'Введите электронную почту' })
    );
    const input = form.getByRole('textbox', { name: 'Электронная почта' });
    const save = form.getByRole('button', { name: 'Сохранить' });
    await userEvent.click(save);
    await expect(form.getByRole('alert')).toHaveTextContent(
      'Введите электронную почту'
    );
    await userEvent.type(input, 'receipt@');
    await userEvent.click(save);
    await expect(form.getByRole('alert')).toHaveTextContent(
      'Введите корректный email, например name@example.ru'
    );
    await expect(args.onEmailChange).not.toHaveBeenCalled();
    await userEvent.type(input, 'example.org');
    await expect(form.queryByRole('alert')).toBeNull();
    await userEvent.click(save);
    await expect(args.onEmailChange).toHaveBeenCalledWith(
      'receipt@example.org'
    );
    const extras = within(
      await body.findByRole('dialog', { name: 'Добавки и приборы' })
    );
    await userEvent.click(extras.getByRole('button', { name: 'Продолжить' }));
    const review = within(
      await body.findByRole('dialog', { name: 'Состав заказа' })
    );
    await userEvent.click(
      review.getByRole('button', { name: 'Изменить заказ' })
    );
    await userEvent.click(
      await body.findByRole('button', { name: 'Проверить заказ' })
    );
    await waitFor(() =>
      expect(
        body.getByRole('dialog', { name: 'Добавки и приборы' })
      ).toBeVisible()
    );
    await expect(args.onEmailChange).toHaveBeenCalledTimes(1);
  },
};

export const InvalidProfileEmail: Story = {
  name: 'Некорректная почта в профиле и отмена ввода',
  globals: responsiveStoryGlobals.Tablet,
  args: {
    initial: { '135': 1 },
    authenticated: true,
    email: 'invalid@',
    onEmailChange: fn(),
  },
  play: async ({ canvasElement, userEvent, args }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      await body.findByRole('button', { name: 'Оформить заказ' })
    );
    await userEvent.click(
      await body.findByRole('button', { name: 'Выберите адрес' })
    );
    await userEvent.click(
      await body.findByRole('menuitem', { name: /Юбилейная/i })
    );
    await userEvent.click(
      await body.findByRole('button', { name: 'Способ оплаты' })
    );
    await userEvent.click(
      await body.findByText(
        isSbpEnabled() ? 'СБП · через приложение банка' : 'Картой на сайте'
      )
    );
    await userEvent.click(
      await body.findByRole('button', { name: 'Проверить заказ' })
    );
    const form = within(
      await body.findByRole('dialog', { name: 'Введите электронную почту' })
    );
    await expect(form.getByRole('alert')).toHaveTextContent(
      'Сохранённое значение не похоже на email'
    );
    const input = form.getByRole('textbox', { name: 'Электронная почта' });
    await expect(input).toHaveValue('invalid@');
    await userEvent.type(input, 'example.org');
    await userEvent.click(form.getByRole('button', { name: 'Закрыть' }));
    await expect(args.onEmailChange).not.toHaveBeenCalled();
    await userEvent.click(
      await body.findByRole('button', { name: /на сайте/i })
    );
    await userEvent.click(await body.findByText('Наличными курьеру'));
    await userEvent.click(
      await body.findByRole('button', { name: 'Проверить заказ' })
    );
    await waitFor(() =>
      expect(body.getByRole('dialog', { name: 'Состав заказа' })).toBeVisible()
    );
  },
};

export const DefaultSbp: Story = {
  name: 'Предвыбор СБП при доставке и смена способа оплаты',
  globals: responsiveStoryGlobals.Tablet,
  args: {
    initial: { '135': 1 },
    asPage: true,
    authenticated: true,
    email: 'receipt@example.org',
    onEmailChange: fn(),
  },
  play: async ({ canvasElement, userEvent, args }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      await body.findByRole('button', { name: 'Способ оплаты' })
    ).toBeVisible();
    await userEvent.click(body.getByRole('button', { name: 'Выберите адрес' }));
    await userEvent.click(
      await body.findByRole('menuitem', { name: /Революционная/i })
    );
    const payment = isSbpEnabled() ? 'СБП на сайте' : 'Способ оплаты';
    await userEvent.click(await body.findByRole('button', { name: payment }));
    const menu = within(
      await body.findByRole('menu', { name: 'Способ оплаты' })
    );
    if (isSbpEnabled()) {
      await waitFor(() =>
        expect(menu.getByText('СБП · через приложение банка')).toBeVisible()
      );
    } else {
      await expect(menu.queryByText(/СБП/)).toBeNull();
    }
    await userEvent.click(menu.getByText('Картой на сайте'));
    await userEvent.click(await body.findByRole('button', { name: /Работа/i }));
    await userEvent.click(
      await body.findByRole('menuitem', { name: /Юбилейная/i })
    );
    await expect(
      await body.findByRole('button', { name: 'Картой на сайте' })
    ).toBeVisible();
    await userEvent.click(
      body.getByRole('button', { name: 'Проверить заказ' })
    );
    await waitFor(() =>
      expect(body.getByRole('dialog', { name: 'Состав заказа' })).toBeVisible()
    );
    await expect(args.onEmailChange).not.toHaveBeenCalled();
  },
};

export const Pizza: Story = {
  name: 'Только пицца',
  args: { initial: { '135': 1 } },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const dialog = within(await body.findByRole('dialog', { name: 'Корзина' }));
    await expect(dialog.queryByText('Не забудьте про приборы')).toBeNull();
    await waitFor(() =>
      expect(dialog.getByText('Соус сырный Heinz')).toBeVisible()
    );
  },
};
export const Promo: Story = {
  name: 'Промокод и изменение состава набора',
  args: { initial: {} },
  globals: responsiveStoryGlobals.Desktop,
  play: async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    const dialog = within(await body.findByRole('dialog', { name: 'Корзина' }));
    const input = dialog.getByPlaceholderText('Есть промокод');
    await userEvent.type(input, 'тест');
    await confirmInput(input);
    await waitFor(() =>
      expect(dialog.getByText('Промокод недействителен')).toBeVisible()
    );
    await userEvent.clear(input);
    await userEvent.type(input, 'мамбо');
    await confirmInput(input);
    await expect(dialog.getByLabelText('Сумма заказа')).toHaveTextContent(
      /2\s?053 ₽/
    );
    await userEvent.click(
      dialog.getByRole('button', { name: 'Уменьшить количество Пепперони' })
    );
    await expect(dialog.getByLabelText('Сумма заказа')).toHaveTextContent(
      /1\s?499 ₽/
    );
    await expect(dialog.queryByText('Убрать промокод')).toBeNull();
  },
};
export const Review: Story = {
  name: 'Добавление соуса и проверка заказа',
  globals: responsiveStoryGlobals.Tablet,
  args: { initial: { '33': 1 } },
  play: async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    const dialog = within(await body.findByRole('dialog', { name: 'Корзина' }));
    await userEvent.click(
      dialog.getByRole('button', { name: /^Добавить «Васаби»/ })
    );
    await expect(dialog.getByLabelText('Сумма заказа')).toHaveTextContent(
      '398 ₽'
    );
    const addSticks = dialog.getByRole('button', {
      name: 'Увеличить количество Палочки',
    });
    await userEvent.click(addSticks);
    await userEvent.click(addSticks);
    await expect(addSticks).toBeDisabled();
    await userEvent.click(
      dialog.getByRole('button', { name: 'Оформить заказ' })
    );
    const checkout = within(
      await body.findByRole('dialog', { name: 'Оформить заказ' })
    );
    await userEvent.click(
      checkout.getByRole('button', { name: 'Проверить заказ' })
    );
    await expect(checkout.getByRole('alert')).toHaveTextContent(
      'Укажите адрес доставки'
    );
    await userEvent.click(checkout.getByLabelText('Самовывоз'));
    await userEvent.click(
      checkout.getByRole('button', { name: 'Выберите кафе' })
    );
    await userEvent.click(await body.findByText('Ленинградская 47'));
    await userEvent.click(
      await checkout.findByRole('button', { name: 'Проверить заказ' })
    );
    const extras = within(
      await body.findByRole('dialog', { name: 'Добавки и приборы' })
    );
    await userEvent.click(
      extras.getByRole('button', { name: 'Увеличить количество Соус соевый' })
    );
    await userEvent.click(extras.getByRole('button', { name: 'Продолжить' }));
    const review = within(
      await body.findByRole('dialog', { name: 'Состав заказа' })
    );
    await userEvent.click(
      review.getByRole('button', { name: 'Изменить заказ' })
    );
    const edited = within(
      await body.findByRole('dialog', { name: 'Оформить заказ' })
    );
    await expect(edited.getByLabelText('Сумма заказа')).toHaveTextContent(
      '417 ₽'
    );
  },
};
