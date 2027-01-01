import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, waitFor } from 'storybook/test';
import {
  CatalogPage,
  CatalogSection,
  Specimen,
  SpecimenGrid,
} from '@stories/shared/lib/storybook/catalog/Catalog';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { useHomeMobileLayout } from '@/storefront/shared/lib/useHomeMobileLayout';
import { SiteButton } from '@/storefront/shared/ui/button/SiteButton';
import { examples, type ButtonExample } from './buttonExamples';
import { ProductSample } from '@stories/entities/product/ui/product-card/ProductSample';
import { sampleProduct } from '@stories/entities/product/model/fixtures';
import { ButtonStates } from './ButtonStates';
import './ButtonSamples.scss';

function Buttons() {
  const [lastAction, setLastAction] = useState('');
  const mobile = useHomeMobileLayout();
  function sample(
    example: ButtonExample,
    title = example.title,
    disabled = false
  ) {
    return (
      <Specimen
        measureButton={example.measure}
        title={title}
        code={example.code + (disabled ? ' · disabled' : '')}
      >
        {example.render(disabled, setLastAction)}
      </Specimen>
    );
  }
  return (
    <CatalogPage
      title="Кнопки"
      description="В таблице состояния показаны рядом, включая наведение мышью. Ниже можно нажать на кнопки и проверить фокус клавишей Tab."
    >
      <ButtonStates mobile={mobile} />
      <CatalogSection
        title="Действия"
        actions={
          <span
            className="ds-button-feedback"
            role="status"
            aria-label="Последнее действие"
          >
            {lastAction && 'Нажата кнопка «' + lastAction + '»'}
          </span>
        }
      >
        <SpecimenGrid>
          {sample(examples.primary, 'Основное действие')}
          {sample(examples.secondary, 'Второе действие')}
          {sample(examples.text, 'Текстовая кнопка')}
        </SpecimenGrid>
      </CatalogSection>
      <CatalogSection
        title="Корзина и диалоги"
        description={
          mobile
            ? 'На телефоне сразу открывается проверка данных заказа.'
            : 'В боковой корзине кнопка оформления меняет размер пропорционально ширине панели.'
        }
      >
        <SpecimenGrid>
          {!mobile && sample(examples.checkout)}
          {sample(examples.confirm)}
          {sample(examples.close)}
        </SpecimenGrid>
      </CatalogSection>
      <CatalogSection
        title="Добавление товара"
        description="Два варианта кнопки из каталога. Нажмите на кнопку, чтобы заменить её счётчиком."
      >
        <SpecimenGrid>
          {sample(examples.price)}
          {sample(examples.textPrice)}
          {sample(examples.counter, 'После добавления')}
        </SpecimenGrid>
      </CatalogSection>
      <CatalogSection
        title="Удержание в корзине"
        description="Короткое нажатие на «−» убирает одну порцию. Удерживайте 600 мс для удаления строки. Чтобы отменить удаление, отведите указатель до конца удержания."
      >
        <SpecimenGrid>
          <Specimen title="Уменьшение по одной порции" code="QuantityControl">
            <ProductSample item={sampleProduct('83')} initialCount={3} />
          </Specimen>
          <Specimen
            title="Удаление всей строки"
            code="QuantityControl · holdToClear"
          >
            <ProductSample
              item={sampleProduct('135')}
              initialCount={3}
              holdToClear
            />
          </Specimen>
        </SpecimenGrid>
      </CatalogSection>
      <CatalogSection
        title="Рекомендации"
        description="Нажмите на цену, чтобы добавить порцию. В последнем примере можно проверить лимит в 99 порций."
        actions={
          <a
            className="ds-recommendations-link"
            href="./?path=/story/дизайн-система-рекомендации--default"
            target="_top"
          >
            Открыть ленты ↗
          </a>
        }
      >
        <SpecimenGrid>
          {sample(examples.recommendationPrice)}
          {sample(examples.recommendationMinus, 'Одна порция')}
          {sample(examples.recommendationPlus, 'Предел количества', true)}
        </SpecimenGrid>
      </CatalogSection>
      <CatalogSection title="Недоступные действия">
        <SpecimenGrid>
          {sample(examples.confirm, 'Нет товаров', true)}
          {sample(examples.secondary, 'Второе действие', true)}
          {sample(examples.text, 'Текстовая кнопка', true)}
        </SpecimenGrid>
      </CatalogSection>
    </CatalogPage>
  );
}

