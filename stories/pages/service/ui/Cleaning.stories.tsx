import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, waitFor } from 'storybook/test';
import {
  getCleaningSchedule,
  getCleaningSchedulePaths,
} from '@/storefront/shared/lib/cleaningSchedules';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { Cleaning } from './Cleaning';

const locations = getCleaningSchedulePaths().map(
  ({ params }) => params.location
);
const meta = {
  title: 'Страницы / Сервисные / График уборок',
  component: Cleaning,
  parameters: { layout: 'fullscreen' },
  args: {
    location: 'kuybysheva-113',
    documentSlug: 'guest-toilet',
    state: 'ready',
  },
  argTypes: {
    location: { name: 'Адрес кафе', control: 'select', options: locations },
    documentSlug: { name: 'Документ' },
    state: {
      name: 'Состояние просмотра',
      control: 'radio',
      options: ['ready', 'loading', 'error'],
    },
  },
} satisfies Meta<typeof Cleaning>;

export default meta;
type Story = StoryObj<typeof meta>;

const checkDocument: Story['play'] = async ({ canvas, args }) => {
  const { title, cafeName } = getCleaningSchedule(
    args.location,
    args.documentSlug
  )!;
  await expect(
    canvas.getByRole('heading', { level: 1, name: title })
  ).toBeVisible();
  await expect(canvas.getByText(`Кафе «${cafeName}»`)).toBeVisible();
  const viewer = canvas.getByRole('region', { name: title });
  await waitFor(() => expect(viewer).toHaveAttribute('aria-busy', 'false'), {
    timeout: 8000,
  });
  await expect(canvas.queryByRole('alert')).toBeNull();
  const page = canvas.getByRole('img', {
    name: `${title}, кафе ${cafeName}`,
  }) as HTMLCanvasElement;
  await expect(page.width).toBeGreaterThan(900);
  await expect(page.height).toBeGreaterThan(page.width);
  await expect(page.clientWidth).toBeLessThanOrEqual(viewer.clientWidth);
};

export const Mobile: Story = {
  globals: responsiveStoryGlobals.Mobile,
  play: checkDocument,
};
export const Tablet: Story = {
  globals: responsiveStoryGlobals.Tablet,
  args: { location: 'leningradskaya_47' },
  play: checkDocument,
};
export const Desktop: Story = {
  globals: responsiveStoryGlobals.Desktop,
  args: { location: 'tsvetnoy-1' },
  play: checkDocument,
};
export const Loading: Story = {
  name: 'Загрузка документа',
  args: { state: 'loading' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent(
      'Загружаем график'
    );
    await expect(canvas.getByRole('region')).toHaveAttribute(
      'aria-busy',
      'true'
    );
  },
};
export const Error: Story = {
  name: 'Ошибка просмотра и ссылка на PDF',
  args: { state: 'error' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent(
      'Не удалось показать документ'
    );
    const direct = canvas.getByRole('link', {
      name: 'Открыть PDF',
    }) as HTMLAnchorElement;
    const fallback = canvas.getByRole('link', {
      name: 'откройте PDF отдельно',
    }) as HTMLAnchorElement;
    await expect(fallback.href).toBe(direct.href);
    await expect(direct.origin).toBe(window.location.origin);
    await expect(direct.pathname).toMatch(/\.pdf$/);
    await expect(direct.hash).toBe('#view=FitH');
    await expect(direct).toHaveAttribute('rel', 'noopener noreferrer');
  },
};
export const Missing: Story = {
  name: 'Неизвестный адрес',
  args: { location: 'unknown' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent(
      'График не найден'
    );
    await expect(canvas.queryByRole('link')).toBeNull();
  },
};
