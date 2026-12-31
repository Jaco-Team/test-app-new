import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, waitFor, within } from 'storybook/test';
import type { MapScenario } from '@stories/entities/contacts/model/locations';
import { ContactsContent } from '@stories/pages/contacts/ui/ContactsContent';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { ContactSearchSamples } from './ContactSearchSamples';
import { CaseGallery } from '../CaseGallery';

const cases: { label: string; group: string; scenario: MapScenario; city?: string; hint: string }[] = [
  { group: 'Кафе и зоны доставки', label: 'Тольятти', scenario: 'default', hint: 'На планшете и компьютере введите «Юбилейная, 40». На телефоне нажмите кнопку местоположения. Для снятия выделения нажмите на фон карты.' },
  { group: 'Кафе и зоны доставки', label: 'Самара', scenario: 'default', city: 'Самара', hint: 'Найдите «Ново-Садовая, 44» или выберите кафе. Обратите внимание на цвет соответствующей зоны.' },
  { group: 'Кафе и зоны доставки', label: 'Длинный адрес', scenario: 'long-list', hint: 'Откройте список кафе на телефоне. Первый адрес занимает несколько строк.' },
  { group: 'Доступ к карте', label: 'Загрузка карты', scenario: 'pending', hint: 'Во время загрузки панель контактов доступна.' },
  { group: 'Доступ к карте', label: 'Геопозиция недоступна', scenario: 'denied', hint: 'В режиме телефона нажмите кнопку местоположения. Браузер не запрашивает координаты.' },
  { group: 'Доступ к карте', label: 'Нет кафе', scenario: 'empty', hint: 'Список пуст. Адрес, телефон и метки скрыты.' },
  { group: 'Доступ к карте', label: 'Ошибка и повтор', scenario: 'error', hint: 'При повторе загрузится список кафе.' },
];

function ContactsGallery({ scenario = 'default' }: { scenario?: MapScenario }) {
  return <CaseGallery inline title="Контакты" examples={cases} initial={cases.find(item => item.scenario === scenario)}
    description="Проверьте поиск по улицам и домам, масштаб и выбор кафе. Во всех примерах используется резервная схема с тестовыми координатами.">
    {item => <div className="ds-case-preview"><ContactsContent scenario={item.scenario} city={item.city ?? 'Тольятти'} /></div>}
  </CaseGallery>;
}

