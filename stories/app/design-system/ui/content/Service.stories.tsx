import { useState } from 'react';
import { expect } from 'storybook/test';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { ServerError } from '@/storefront/pages/service/ui/ServerError';
import { AppErrorFallback } from '@/storefront/pages/service/ui/AppErrorFallback';
import { Cleaning } from '@stories/pages/service/ui/Cleaning';
import { Storefront } from '../../../storefront/ui/Storefront';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { CaseGallery } from '../CaseGallery';

const cases = [
  { group: 'Страница не найдена', label: 'Отдельный экран 404', path: '/404' },
  {
    group: 'Страница не найдена',
    label: 'Внутри города',
    path: '/togliatti/404',
  },
  { group: 'Ошибки', label: 'Ошибка загрузки', error: 'client' },
  { group: 'Ошибки', label: 'Ошибка сервера', error: 'server' },
  { group: 'График уборок', label: 'Загрузка PDF', pdf: 'loading' },
  { group: 'График уборок', label: 'Документ', pdf: 'ready' },
  { group: 'График уборок', label: 'Ошибка показа PDF', pdf: 'error' },
  { group: 'График уборок', label: 'Неизвестный адрес', pdf: 'missing' },
  {
    group: 'Оформление',
    label: 'Обычная шапка',
    path: '/togliatti',
    snowfall: false,
  },
  {
    group: 'Оформление',
    label: 'Зимняя шапка и настройки',
    path: '/togliatti/winter-preview',
  },
] as const;

function Sample({ item }: { item: (typeof cases)[number] }) {
  const [target, setTarget] = useState('');
  if (target) return <Storefront path={target} />;
  if ('path' in item)
    return <Storefront path={item.path} winter={!('snowfall' in item)} />;
  if ('pdf' in item)
    return (
      <Cleaning
        location={item.pdf === 'missing' ? 'unknown' : 'kuybysheva-113'}
        documentSlug="guest-toilet"
        state={item.pdf === 'missing' ? undefined : item.pdf}
      />
    );
  if (item.error === 'server') return <ServerError statusCode={500} />;
  return (
    <AppErrorFallback
      city="togliatti"
      resetError={() => setTarget('/togliatti/about')}
      onHome={() => setTarget('/togliatti')}
    />
  );
}

function Service() {
  return (
    <CaseGallery
      title="Служебные экраны"
      examples={cases}
      description="Выберите экран для просмотра. Обновление после ошибки возвращает к странице «О компании» внутри примера."
    >
      {(item) => (
        <div className="ds-case-preview">
          <Sample item={item} />
        </div>
      )}
    </CaseGallery>
  );
}
const meta = {
  title: 'Дизайн-система / Служебные экраны',
  component: Service,
  parameters: { layout: 'fullscreen' },
  tags: ['!autodocs'],
} satisfies Meta<typeof Service>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = { name: 'Все состояния' };
export const Mobile: Story = {
  name: 'Телефон',
  globals: responsiveStoryGlobals.Mobile,
  render: () => <Sample item={cases[1]} />,
};
export const Tablet: Story = {
  name: 'Планшет',
  globals: responsiveStoryGlobals.Tablet,
  render: () => <Sample item={cases[0]} />,
};
export const Desktop: Story = {
  name: 'Компьютер',
  globals: responsiveStoryGlobals.Desktop,
  render: () => <Sample item={cases[1]} />,
};
export const Recovery: Story = {
  name: 'Ошибка и восстановление',
  render: () => <Sample item={cases[2]} />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole('button', { name: 'Обновить страницу' })
    );
    await expect(
      await canvas.findByRole('heading', { name: 'О нас' })
    ).toBeVisible();
  },
};
export const Server: Story = {
  name: 'Серверная ошибка',
  render: () => <Sample item={cases[3]} />,
};
export const Schedule: Story = {
  name: 'Встроенный PDF',
  render: () => <Sample item={cases[5]} />,
};
export const Winter: Story = {
  name: 'Зимнее оформление',
  render: () => <Sample item={cases[9]} />,
};