const meta = {
  title: 'Дизайн-система / Кнопки',
  component: Buttons,
  parameters: { layout: 'fullscreen' },
  tags: ['!autodocs'],
} satisfies Meta<typeof Buttons>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Виды и состояния' };
const checkStates: Story['play'] = async ({ canvas }) => {
  const table = canvas.getByRole('table', { name: /Состояния кнопок/ });
  const sample = (state: string) =>
    table.querySelector<HTMLButtonElement>(
      '[data-preview="' + state + '"] button'
    )!;
  await waitFor(() =>
    expect(getComputedStyle(sample('hover')).backgroundColor).not.toBe(
      getComputedStyle(sample('default')).backgroundColor
    )
  );
  await expect(getComputedStyle(sample('active')).boxShadow).not.toBe(
    getComputedStyle(sample('hover')).boxShadow
  );
  await expect(getComputedStyle(sample('focus-visible')).outlineStyle).toBe(
    'solid'
  );
  await expect(sample('disabled')).toBeDisabled();
  await expect(sample('default').closest('[inert]')).not.toBeNull();
  await expect(sample('default').offsetWidth).toBe(
    canvas.getByRole('button', { name: 'Остаться' }).offsetWidth
  );
};
export const Mobile: Story = {
  name: 'Телефон',
  globals: responsiveStoryGlobals.Mobile,
  play: checkStates,
};
export const Tablet: Story = {
  name: 'Планшет',
  globals: responsiveStoryGlobals.Tablet,
  play: checkStates,
};
export const Desktop: Story = {
  name: 'Компьютер',
  globals: responsiveStoryGlobals.Desktop,
  play: checkStates,
};

export const Playground: StoryObj<typeof SiteButton> = {
  name: 'Настроить кнопку',
  args: {
    children: 'Продолжить',
    variant: 'primary',
    disabled: false,
    onClick: fn(),
  },
  argTypes: {
    children: { name: 'Надпись', control: 'text' },
    variant: {
      name: 'Вид',
      control: {
        type: 'radio',
        labels: {
          primary: 'Основная',
          secondary: 'Вторичная',
          checkout: 'Оформление',
          text: 'Текстовая',
        },
      },
      options: ['primary', 'secondary', 'checkout', 'text'],
    },
    disabled: { name: 'Недоступна', control: 'boolean' },
  },
  parameters: { layout: 'centered' },
  render: (args) => <SiteButton {...args} />,
};

export const Hold: Story = {
  name: 'Проверка удержания минуса',
  play: async ({ canvas, userEvent }) => {
    const minus = canvas.getByRole('button', {
      name: 'Уменьшить количество Пепперони',
    });
    await userEvent.click(minus);
    await expect(
      canvas.getByRole('status', { name: 'В корзине Пепперони' })
    ).toHaveTextContent('2');
    await userEvent.pointer({ keys: '[MouseLeft>]', target: minus });
    await expect(
      await canvas.findByRole('button', {
        name: /^Добавить Пепперони в корзину за [\d\s]+ ₽$/,
      })
    ).toBeVisible();
    await userEvent.pointer('[/MouseLeft]');
    await expect(
      canvas.queryByRole('status', { name: 'В корзине Пепперони' })
    ).toBeNull();
  },
};

export const Interaction: Story = {
  name: 'Проверка нажатий',
  play: async ({ canvas, userEvent }) => {
    await expect(
      canvas.getAllByText(/× .* px · текст/).length
    ).toBeGreaterThanOrEqual(7);
    await userEvent.click(canvas.getByRole('button', { name: 'Остаться' }));
    const feedback = canvas.getByRole('status', { name: 'Последнее действие' });
    await expect(feedback).toHaveTextContent('Остаться');
    await expect(
      canvas.getAllByRole('button', { name: 'Выйти' })[1]
    ).toBeDisabled();
    await userEvent.click(canvas.getByRole('button', { name: 'Закрыть' }));
    await expect(feedback).toHaveTextContent('Закрыть');
    await userEvent.click(canvas.getByText(/В корзину за/));
    await expect(
      canvas.getByRole('status', { name: 'В корзине Закат' })
    ).toHaveTextContent('1');
    await userEvent.click(
      canvas.getByRole('button', { name: 'Уменьшить количество Закат' })
    );
    await expect(canvas.getByText(/В корзину за/)).toBeVisible();
    const select = canvas.queryByRole('combobox', { name: 'Вид кнопки' });
    if (select) {
      await userEvent.selectOptions(select, 'Счётчик');
    } else {
      await userEvent.click(
        canvas.getByRole('button', { name: 'Корзина и диалоги' })
      );
      await expect(canvas.getByText('Всегда доступна')).toBeVisible();
      await userEvent.click(
        canvas.getByRole('button', { name: 'Добавление товара' })
      );
    }
    const limit = canvas
      .getByRole('table')
      .querySelector('[data-preview="disabled"] .plus');
    await expect(limit).toBeDisabled();

    if (select)
      await userEvent.selectOptions(select, examples.recommendationPlus.title);
    else
      await userEvent.click(
        canvas.getByRole('button', { name: 'Рекомендации' })
      );
    const table = canvas.getByRole('table', {
      name: /Состояния кнопок. Рекомендации/,
    });
    const plus = (state: string) =>
      table.querySelector<HTMLButtonElement>(
        `[data-preview="${state}"][data-preview-target="plus"] button:last-of-type`
      )!;
    const circle = (button: Element) =>
      getComputedStyle(button, '::before').backgroundColor;
    await waitFor(() =>
      expect(circle(plus('hover'))).not.toBe(circle(plus('default')))
    );
    await expect(circle(plus('active'))).not.toBe(circle(plus('hover')));
    await expect(circle(plus('active').parentElement!.firstElementChild!)).toBe(
      circle(plus('default'))
    );
    await expect(getComputedStyle(plus('focus-visible')).outlineStyle).toBe(
      'solid'
    );
    await expect(plus('disabled')).toBeDisabled();
    await expect(feedback).toHaveTextContent('Закрыть');
  },
};