const meta = {
  title: 'Дизайн-система/Контакты',
  component: ContactsGallery,
  parameters: { layout: 'fullscreen' },
  tags: ['!autodocs'],
} satisfies Meta<typeof ContactsGallery>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Панель, адреса и карта' };
export const Mobile: Story = { name: 'Телефон', globals: responsiveStoryGlobals.Mobile };
export const Tablet: Story = { name: 'Планшет', globals: responsiveStoryGlobals.Tablet };
export const Desktop: Story = { name: 'Компьютер', globals: responsiveStoryGlobals.Desktop };
export const AddressSearch: Story = {
  name: 'Поиск адреса · состояния',
  render: () => <ContactSearchSamples />,
};
export const Search: Story = {
  name: 'Поиск дома и очистка',
  globals: responsiveStoryGlobals.Tablet,
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole('textbox', { name: 'Поиск адреса' });
    const cafe = canvas.getByRole('button', { name: 'Матросова 32' });
    await userEvent.click(cafe);
    await userEvent.type(input, 'Юбилейная');
    await userEvent.click(await canvas.findByRole('button', { name: /Юбилейная улица, 40 Тольятти/ }));
    await expect(input).toHaveValue('Юбилейная улица, 40, Тольятти, Самарская область');
    await expect(canvas.getByRole('button', { name: 'Поиск...' })).toBeDisabled();
    const marker = await canvas.findByRole('img', { name: 'ул. Юбилейная, 40' });
    await expect(marker).toBeVisible();
    await expect(cafe).toHaveAttribute('aria-pressed', 'true');
    await userEvent.clear(input);
    await userEvent.type(input, 'Юбилейная{Enter}');
    await expect(canvas.getByRole('alert')).toHaveTextContent('Укажите улицу и номер дома');
    await expect(marker).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Очистить адрес' }));
    await expect(input).toHaveValue('');
    await expect(marker).not.toBeInTheDocument();
    await expect(cafe).toHaveAttribute('aria-pressed', 'true');
    await userEvent.type(input, 'Неизвестная 12{Enter}');
    await expect(await canvas.findByRole('alert')).toHaveTextContent('Адрес не найден');
  },
};
export const SearchByKeyboard: Story = {
  name: 'Поиск с клавиатуры',
  globals: responsiveStoryGlobals.Desktop,
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole('textbox', { name: 'Поиск адреса' });
    await userEvent.click(canvas.getByRole('button', { name: 'Найти' }));
    await expect(canvas.queryByRole('alert')).toBeNull();
    await userEvent.type(input, 'Матросова 32');
    await canvas.findByRole('button', { name: /улица Матросова, 32/ });
    await userEvent.keyboard('{Escape}');
    await expect(canvas.queryByRole('button', { name: /улица Матросова, 32/ })).toBeNull();
    await userEvent.keyboard('{Enter}');
    await expect(await canvas.findByRole('img', { name: 'Матросова 32' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Матросова 32' })).toHaveAttribute('aria-pressed', 'false');
  },
};
export const Selected: Story = {
  name: 'Выбор кафе и снятие выделения',
  globals: responsiveStoryGlobals.Desktop,
  play: async ({ canvas, userEvent }) => {
    const map = canvas.getByRole('group', { name: 'Схема зон доставки' });
    const pin = within(map).getByRole('button', { name: 'Кафе на карте, Цветной 1' });
    const row = canvas.getByRole('button', { name: 'Цветной 1' });
    await userEvent.click(row);
    await expect(pin).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(map);
    await waitFor(() => expect(row).toHaveAttribute('aria-pressed', 'false'));
    await expect(pin).toHaveAttribute('aria-pressed', 'false');
    const plus = within(map).getByRole('button', { name: 'Увеличить масштаб' });
    const minus = within(map).getByRole('button', { name: 'Уменьшить масштаб' });
    for (let i = 0; i < 3; i++) await userEvent.click(plus);
    await expect(plus).toBeDisabled();
    for (let i = 0; i < 6; i++) await userEvent.click(minus);
    await expect(minus).toBeDisabled();
  },
};
export const Geo: Story = {
  name: 'Моё местоположение',
  globals: responsiveStoryGlobals.Mobile,
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.queryByRole('textbox', { name: 'Поиск адреса' })).toBeNull();
    const button = canvas.getByRole('button', { name: 'Моё местоположение' });
    await userEvent.click(button);
    await expect(button).toBeDisabled();
    await expect(await canvas.findByText('Вы находитесь здесь', {}, { timeout: 2000 })).toBeVisible();
  },
};
export const Denied: Story = {
  name: 'Отказ в геопозиции', args: { scenario: 'denied' }, globals: responsiveStoryGlobals.Mobile,
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Моё местоположение' }));
    const body = within(canvasElement.ownerDocument.body);
    await expect(await body.findByRole('alertdialog', {}, { timeout: 2000 })).toHaveTextContent('Нет доступа');
  },
};
export const Empty: Story = { name: 'Нет кафе', args: { scenario: 'empty' } };
export const Retry: Story = {
  name: 'Повтор загрузки кафе', args: { scenario: 'error' },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Повторить' }));
    await expect(canvas.getByRole('group', { name: 'Схема зон доставки' })).toBeVisible();
  },
};
export const LongAddress: Story = {
  name: 'Длинное название в списке', args: { scenario: 'long-list' }, globals: responsiveStoryGlobals.Mobile,
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: /^улица Героя/ }));
    const body = within(canvasElement.ownerDocument.body);
    const sheet = await body.findByRole('dialog', { name: 'Выберите кафе' });
    await waitFor(() => expect(within(sheet).getByText(/улица Героя/)).toBeVisible());
  },
};
