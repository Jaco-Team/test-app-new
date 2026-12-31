import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, waitFor, within } from 'storybook/test';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { authScenarios } from '@stories/features/auth/model/authDemo';
import { Storefront } from './Storefront';

const meta = {
  title: 'Витрина / Сайт',
  component: Storefront,
  tags: ['!autodocs'],
  parameters: { layout: 'fullscreen' },
  argTypes: {
    authScenario: {
      control: 'select',
      options: authScenarios,
      name: 'Сценарий входа',
    },
  },
  render: (args) => (
    <Storefront
      {...args}
      key={[
        args.path,
        args.authenticated,
        args.emptyProfile,
        args.yandexReturn,
      ].join(':')}
    />
  ),
  args: { path: '/togliatti' },
} satisfies Meta<typeof Storefront>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Home: Story = { name: 'Главная', args: { path: '/togliatti' } };
export const City: Story = { name: 'Выбор города', args: { path: '/' } };
export const Samara: Story = {
  name: 'Главная Самары',
  args: { path: '/samara' },
};
export const Menu: Story = { name: 'Меню', args: { path: '/togliatti/menu' } };
export const Rolls: Story = {
  name: 'Роллы',
  args: { path: '/togliatti/menu/rolly' },
};
export const Pizza: Story = {
  name: 'Пицца',
  args: { path: '/togliatti/menu/pizza' },
};
export const Sets: Story = {
  name: 'Сеты',
  args: { path: '/togliatti/menu/sety' },
};
export const Contacts: Story = {
  name: 'Контакты',
  args: { path: '/togliatti/contacts' },
};
export const About: Story = {
  name: 'О компании',
  args: { path: '/togliatti/about' },
};
export const Promotions: Story = {
  name: 'Акции',
  args: { path: '/togliatti/akcii' },
};
export const Mambo: Story = {
  name: 'Акция МАМБО',
  args: { path: '/togliatti/akcii/MAMBO' },
};
export const PaymentRules: Story = {
  name: 'Правила оплаты',
  args: { path: '/togliatti/instpayorders' },
};
export const Privacy: Story = {
  name: 'Политика конфиденциальности',
  args: { path: '/togliatti/politika-konfidencialnosti' },
};
export const Delivery: Story = {
  name: 'Доставка',
  args: { path: '/togliatti/dostavka' },
};
export const Details: Story = {
  name: 'Реквизиты',
  args: { path: '/togliatti/company-details' },
};
export const Jobs: Story = {
  name: 'Вакансии',
  args: { path: '/togliatti/jobs' },
};
export const Sitemap: Story = {
  name: 'Карта сайта',
  args: { path: '/togliatti/sitemap' },
};
export const NotFound: Story = {
  name: 'Страница не найдена',
  args: { path: '/404' },
};
export const Documents: Story = {
  name: 'Список документов',
  args: { path: '/togliatti/document' },
};
export const EmptyCart: Story = {
  globals: responsiveStoryGlobals.Tablet,
  name: 'Пустая корзина',
  args: { path: '/togliatti/cart' },
};
export const Special: Story = {
  name: 'Фирменные роллы',
  args: { path: '/togliatti/menu/firmennye-rolly' },
};
export const Fried: Story = {
  name: 'Жареные роллы',
  args: { path: '/togliatti/menu/zharenye-rolly' },
};
export const Baked: Story = {
  name: 'Запечённые роллы',
  args: { path: '/togliatti/menu/zapechyonnye-rolly' },
};
export const Classic: Story = {
  name: 'Классические роллы',
  args: { path: '/togliatti/menu/klassicheskie-rolly' },
};
export const Pasta: Story = {
  name: 'Паста',
  args: { path: '/togliatti/menu/pasta' },
};
export const Snacks: Story = {
  name: 'Закуски',
  args: { path: '/togliatti/menu/zakuski' },
};
export const Salads: Story = {
  name: 'Салаты',
  args: { path: '/togliatti/menu/salaty' },
};
export const Desserts: Story = {
  name: 'Десерты',
  args: { path: '/togliatti/menu/desserts' },
};
export const Sauces: Story = {
  name: 'Соусы',
  args: { path: '/togliatti/menu/sousy' },
};
export const Offer: Story = {
  name: 'Публичная оферта',
  args: { path: '/togliatti/publichnaya-oferta' },
};
export const Consent: Story = {
  name: 'Согласие на обработку данных',
  args: { path: '/togliatti/legal' },
};
export const Metrics: Story = {
  name: 'Использование cookie',
  args: { path: '/togliatti/politika-legal' },
};
export const Health: Story = {
  name: 'Памятка по сохранению здоровья',
  args: { path: '/togliatti/pamiatka_po_sohraneniiu_zdorovia' },
};
export const Storage: Story = {
  name: 'Условия хранения',
  args: {
    path: '/togliatti/sroki_godnosti_i_usloviia_hraneniia_gotovyh_bliud',
  },
};
export const Music: Story = {
  name: 'Музыка в кафе',
  args: { path: '/togliatti/muzyka_v_kafe' },
};
export const Access: Story = {
  name: 'Бесконтактный доступ',
  args: { path: '/togliatti/beskontaktnyy_dostup' },
};
export const Recipients: Story = {
  name: 'Получатели данных',
  args: { path: '/togliatti/poluchateli_pd' },
};
export const Kokodzhambo: Story = {
  name: 'Акция КОКОДЖАМБО',
  args: { path: '/togliatti/akcii/KOKODZHAMBO' },
};
export const Zhakombo: Story = {
  name: 'Акция ЖАКОМБО',
  args: { path: '/togliatti/akcii/ZHAKOMBO' },
};
export const Vkusno: Story = {
  name: 'Акция ВКУСНО',
  args: { path: '/togliatti/akcii/VKUSNO' },
};
export const Birthday: Story = {
  name: 'Акция ко дню рождения',
  args: { path: '/togliatti/akcii/S_dnem_rozhdeniia' },
};
export const Contest: Story = {
  name: 'Конкурс отзывов',
  args: { path: '/togliatti/akcii/konkurs_otzivov' },
};
export const PastaOffer: Story = {
  name: 'Акция на пасту в Самаре',
  args: { path: '/samara/akcii/3_pasty' },
};
export const Cleaning: Story = {
  name: 'График уборок',
  args: { path: '/cleaning/kuybysheva-113/guest-toilet' },
};
export const Winter: Story = {
  name: 'Зимнее оформление',
  args: { path: '/togliatti/winter-preview' },
};
export const Payment: Story = {
  name: 'Повтор загрузки оплаты',
  args: { path: '/togliatti/only_pay_page?token=demo-error' },
};
export const Account: Story = {
  name: 'Личный кабинет',
  globals: responsiveStoryGlobals.Mobile,
  args: { path: '/togliatti/account', authenticated: true },
};
export const Profile: Story = {
  name: 'Личные данные',
  args: { path: '/togliatti/profile', authenticated: true },
};
export const Address: Story = {
  name: 'Адреса',
  globals: responsiveStoryGlobals.Mobile,
  args: { path: '/togliatti/address', authenticated: true },
};
export const Orders: Story = {
  name: 'История заказов',
  args: { path: '/togliatti/zakazy', authenticated: true },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('heading', { name: 'История заказов' })
    ).toBeVisible();
    await expect(
      canvas.getByRole('button', { name: /Открыть заказ 44128/ })
    ).toBeVisible();
    await expect(
      canvas.getByRole('button', { name: /Открыть заказ 41761/ })
    ).toBeVisible();
    await expect(
      canvas.queryByRole('button', { name: 'Выберите год' })
    ).toBeNull();
  },
};
export const Codes: Story = {
  name: 'Промокоды',
  args: { path: '/togliatti/promokody', authenticated: true },
};
export const Cart: Story = {
  globals: responsiveStoryGlobals.Tablet,
  name: 'Оформление на странице корзины',
  args: { path: '/togliatti/cart', initialCounts: { '172': 1, '135': 1 } },
};
export const Mobile: Story = {
  name: 'Телефон',
  globals: responsiveStoryGlobals.Mobile,
};
export const Tablet: Story = {
  name: 'Планшет',
  globals: responsiveStoryGlobals.Tablet,
};
export const Desktop: Story = {
  name: 'Компьютер',
  globals: responsiveStoryGlobals.Desktop,
};

