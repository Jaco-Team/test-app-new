import { useEffect, useState } from 'react';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, waitFor, within } from 'storybook/test';
import { useHomeMobileLayout } from '@/storefront/shared/lib/useHomeMobileLayout';
import {
  CatalogPage,
  CatalogSection,
} from '@stories/shared/lib/storybook/catalog/Catalog';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { BlockingLoader } from '@/storefront/shared/ui/blocking-loader/BlockingLoader';
import { ModalAlert } from '@/storefront/shared/ui/alert/ModalAlert';
import { CityDialog } from '@stories/features/city/ui/CityDialog';
import { ProductModal } from '@stories/entities/product/ui/product-modal/ProductModal';
import { homeFixture } from '@stories/pages/home/model/fixtures';
import { useBasket } from '@stories/widgets/cart/model/useBasket';
import { BasketPanel } from '@stories/widgets/cart/ui/basket/BasketPanel';
import { Measurements } from './Measurements';
import '../CaseGallery.scss';

const items = homeFixture.groups.flatMap((group) => group.items);
const examples = {
  city: 'Выбор города',
  dish: 'Состав сета и БЖУ',
  cart: 'Корзина',
  ok: 'Короткое сообщение',
  error: 'Длинное сообщение',
  pending: 'Успешная проверка',
  failure: 'Сбой проверки',
};
type Example = keyof typeof examples;
function Overlays({
  initial,
  paused = false,
}: {
  initial?: Example;
  paused?: boolean;
}) {
  const mobile = useHomeMobileLayout();
  const [city, choose] = useState('Тольятти');
  const [active, select] = useState(initial);
  const [frozen, freeze] = useState(paused);
  const [productId, selectProduct] = useState('172');
  const { cart, changeQuantity, applyPromo } = useBasket(
    items,
    { '172': 1, '83': 1 },
    city
  );
  const product = (id: string) => cart.catalog.find((item) => item.id === id)!;
  const close = () => select(undefined);
  const pending = active === 'pending' || active === 'failure';
  useEffect(() => {
    if (!pending) return;
    const timer = window.setTimeout(
      () => select(active === 'failure' ? 'error' : 'ok'),
      1500
    );
    return () => window.clearTimeout(timer);
  }, [active, pending]);
  const actions = (keys: Example[]) => (
    <div className="ds-case-list">
      {keys.map((key) => (
        <button
          key={key}
          type="button"
          aria-pressed={active === key}
          disabled={pending}
          onClick={() => {
            freeze(false);
            selectProduct('172');
            select(key);
          }}
        >
          {examples[key]}
        </button>
      ))}
    </div>
  );
  return (
    <CatalogPage
      title="Окна и панели"
      description="Проверьте прокрутку, Esc, нажатие по фону и возврат фокуса. На телефоне выбор города открывается снизу."
    >
      <CatalogSection
        title="Открытие и вложенные экраны"
        description="В сете откройте список роллов или пищевую ценность. В корзине перейдите к оформлению."
      >
        {actions(['city', 'dish', 'cart'])}
      </CatalogSection>
      <CatalogSection
        title="Уведомления"
        description="Уведомление закроется через 8 секунд. Повторное нажатие запускает таймер заново."
      >
        {actions(['ok', 'error'])}
      </CatalogSection>
      <CatalogSection
        title="Ожидание"
        description="Во время проверки повторное нажатие и закрытие клавишей Esc заблокированы."
      >
        {actions(['pending', 'failure'])}
      </CatalogSection>
      <Measurements
        product={product('83')}
        onCount={changeQuantity}
        onOpen={() => {
          selectProduct('83');
          select('dish');
        }}
      />
      {active === 'city' && (
        <CityDialog city={city} onClose={close} onCityChange={choose} />
      )}
      {active === 'dish' && (
        <ProductModal
          isOpen
          product={product(productId)}
          onClose={close}
          catalog={cart.catalog}
          allergensUrl={homeFixture.allergensUrl}
          onProductQuantityChange={changeQuantity}
          onQuantityChange={(value) => changeQuantity(productId, value)}
        />
      )}
      {active === 'cart' && (
        <BasketPanel
          open
          startCheckout={mobile}
          city={city}
          onCityChange={choose}
          onClose={close}
          cart={cart}
          onQuantityChange={changeQuantity}
          onApplyPromo={applyPromo}
          recommendations={homeFixture.cartRecommendationIds.map(product)}
        />
      )}
      {pending && <BlockingLoader label="Проверяем заказ" />}
      {(active === 'ok' || active === 'error') && (
        <ModalAlert
          paused={frozen}
          success={active === 'ok'}
          onClose={close}
          message={
            active === 'ok'
              ? 'Заказ проверен'
              : 'Не удалось проверить заказ. Состав корзины сохранился. Проверьте подключение к интернету и попробуйте ещё раз.'
          }
        />
      )}
    </CatalogPage>
  );
}
const meta = {
  title: 'Дизайн-система / Окна и панели',
  component: Overlays,
  parameters: { layout: 'fullscreen' },
  tags: ['!autodocs'],
} satisfies Meta<typeof Overlays>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = { name: 'Виды и размеры' };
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
export const Short: Story = {
  name: 'Успех, таймер остановлен',
  args: { initial: 'ok', paused: true },
};
export const Long: Story = {
  name: 'Ошибка, таймер остановлен',
  args: { initial: 'error', paused: true },
};
export const Blocking: Story = {
  name: 'Блокировка и повторное действие',
  play: async ({ canvas, canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    const trigger = canvas.getByRole('button', { name: examples.failure });
    await userEvent.click(trigger);
    await userEvent.keyboard('{Escape}');
    await expect(trigger).toBeDisabled();
    await expect(
      body.getByRole('progressbar', { name: 'Проверяем заказ' })
    ).toBeVisible();
    await waitFor(() => expect(body.getByRole('alertdialog')).toBeVisible(), {
      timeout: 3500,
    });
    await userEvent.click(
      body.getByRole('button', { name: 'Закрыть уведомление' })
    );
    await expect(trigger).toBeEnabled();
  },
};
export const ReturnFocus: Story = {
  name: 'Закрытие и возврат фокуса',
  play: async ({ canvas, canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    const trigger = canvas.getByRole('button', { name: examples.city });
    await userEvent.click(trigger);
    await waitFor(() => expect(body.getByRole('dialog')).toBeVisible());
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};
