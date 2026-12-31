import { useState, type ComponentProps } from 'react';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { HomeHeader } from './HomeHeader';

function HeaderDemo(props: ComponentProps<typeof HomeHeader>) {
  const [city, setCity] = useState(props.city);

  return (
    <HomeHeader
      {...props}
      city={city}
      onCityChange={(name) => {
        setCity(name);
        props.onCityChange(name);
      }}
    />
  );
}

const meta = {
  title: 'Виджеты / Главная / Шапка',
  component: HomeHeader,
  parameters: { layout: 'fullscreen' },
  render: (args) => <HeaderDemo key={`${args.city}-${args.showCityConfirmation}`} {...args} />,
  args: {
    city: 'Тольятти',
    cartTotal: 0,
    cartCount: 0,
    onNavigate: fn(),
    onCategory: fn(),
    onCartOpen: fn(),
    onCityChange: fn(),
  },
} satisfies Meta<typeof HomeHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Desktop: Story = {
  globals: responsiveStoryGlobals.Desktop,
  play: async ({ canvas, args }) => {
    const rolls = canvas.queryByRole('button', { name: 'Роллы' });
    if (!rolls) return;
    await userEvent.click(rolls);
    const sets = await canvas.findByRole('menuitem', { name: 'Сеты' });
    await expect(sets.closest('[aria-hidden="true"]')).toBeNull();
    await userEvent.click(sets);
    await expect(args.onCategory).toHaveBeenCalledWith('4');
  },
};

export const Documents: Story = {
  name: 'Переход к документам',
  globals: responsiveStoryGlobals.Desktop,
  args: { onDocument: fn() },
  play: async ({ canvas, args, userEvent }) => {
    const trigger = canvas.queryByRole('button', { name: 'Документы' });
    if (!trigger) return;
    await userEvent.click(trigger);
    const document = await canvas.findByRole('menuitem', { name: 'Правила оплаты' });
    await expect(document.closest('[aria-hidden="true"]')).toBeNull();
    await userEvent.click(document);
    await expect(args.onDocument).toHaveBeenCalledWith('instpayorders');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  },
};

export const Tablet: Story = {
  globals: responsiveStoryGlobals.Tablet,
  args: { cartTotal: 1490, cartCount: 3 },
};

export const Mobile: Story = {
  globals: responsiveStoryGlobals.Mobile,
  args: { cartTotal: 12340, cartCount: 12 },
};

export const DesktopWithBasket: Story = {
  name: 'Заполненная корзина',
  globals: responsiveStoryGlobals.Desktop,
  args: { cartTotal: 2500, cartCount: 2 },
  play: async ({ canvas, canvasElement, args, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    const compact = canvas.queryByRole('button', { name: 'Открыть меню' });
    if (compact) await userEvent.click(compact);
    const name = compact ? /Корзина\s*2$/ : /Корзина, количество 2, сумма 2\s?500 ₽/;
    await userEvent.click(await body.findByRole('button', { name }));
    await expect(args.onCartOpen).toHaveBeenCalledOnce();
  },
};

const openMenu: NonNullable<Story['play']> = async ({ canvas, canvasElement, args, userEvent }) => {
  const body = within(canvasElement.ownerDocument.body);
  const compact = canvas.queryByRole('button', { name: 'Открыть меню' });
  if (compact) {
    await userEvent.click(compact);
    const basket = await body.findByRole('button', { name: /Корзина/ });
    await expect(basket).toHaveTextContent(String(args.cartCount));
    await expect(body.getByRole('button', { name: 'Закрыть меню' })).toBeVisible();
  } else {
    await userEvent.click(canvas.getByRole('button', { name: 'Роллы' }));
    await waitFor(() => expect(body.getByRole('menuitem', { name: 'Сеты' })).toBeVisible());
  }
};

export const MobileWithActiveMenu: Story = {
  ...Mobile, name: 'Открытое меню на телефоне', play: openMenu,
};
export const TabletWithActiveMenu: Story = {
  ...Tablet, name: 'Открытое меню на планшете', play: openMenu,
};

export const Scrolled: Story = {
  name: 'Тень шапки при прокрутке',
  globals: responsiveStoryGlobals.Desktop,
  decorators: [(Story) => <div style={{ minHeight: 'calc(100vh + 96px)' }}><Story /></div>],
  play: async ({ canvas, canvasElement }) => {
    canvasElement.ownerDocument.defaultView?.scrollTo({ top: 96, behavior: 'instant' });
    await waitFor(() => expect(canvas.getByRole('banner')).toHaveAttribute('data-scrolled', 'true'));
  },
};

export const ChangeCity: Story = {
  name: 'Смена города',
  globals: responsiveStoryGlobals.Tablet,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    const compact = canvas.queryByRole('button', { name: 'Открыть меню' });
    if (compact) await userEvent.click(compact);
    await userEvent.click(await body.findByRole('button', { name: /Выбрать город/ }));
    if (!compact) await userEvent.click(await body.findByRole('button', { name: 'Нет, выберу город' }));
    await userEvent.click(await body.findByRole('menuitemradio', { name: 'Самара' }));
    await expect(args.onCityChange).toHaveBeenCalledWith('Самара');
    if (compact) await userEvent.click(await canvas.findByRole('button', { name: 'Открыть меню' }));
    await expect(await body.findByRole('button', { name: /сейчас Самара/ })).toBeVisible();
  },
};

export const FirstVisit: Story = {
  name: 'Первый визит',
  globals: responsiveStoryGlobals.Desktop,
  args: { showCityConfirmation: true },
  play: async ({ canvasElement, args }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(await body.findByRole('button', { name: 'Да, верно' }));
    await expect(args.onCityChange).toHaveBeenCalledWith('Тольятти');
    await expect(body.queryByRole('dialog')).toBeNull();
  },
};

export const Profile: Story = {
  name: 'Открытие входа из меню',
  globals: responsiveStoryGlobals.Mobile,
  play: async ({ canvas, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const compact = canvas.queryByRole('button', { name: 'Открыть меню' });
    if (compact) await userEvent.click(compact);
    await userEvent.click(await body.findByRole('button', { name: compact ? 'Аккаунт' : 'Войти в аккаунт' }));
    await waitFor(() => expect(body.getByRole('dialog', { name: 'Мой Жако' })).toBeVisible());
    await userEvent.keyboard('{Escape}');
    await expect(body.queryByRole('dialog')).toBeNull();
  },
};