export const ChangeCategory: Story = {
  name: 'Переключение между разделами меню',
  globals: responsiveStoryGlobals.Mobile,
  args: { path: '/togliatti/menu/sety' },
  play: async ({ canvas, userEvent }) => {
    const categories = () =>
      within(canvas.getByRole('navigation', { name: 'Категории меню' }));
    await expect(
      categories().getByRole('button', { name: 'Сеты' })
    ).toHaveAttribute('aria-current');
    await userEvent.click(categories().getByRole('button', { name: 'Пицца' }));
    await waitFor(() =>
      expect(canvas.getByRole('article', { name: 'Пепперони' })).toBeVisible()
    );
    await expect(
      categories().queryByRole('group', { name: 'Подкатегории' })
    ).toBeNull();
    await userEvent.click(categories().getByRole('button', { name: 'Блюда' }));
    await userEvent.click(categories().getByRole('button', { name: 'Соусы' }));
    await waitFor(() =>
      expect(canvas.getByRole('article', { name: 'Васаби' })).toBeVisible()
    );
    await expect(
      categories().getByRole('button', { name: 'Фильтры' })
    ).toBeVisible();
  },
};

export const CityToCatalog: Story = {
  name: 'Выбор города и переход в меню',
  args: { path: '/' },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('link', { name: /^Самара/ }));
    await expect(
      await canvas.findByRole('heading', {
        name: 'Доставка роллов и пиццы в Самаре',
      })
    ).toBeVisible();
  },
};

export const CatalogToOffers: Story = {
  name: 'Корзина при переходе из меню к акциям',
  globals: responsiveStoryGlobals.Desktop,
  args: { path: '/togliatti/menu/pizza' },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      canvas.getByRole('button', {
        name: /^Добавить Пепперони в корзину за [\d\s]+ ₽$/,
      })
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Акции' }));
    await expect(
      await canvas.findByRole('heading', { name: 'Выгодные предложения' })
    ).toBeVisible();
    await userEvent.click(
      canvas.getByRole('button', { name: /Корзина, количество 1, сумма 659/ })
    );
    const cart = within(await body.findByRole('dialog', { name: 'Корзина' }));
    await expect(cart.getByLabelText('Сумма заказа')).toHaveTextContent(
      '659 ₽'
    );
  },
};
