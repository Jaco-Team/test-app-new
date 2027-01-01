import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, userEvent, within } from 'storybook/test';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { allergensUrl } from '@stories/shared/lib/storybook/siteLinks';
import { citySlug } from '@stories/widgets/docs/model/documents';
import { menu } from '@/storefront/widgets/docs/model/navigation';
import { DocsPage } from './DocsPage';

const meta = {
  title: 'Страницы/Документы/Все документы',
  component: DocsPage,
  parameters: { layout: 'fullscreen' },
  args: { city: 'Тольятти', slug: 'document' },
  argTypes: {
    city: { name: 'Город', control: 'select', options: ['Тольятти', 'Самара'] },
    slug: {
      name: 'Страница',
      control: 'select',
      options: [
        'document',
        ...menu.filter((path) => path !== 'about' && path !== 'allergens'),
      ],
    },
  },
  render: (args) => <DocsPage key={args.slug} {...args} />,
} satisfies Meta<typeof DocsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  name: 'Перечень документов',
  play: async ({ canvasElement, args }) => {
    const city = citySlug(args.city);
    const canvas = within(canvasElement);
    const menu = within(canvas.getByRole('navigation', { name: 'Документы' }));
    const nutrition = menu.getByRole('link', {
      name: 'Калорийность, состав, БЖУ',
    });
    await expect(nutrition).toHaveAttribute('href', allergensUrl);
    await expect(nutrition).toHaveAttribute('target', '_blank');
    await userEvent.click(menu.getByRole('link', { name: 'Правила оплаты' }));
    await expect(
      await canvas.findByRole('heading', { name: /Правила оплаты товара/ })
    ).toBeVisible();
    const active = canvas.queryByRole('link', { current: 'page' });
    if (active) {
      await expect(active).toHaveTextContent('Правила оплаты');
      await expect(active).toHaveAttribute('href', `/${city}/instpayorders`);
    } else {
      await expect(
        canvas.getByRole('link', { name: 'Документы' })
      ).toHaveAttribute('href', `/${city}/document`);
    }
  },
};
export const Mobile: Story = {
  name: 'Телефон',
  globals: responsiveStoryGlobals.Mobile,
};
export const Tablet: Story = {
  name: 'Планшет',
  globals: responsiveStoryGlobals.Tablet,
  args: { slug: 'instpayorders' },
};
export const Desktop: Story = {
  name: 'Компьютер',
  globals: responsiveStoryGlobals.Desktop,
  args: { slug: 'instpayorders' },
};

export const Jobs: Story = { name: 'Вакансии', args: { slug: 'jobs' } };
export const Offer: Story = {
  name: 'Публичная оферта',
  args: { slug: 'publichnaya-oferta' },
};
export const Privacy: Story = {
  name: 'Политика конфиденциальности',
  args: { slug: 'politika-konfidencialnosti' },
};
export const Consent: Story = {
  name: 'Согласие на обработку данных',
  args: { slug: 'legal' },
};
export const Cookies: Story = {
  name: 'Использование cookie',
  args: { slug: 'politika-legal' },
};
export const Storage: Story = {
  name: 'Условия хранения',
  args: { slug: 'sroki_godnosti_i_usloviia_hraneniia_gotovyh_bliud' },
};
export const Details: Story = {
  name: 'Реквизиты',
  args: { slug: 'company-details' },
};
export const Delivery: Story = { name: 'Доставка', args: { slug: 'dostavka' } };
export const Music: Story = {
  name: 'Как работает музыка в кафе',
  args: { slug: 'muzyka_v_kafe' },
};
export const Access: Story = {
  name: 'Бесконтактный доступ',
  args: { slug: 'beskontaktnyy_dostup' },
};
export const Recipients: Story = {
  name: 'Получатели данных',
  args: { slug: 'poluchateli_pd' },
};
