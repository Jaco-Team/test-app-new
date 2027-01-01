import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, waitFor, within } from 'storybook/test';
import { PromotionsContent } from '@stories/pages/promotions/ui/PromotionsContent';
import { BannerList } from '@stories/widgets/home/ui/banner-list/BannerList';
import {
  banners,
  comboBanner,
} from '@stories/widgets/home/ui/banner-list/banners';
import type { Banner } from '@/storefront/widgets/home/ui/banner-list/model/types';
import {
  promotionCatalog,
  promotionsForCity,
  type Promotion,
} from '@stories/widgets/promotions/model/fixtures';
import { useBasket } from '@stories/widgets/cart/model/useBasket';
import {
  CatalogPage,
  CatalogSection,
} from '@stories/shared/lib/storybook/catalog/Catalog';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { SampleTabs } from './SampleTabs';

const examples = {
  carousel: 'Карусель',
  single: 'Один баннер',
  video: 'Видео',
  failed: 'Сбой видео',
  combo: 'Комбо',
  rejected: 'Недоступный код',
  list: 'Список акций',
  empty: 'Пустой список',
  gift: 'Подарок',
  price: 'Специальная цена',
  discount: 'Скидка',
};
type Example = keyof typeof examples;
const descriptions: Record<Example, string> = {
  carousel:
    'Листайте баннеры с помощью стрелок, точек или жеста. Нажмите на иллюстрацию, чтобы открыть условия и состав.',
  single: 'Когда предложение одно, навигация скрыта.',
  video:
    'Активный ролик играет четыре секунды без звука. После окончания откроется следующий слайд. В условиях ролик повторяется. При уменьшенном движении остаётся заставка.',
  failed:
    'При ошибке загрузки вместо видео остаётся иллюстрация и карусель продолжает показ.',
  combo:
    'Откройте условия акции и примените промокод. В корзине примера появятся оба блюда.',
  rejected: 'Откройте условия и попробуйте применить недоступный промокод.',
  list: 'Нажмите на иллюстрацию, чтобы открыть или закрыть отдельную страницу. Состав и предложения зависят от города.',
  empty: 'В городе нет доступных предложений.',
  gift: 'Тестовое предложение с двумя подарками. У бесплатного нет цены, у второго цена указана без счётчика.',
  price:
    'Тестовое предложение с отдельной ценой. Выберите количество и примените акцию.',
  discount: 'Тестовая скидка без списка блюд. Применяется отдельной кнопкой.',
};
const film: Banner = {
  ...banners[0],
  type_illustration: 'video',
  video: new URL('./wide.webm', import.meta.url).href,
  videoMobile: new URL('./portrait.webm', import.meta.url).href,
};
const unavailable = 'data:video/webm;base64,AAAA';
const broken: Banner = {
  ...film,
  video: unavailable,
  videoMobile: unavailable,
};

function bannerExamples(example: Example, city: string): Banner[] {
  const available = banners.filter(
    (banner) => !banner.city || banner.city === city
  );
  switch (example) {
    case 'carousel':
      return available;
    case 'single':
      return [available[0]];
    case 'video':
      return [film, banners[2], banners[3]];
    case 'failed':
      return [broken, banners[2], banners[3]];
    case 'combo':
    case 'rejected':
      return [comboBanner];
    default:
      return [];
  }
}

function customOffers(example: Example, city: string): Promotion[] | undefined {
  const source = promotionsForCity(city)[0];
  const [first, second] = source.items;
  switch (example) {
    case 'empty':
      return [];
    case 'gift':
      return [
        {
          ...source,
          title: 'Подарки к заказу',
          text: '<p>Первое блюдо бесплатно. Второе можно получить за 1 ₽.</p>',
          info: {
            promo_action: 2,
            name: 'ПОДАРОК',
            items_add: [
              { ...first, price: '0' },
              { ...second, price: '1' },
            ],
          },
        },
      ];
    case 'price':
      return [
        {
          ...source,
          title: 'Блюдо по специальной цене',
          text: '<p>Стоимость блюда по акции — 499 ₽.</p>',
          info: {
            promo_action: 3,
            name: 'ЦЕНА',
            items_on_price: [{ ...second, price: '499' }],
          },
        },
      ];
    case 'discount':
      return [
        {
          ...source,
          info: { promo_action: 1, name: 'СКИДКА' },
          title: 'Скидка на заказ',
          text: '<p>Скидка 10 % на весь заказ.</p>',
          items: [],
        },
      ];
    default:
      return undefined;
  }
}

