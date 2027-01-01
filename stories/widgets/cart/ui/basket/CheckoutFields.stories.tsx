import { useState, type ComponentProps } from 'react';
import {
  Dialog,
  DialogContent,
  Typography,
  useMediaQuery,
} from '@mui/material';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, within } from 'storybook/test';
import { BREAKPOINTS } from '@/storefront/shared/lib/layout/breakpoints';
import { confirmInput } from '@stories/shared/lib/storybook/confirmInput';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import {
  CheckoutFields,
  initialCheckout,
} from '@stories/features/checkout/ui/home-fields/CheckoutFields';
import { AddressDialog } from '@stories/features/profile/ui/AddressDialog';
import './CheckoutFields.stories.scss';

function CheckoutExample(props: ComponentProps<typeof CheckoutFields>) {
  const [city, setCity] = useState(props.city);
  const [value, setValue] = useState(props.value);
  const [addresses, setAddresses] = useState(props.addresses);
  const mobile = useMediaQuery(`(max-width:${BREAKPOINTS.compactMax}px)`, {
    noSsr: true,
  });
  const fields = (
    <CheckoutFields
      {...props}
      AddressEditor={AddressDialog}
      mobile={mobile}
      city={city}
      value={value}
      addresses={addresses}
      onAddressesChange={(next) => {
        props.onAddressesChange?.(next);
        setAddresses(next);
      }}
      onCityChange={(name) => {
        props.onCityChange(name);
        setCity(name);
      }}
      onChange={(next) => {
        props.onChange(next);
        setValue(next);
      }}
    />
  );
  return mobile ? (
    <div className="checkout-example CartMobile">
      <div className="CartMobileContainer">
        <div className="CartMobileText">Оформить заказ</div>
        {fields}
      </div>
    </div>
  ) : (
    <Dialog
      open
      className="checkout-example modalBasketMainPC"
      aria-label="Оформить заказ"
    >
      <DialogContent>
        <div className="modalBasketPC">
          <div className="modalBasketContainer">
            <div className="basketHeader">
              <Typography component="span">Оформить заказ</Typography>
            </div>
            {fields}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

const meta = {
  title: 'Фичи / Оформление заказа / Поля заказа на главной',
  component: CheckoutFields,
  parameters: { layout: 'fullscreen' },
  args: {
    mobile: false,
    AddressEditor: AddressDialog,
    value: initialCheckout,
    city: 'Тольятти',
    onChange: fn(),
    onCityChange: fn(),
  },
  argTypes: { AddressEditor: { control: false }, mobile: { control: false } },
  render: (args) => <CheckoutExample key={args.city} {...args} />,
} satisfies Meta<typeof CheckoutFields>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Desktop: Story = { globals: responsiveStoryGlobals.Desktop };
export const Tablet: Story = { globals: responsiveStoryGlobals.Tablet };
export const Mobile: Story = { globals: responsiveStoryGlobals.Mobile };
export const FirstAddress: Story = {
  name: 'Новый адрес при пустом профиле',
  globals: responsiveStoryGlobals.Mobile,
  args: { addresses: [], onAddressesChange: fn() },
  play: async ({ canvasElement, args, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      await body.findByRole('button', { name: 'Выберите адрес' })
    );
    await userEvent.click(
      await body.findByRole('button', { name: 'Добавить новый' })
    );
    const form = within(
      await body.findByRole('dialog', { name: /Новый адрес/ })
    );
    await userEvent.click(
      form.getByRole('button', { name: 'Улица и номер дома' })
    );
    const streetInput = await body.findByRole('combobox', {
      name: 'Улица и номер дома',
    });
    await userEvent.type(streetInput, 'ул. Мира, 61');
    await confirmInput(streetInput);
    await userEvent.type(await form.findByLabelText('Квартира'), '2');
    await userEvent.click(form.getByRole('button', { name: 'Сохранить' }));
    await expect(args.onAddressesChange).toHaveBeenCalledWith([
      expect.objectContaining({
        city: 'Тольятти',
        street: 'ул. Мира, 61',
        flat: '2',
        main: true,
      }),
    ]);
    await userEvent.click(
      await body.findByRole('button', { name: /Мира, 61, кв. 2/ })
    );
    await expect(
      await body.findByLabelText('Основной адрес')
    ).toBeInTheDocument();
  },
};

export const Pickup: Story = {
  name: 'Самовывоз из кафе',
  globals: responsiveStoryGlobals.Tablet,
  play: async ({ canvasElement, args, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(await body.findByLabelText('Самовывоз'));
    await userEvent.click(
      await body.findByRole('button', { name: 'Выберите кафе' })
    );
    await userEvent.click(await body.findByText('Ленинградская 47'));
    await expect(args.onChange).toHaveBeenLastCalledWith({
      ...initialCheckout,
      pickup: true,
      payment: 'В кафе',
      cafe: 'Ленинградская 47',
    });
  },
};
export const Delivery: Story = {
  name: 'Наличные и сдача',
  globals: responsiveStoryGlobals.Mobile,
  play: async ({ canvasElement, userEvent, args }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      await body.findByRole('button', { name: 'Выберите адрес' })
    );
    await userEvent.click(await body.findByText('улица Голосова, 87, кв 22'));
    await userEvent.click(
      await body.findByRole('button', { name: 'Способ оплаты' })
    );
    await userEvent.click(await body.findByText('Наличными курьеру'));
    await userEvent.type(await body.findByLabelText('Сдача с суммы'), '05000');
    await expect(args.onChange).toHaveBeenLastCalledWith({
      ...initialCheckout,
      payment: 'Наличными курьеру',
      change: '5000',
      address: 'улица Голосова, 87, кв 22',
    });
  },
};
export const Scheduled: Story = {
  name: 'Выбор времени заказа',
  globals: responsiveStoryGlobals.Desktop,
  args: {
    value: {
      ...initialCheckout,
      pickup: true,
      cafe: 'Цветной 1',
      payment: 'В кафе',
    },
  },
  play: async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      await body.findByRole('button', { name: 'В ближайшее время' })
    );
    await userEvent.click(await body.findByText('Запланировать дату и время'));
    const wheel = await body.findByRole('listbox', { name: 'Время' });
    wheel.focus();
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.click(await body.findByRole('button', { name: 'Выбрать' }));
    await expect(
      await body.findByRole('button', { name: / к \d\d:\d\d/ })
    ).toBeVisible();
  },
};
