import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect } from 'storybook/test';
import {
  CatalogPage,
  CatalogSection,
  CopyValue,
} from '../../lib/storybook/catalog/Catalog';
import { responsiveStoryGlobals } from '../../lib/storybook/responsive';
import styles from './Colors.module.scss';
import { badgeColors } from '@/storefront/shared/ui/palette/badges';
import './Palette.scss';

const colors: Record<string, string> = {
  ...styles,
  ...Object.fromEntries(
    Object.entries(badgeColors).map(([name, value]) => [
      'color-badge-' + name,
      value,
    ])
  ),
};

const groups = {
  'Бренд и действия': {
    'brand-primary': 'Основной цвет',
    action: 'Оформление и ошибки',
    success: 'Подтверждение',
    'brand-primary-hover': 'Наведение',
    'brand-primary-active': 'Нажатие',
  },
  Текст: {
    'text-primary': 'Основной текст',
    'text-secondary': 'Описание',
    'text-tertiary': 'Подсказка',
    'text-disabled': 'Недоступный элемент',
    'text-inverse': 'На тёмном фоне',
  },
  Фон: {
    'surface-primary': 'Основной фон',
    'surface-subtle': 'Светлая подложка',
    'surface-muted': 'Выделение',
    'surface-control': 'Элемент управления',
    'surface-control-hover': 'При наведении',
  },
  Границы: {
    'border-subtle': 'Разделитель',
    'border-muted': 'Контур',
    'border-strong': 'Яркий контур',
    'border-hover': 'При наведении',
  },
};

const applied = {
  'Метки товаров': {
    'badge-new': 'Новинка',
    'badge-hit': 'Хит',
    'badge-sale': 'Скидка',
    'badge-updated': 'Обновлено',
    'badge-hot': 'Остро',
  },
  'Зоны доставки и заказы': {
    zone: 'Граница зоны',
    'zone-fill': 'Заливка зоны',
    'zone-active': 'Выбранная граница',
    'zone-active-fill': 'Заливка выбранной зоны',
    'order-done': 'Заказ доставлен',
    'order-cancelled': 'Заказ отменён',
  },
  Рекомендации: {
    'counter-surface': 'Фон счётчика',
    counter: 'Круг кнопки',
    'counter-hover': 'Наведение на круг',
    'counter-active': 'Нажатие на круг',
    'price-hover': 'Наведение на цену',
  },
};

function Palette() {
  return (
    <CatalogPage
      title="Цвета"
      description="Скопируйте значение цвета. Для общих стилей также указано имя переменной Sass."
    >
      {Object.entries({ ...groups, ...applied }).map(([group, entries]) => (
        <CatalogSection title={group} key={group}>
          <div className="ds-palette">
            {Object.entries(entries).map(([name, title]) => {
              const token = 'color-' + name;
              const value = colors[token];
              return (
                <div className="ds-color" key={token}>
                  <div className="ds-color__surface">
                    <div style={{ backgroundColor: value }} />
                  </div>
                  <strong>{title}</strong>
                  <div className="ds-color__value">
                    <code>{value}</code>
                    <CopyValue
                      value={value}
                      label={'Скопировать цвет «' + title + '»'}
                    />
                  </div>
                  {!Object.hasOwn(applied, group) && (
                    <div className="ds-color__value">
                      <code>${token}</code>
                      <CopyValue value={'$' + token} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </CatalogSection>
      ))}
    </CatalogPage>
  );
}

const meta = {
  title: 'Дизайн-система / Цвета',
  component: Palette,
  tags: ['!autodocs'],
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof Palette>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  name: 'Палитра',
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole('button', { name: /Скопировать цвет/ })
    ).toHaveLength(Object.keys(colors).length);
    await expect(canvas.getAllByText('#dd1a32')[0]).toBeVisible();
    for (const entries of Object.values({ ...groups, ...applied })) {
      for (const name of Object.keys(entries))
        await expect(colors['color-' + name]).toBeTruthy();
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
};
export const Desktop: Story = {
  name: 'Компьютер',
  globals: responsiveStoryGlobals.Desktop,
};
