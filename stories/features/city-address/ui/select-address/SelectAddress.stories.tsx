import { useState, type ComponentProps } from 'react';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, within } from 'storybook/test';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { SelectAddress } from '@/storefront/entities/contacts/ui/SelectAddress';

function Example(props: ComponentProps<typeof SelectAddress>) {
  const [open, setOpen] = useState(true);
  const [selected, setSelected] = useState('');
  return open ? (
    <SelectAddress
      {...props}
      onSelect={(address) => {
        props.onSelect(address);
        setSelected(address.addressLine);
        setOpen(false);
      }}
      onClose={() => {
        props.onClose();
        setOpen(false);
      }}
    />
  ) : (
    <button type="button" onClick={() => setOpen(true)}>
      {selected || 'Выбрать адрес'}
    </button>
  );
}

const meta = {
  title: 'Фичи / Город и адрес / Выбор из нескольких адресов',
  component: SelectAddress,
  parameters: { layout: 'fullscreen' },
  args: {
    list: [
      {
        addressLine:
          'Россия, Самара, посёлок Соцгород, Зелёная улица, 5, подъезд 1',
      },
      {
        addressLine:
          'Россия, Самара, посёлок Сорокины Хутора, Зелёная улица, 5',
      },
    ],
    onSelect: fn(),
    onClose: fn(),
  },
  render: (args) => <Example {...args} />,
} satisfies Meta<typeof SelectAddress>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Mobile: Story = { globals: responsiveStoryGlobals.Mobile };
export const Tablet: Story = { globals: responsiveStoryGlobals.Tablet };
export const Desktop: Story = { globals: responsiveStoryGlobals.Desktop };
export const Choose: Story = {
  name: 'Подтверждение адреса',
  play: async ({ canvasElement, canvas, userEvent, args }) => {
    const body = within(canvasElement.ownerDocument.body);
    const dialog = within(
      await body.findByRole('dialog', { name: 'Выбор адреса' })
    );
    const address = args.list[1];
    const options = dialog.getAllByRole('listitem');
    await expect(options).toHaveLength(args.list.length);
    await userEvent.click(
      within(options[1]).getByRole('button', { name: address.addressLine })
    );
    await expect(args.onSelect).toHaveBeenCalledWith(address);
    await expect(
      await canvas.findByRole('button', { name: address.addressLine })
    ).toBeVisible();
  },
};