function PromoExample({ example, city }: { example: Example; city: string }) {
  const [paused, setPaused] = useState(false);
  const [slug, setSlug] = useState('');
  const [applied, setApplied] = useState(false);
  const { cart, changeQuantity, applyPromo } = useBasket(
    promotionCatalog(city),
    {},
    city
  );
  const list = bannerExamples(example, city);
  const offers = customOffers(example, city);
  const applyOffer = (code: string) => {
    if (example === 'rejected') return false;
    if (offers?.[0]?.info) return offers[0].info.name === code;
    const valid = applyPromo(code);
    if (list.length) setApplied(valid);
    return valid;
  };

  return (
    <CatalogSection
      title={examples[example]}
      description={descriptions[example]}
      actions={
        list.length > 1 && (
          <div className="ds-market-tabs">
            <button type="button" onClick={() => setPaused(!paused)}>
              {paused ? 'Продолжить показ' : 'Пауза'}
            </button>
          </div>
        )
      }
    >
      {applied && (
        <p role="status">Промокод активирован. В корзине {cart.count} шт.</p>
      )}
      <div className="ds-market-stage">
        {list.length ? (
          <BannerList
            bannerList={list}
            catalog={cart.catalog}
            counts={cart.counts}
            paused={paused}
            onApplyPromo={applyOffer}
            onQuantityChange={changeQuantity}
          />
        ) : (
          <PromotionsContent
            as="div"
            offers={offers}
            slug={slug}
            city={city}
            onSelect={setSlug}
            counts={cart.counts}
            onApply={applyOffer}
            onQuantityChange={changeQuantity}
          />
        )}
      </div>
    </CatalogSection>
  );
}

function Promotions({ initial = 'carousel' }: { initial?: Example }) {
  const [example, setExample] = useState(initial);
  const [city, setCity] = useState('Тольятти');
  const currentCity =
    example === 'list' || example === 'carousel' ? city : 'Тольятти';
  return (
    <CatalogPage
      title="Акции"
      description="Баннеры, условия предложений и применение промокодов. В примерах используются локальные данные."
    >
      <SampleTabs<Example>
        label="Примеры акций"
        options={examples}
        selected={example}
        onSelect={setExample}
      />
      {(example === 'list' || example === 'carousel') && (
        <SampleTabs
          label="Город"
          options={{ Тольятти: 'Тольятти', Самара: 'Самара' }}
          selected={city}
          onSelect={(value) => setCity(value)}
        />
      )}
      <PromoExample
        example={example}
        city={currentCity}
        key={example + currentCity}
      />
    </CatalogPage>
  );
}

const meta = {
  title: 'Дизайн-система / Акции',
  component: Promotions,
  tags: ['!autodocs'],
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof Promotions>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Баннеры и условия' };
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
export const Single: Story = {
  name: 'Один баннер',
  args: { initial: 'single' },
};
export const Video: Story = {
  name: 'Видео и пауза',
  args: { initial: 'video' },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    const opener = canvas.getByRole('button', { name: film.title });
    const video = opener.querySelector('video')!;
    await expect(video).toBeInTheDocument();
    await userEvent.click(canvas.getByRole('button', { name: 'Пауза' }));
    await waitFor(() => expect(video.paused).toBe(true));
    await userEvent.click(opener);
    const dialog = await body.findByRole('dialog', { name: film.title });
    await expect(dialog.querySelector('video')).toHaveAttribute('loop');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull());
    await userEvent.click(
      canvas.getByRole('button', { name: 'Продолжить показ' })
    );
  },
};
export const Fallback: Story = {
  name: 'Ошибка воспроизведения',
  args: { initial: 'failed' },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByRole('img', { name: broken.title })
    ).toBeVisible();
  },
};
export const Combo: Story = {
  name: 'Применить комбо',
  args: { initial: 'combo' },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(
      canvas.getByRole('button', { name: comboBanner.title })
    );
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      await body.findByRole('button', { name: 'Воспользоваться акцией' })
    );
    await expect(
      await canvas.findByText('Промокод активирован. В корзине 2 шт.')
    ).toBeInTheDocument();
  },
};
export const Rejected: Story = {
  name: 'Недоступный промокод',
  args: { initial: 'rejected' },
};
export const List: Story = {
  name: 'Акции двух городов',
  args: { initial: 'list' },
};
export const Empty: Story = {
  name: 'Пустой список',
  args: { initial: 'empty' },
};
export const Gift: Story = {
  name: 'Подарки с ценой и без',
  args: { initial: 'gift' },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText('1 ₽')).toBeVisible();
    await expect(canvas.queryByText('0 ₽')).toBeNull();
    await expect(
      canvas.queryByRole('button', { name: /в корзину/ })
    ).toBeNull();
    await userEvent.click(
      canvas.getByRole('button', { name: 'Воспользоваться акцией' })
    );
    await expect(canvas.getByText('Промокод активирован')).toBeVisible();
  },
};
export const SpecialPrice: Story = {
  name: 'Товар за особую цену',
  args: { initial: 'price' },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole('button', { name: /Добавить .* в корзину/ })
    );
    await expect(
      canvas.getByRole('status', { name: /В корзине/ })
    ).toHaveTextContent('1');
  },
};
export const Discount: Story = {
  name: 'Скидка на заказ',
  args: { initial: 'discount' },
};
