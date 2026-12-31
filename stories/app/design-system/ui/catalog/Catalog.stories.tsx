import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, waitFor, within } from 'storybook/test';
import { placeholder_img } from '@/site/shared/media/placeholder';
import { homeFixture } from '@stories/pages/home/model/fixtures';
import { HomeCatalog } from '@stories/pages/home/ui/HomeCatalog';
import { useBasket } from '@stories/widgets/cart/model/useBasket';
import { BoxItemHome } from '@stories/widgets/home/ui/product-grid/BoxItemHome';
import { sampleProduct } from '@stories/entities/product/model/fixtures';
import { ResponsiveImage } from '@stories/shared/ui/responsive-image/ResponsiveImage';
import {
  CatalogPage,
  CatalogSection,
  Specimen,
  SpecimenGrid,
} from '@stories/shared/lib/storybook/catalog/Catalog';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import '@stories/widgets/store-layout/ui/StoreLayout.scss';
import { SampleTabs } from './SampleTabs';

const { groups, tags, city, allergensUrl } = homeFixture;
const items = groups.flatMap((group) => group.items);
const examples = {
  menu: 'Категории и фильтры',
  category: 'Ссылка на категорию',
  new: 'Новинки',
  hit: 'Хиты',
  tag: 'По ингредиенту',
  loading: 'Загрузка',
  empty: 'Пустое меню',
  none: 'Нет совпадений',
  error: 'Ошибка',
  cards: 'Карточки',
  nutrition: 'Без БЖУ и PDF',
  photos: 'Фото',
  motion: 'Появление',
};
type Example = keyof typeof examples;
const products = ['376', '238', '205', '135', '63', '172'].map(sampleProduct);
const withoutNutrition: ReturnType<typeof sampleProduct> = {
  ...sampleProduct('33'),
  nutrition: undefined,
  calories: undefined,
  weight: '',
};
const descriptions: Record<Example, string> = {
  menu: 'Выберите метку или ингредиент. На телефоне фильтры открываются по кнопке с воронкой, а категории закрепляются при прокрутке.',
  category:
    'Переход по ссылке на категорию. На телефоне выбранный раздел выделен в обоих рядах меню. При закрытии карточки сохраняется позиция списка.',
  new: 'Переход по ссылке с параметром novinki открывает сразу отфильтрованное меню.',
  hit: 'Нажмите на выбранную метку ещё раз или очистите фильтр.',
  tag: 'У активного ингредиента появляется крестик. На телефоне воронка показывает количество фильтров.',
  loading: 'Телефон показывает одну колонку, планшет три, компьютер четыре.',
  empty: 'В выбранном городе нет доступных блюд.',
  none: 'В этой категории нет новинок. Очистите фильтр, чтобы увидеть все блюда категории.',
  error: 'Нажмите «Попробовать снова», чтобы вернуть меню.',
  cards:
    'Откройте «Морской сет» и нажмите «4 ролла», чтобы посмотреть состав и перейти к блюду. По кнопке «i» доступны таблица и PDF. У ролла «Закат» нет веса и пищевых данных.',
  photos:
    'Загрузка, повреждённое изображение и отсутствие файла. В карточке с несколькими метками сравните фон до и после добавления.',
  nutrition:
    'В таблице остаётся состав. Переключатель порций и ссылка на файл скрыты.',
  motion:
    'За 0,9 секунды непрозрачность меняется от 0 до 100 %, масштаб от 90 до 100 %. При уменьшенном движении карточка сразу видна.',
};

function Photos() {
  const [pending, setPending] = useState(true);
  const props = {
    width: 366,
    height: 366,
    fallbackSrc: placeholder_img,
    loading: 'eager' as const,
  };
  return (
    <div className="ds-market-photos">
      <SpecimenGrid>
        <Specimen title={pending ? 'Загрузка' : 'Загружено'}>
          <ResponsiveImage
            {...props}
            src={products[0].img_app}
            alt="Новогодний сет"
            pending={pending}
          />
          <button type="button" onClick={() => setPending((value) => !value)}>
            {pending ? 'Завершить загрузку' : 'Показать загрузку'}
          </button>
        </Specimen>
        <Specimen title="Ошибка загрузки">
          <ResponsiveImage
            {...props}
            src="data:image/png;base64,AAAA"
            alt="Повреждённое фото"
          />
        </Specimen>
        <Specimen title="Без файла">
          <ResponsiveImage {...props} alt="Фото отсутствует" />
        </Specimen>
      </SpecimenGrid>
    </div>
  );
}

function Appearance() {
  const [motion, setMotion] = useState<'start' | 'end' | 'play'>('end');
  const [revision, setRevision] = useState(0);
  return (
    <>
      <SampleTabs
        label="Появление карточки"
        options={{
          start: 'Начало · 0 %',
          play: 'Повторить',
          end: 'Конец · 100 %',
        }}
        selected={motion}
        onSelect={(next) => {
          setMotion(next);
          setRevision((value) => value + 1);
        }}
      />
      <div
        className="ds-market-motion"
        data-motion={motion}
        inert={motion === 'start'}
      >
        <BoxItemHome key={revision} cards={[products[0]]} catalog={items} />
      </div>
    </>
  );
}

function CatalogExamples({ initial = 'menu' }: { initial?: Example }) {
  const [example, setExample] = useState(initial);
  const [category, setCategory] = useState('12');
  const { cart, changeQuantity, applyPromo } = useBasket(items, {}, city);
  const none = example === 'none';
  const linked = example === 'category';
  const displayGroups = linked
    ? groups.filter(
        (group) => group.id === category || group.main_id === category
      )
    : none
      ? [{ ...groups[0], items: [sampleProduct('238')] }]
      : groups;
  const loading = example === 'loading' || example === 'error';
  const gallery =
    example === 'cards' || example === 'photos' || example === 'nutrition';
  const cards =
    example === 'nutrition'
      ? [withoutNutrition]
      : example === 'photos'
        ? [
            products[0],
            { ...products[1], img_app: '' },
            { ...products[2], img_app: 'data:image/png;base64,AAAA' },
          ]
        : [
            ...products,
            withoutNutrition,
            { ...sampleProduct('40'), count_part: '' },
          ];
  return (
    <CatalogPage
      title="Каталог"
      description="Проверяйте фильтры, варианты карточек и окна блюд на ширине сайта. Количество сохраняется при переключении примеров."
    >
      <SampleTabs<Example>
        label="Примеры каталога"
        options={examples}
        selected={example}
        onSelect={setExample}
      />
      <CatalogSection
        title={examples[example]}
        description={descriptions[example]}
      >
        {example === 'photos' && <Photos />}
        {example === 'motion' ? (
          <Appearance />
        ) : (
          <div className="ds-market-stage store-home">
            {gallery ? (
              <div className="store-home__section">
                <BoxItemHome
                  cards={cards}
                  counts={cart.counts}
                  catalog={cart.catalog}
                  onQuantityChange={changeQuantity}
                  allergensUrl={example === 'nutrition' ? '' : allergensUrl}
                />
              </div>
            ) : (
              <HomeCatalog
                as="div"
                key={example + category}
                cart={cart}
                city={city}
                changeQuantity={changeQuantity}
                applyPromo={applyPromo}
                groups={example === 'empty' ? [] : displayGroups}
                tags={tags}
                allergensUrl={allergensUrl}
                routeCategory={
                  linked ? category : none ? groups[0].id : undefined
                }
                navigationGroups={
                  linked ? groups : none ? displayGroups : undefined
                }
                onCategory={linked ? setCategory : undefined}
                novinki={example === 'new'}
                initialFilter={
                  example === 'hit'
                    ? 'hit'
                    : example === 'tag'
                      ? 16
                      : none
                        ? 'new'
                        : undefined
                }
                status={loading ? example : 'ready'}
                onRetry={() => setExample('menu')}
              />
            )}
          </div>
        )}
      </CatalogSection>
    </CatalogPage>
  );
}

const meta = {
  title: 'Дизайн-система / Каталог',
  component: CatalogExamples,
  tags: ['!autodocs'],
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof CatalogExamples>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Категории и фильтры' };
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
export const CategoryLink: Story = {
  name: 'Вход в категорию и возврат из карточки',
  args: { initial: 'category' },
  globals: responsiveStoryGlobals.Mobile,
  play: async ({ canvas, canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    const navigation = canvas.queryByRole('group', { name: 'Подкатегории' });
    if (navigation)
      await expect(
        within(navigation).getByRole('button', { name: /Запеч/ })
      ).toHaveAttribute('aria-current', 'location');
    const dish = canvas.getAllByRole('button', { name: /^Открыть / })[2];
    dish.scrollIntoView({ block: 'center' });
    dish.focus({ preventScroll: true });
    const before = window.scrollY;
    await userEvent.keyboard('{Enter}');
    await body.findByRole('dialog');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(dish).toHaveFocus());
    await expect(window.scrollY).toBe(before);
  },
};
export const Novinki: Story = {
  name: 'Вход по ссылке с novinki',
  args: { initial: 'new' },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('article', { name: 'Новогодний сет' })
    ).toBeInTheDocument();
    await expect(
      canvas.queryByRole('article', { name: 'Морской сет' })
    ).toBeNull();
  },
};
export const NoMatches: Story = {
  name: 'Нет совпадений',
  args: { initial: 'none' },
};
export const ClearFilter: Story = {
  name: 'Нет совпадений и сброс',
  args: { initial: 'none' },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(canvas.getByText('По этому фильтру блюд нет')).toBeVisible();
    const filter = canvas.queryByRole('button', { name: 'Фильтры: выбрано 1' });
    if (filter) await userEvent.click(filter);
    await userEvent.click(
      await body.findByRole('button', { name: 'Сбросить фильтр Новинка' })
    );
    await expect(
      canvas.getByRole('article', { name: 'Морской сет' })
    ).toBeInTheDocument();
  },
};
export const Loading: Story = {
  name: 'Загрузка',
  args: { initial: 'loading' },
};
export const Empty: Story = {
  name: 'Нет блюд в городе',
  args: { initial: 'empty' },
};
export const ErrorState: Story = {
  name: 'Ошибка загрузки',
  args: { initial: 'error' },
};
export const Retry: Story = {
  name: 'Ошибка и повторная загрузка',
  args: { initial: 'error' },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole('button', { name: 'Попробовать снова' })
    );
    await expect(canvas.queryByRole('alert')).toBeNull();
    await expect(canvas.getAllByRole('article').length).toBeGreaterThan(0);
  },
};
export const Cards: Story = {
  name: 'Карточки и характеристики',
  args: { initial: 'cards' },
};
export const PhotosAndBadges: Story = {
  name: 'Фото и метки',
  args: { initial: 'photos' },
  play: async ({ canvas, userEvent }) => {
    const photo = canvas.getByAltText('Повреждённое фото');
    await waitFor(() =>
      expect(photo.closest('.ResponsiveImage')).toHaveAttribute(
        'data-image-state',
        'error'
      )
    );
    await expect(
      canvas.getByAltText('Фото отсутствует').closest('.ResponsiveImage')
    ).toHaveAttribute('data-image-state', 'missing');
    await userEvent.click(
      canvas.getByRole('button', { name: 'Завершить загрузку' })
    );
    await waitFor(() =>
      expect(
        canvas.getAllByAltText('Новогодний сет')[0].closest('.ResponsiveImage')
      ).toHaveAttribute('data-image-state', 'loaded')
    );
    await userEvent.click(
      canvas.getByRole('button', { name: 'Показать загрузку' })
    );
  },
};
export const Motion: Story = {
  name: 'Появление карточки',
  args: { initial: 'motion' },
};
export const NoNutrition: Story = {
  name: 'Без БЖУ и ссылки на PDF',
  args: { initial: 'nutrition' },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      canvas.getByRole('button', { name: 'Открыть Закат' })
    );
    await userEvent.click(
      await body.findByRole('button', { name: 'Пищевая ценность' })
    );
    await expect(
      await body.findByText('Нет данных о пищевой ценности')
    ).toBeInTheDocument();
    await expect(body.queryByRole('link', { name: /PDF/ })).toBeNull();
    await expect(
      body.queryByRole('button', { name: 'на всё блюдо' })
    ).toBeNull();
  },
};
export const SetContents: Story = {
  name: 'Состав сета и вложенное блюдо',
  args: { initial: 'cards' },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      canvas.getByRole('button', { name: 'Открыть Морской сет' })
    );
    await userEvent.click(await body.findByRole('button', { name: '4 ролла' }));
    const first = products[1].rollsData![0].name;
    await userEvent.click(
      await body.findByRole('button', { name: 'Открыть ' + first })
    );
    await expect(
      await body.findByRole('dialog', { name: first })
    ).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await expect(
      await body.findByRole('button', { name: 'Открыть ' + first })
    ).toBeVisible();
  },
};
export const Nutrition: Story = {
  name: 'Таблица пищевой ценности',
  args: { initial: 'cards' },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      canvas.getByRole('button', { name: 'Открыть Пепперони' })
    );
    await userEvent.click(
      await body.findByRole('button', { name: 'Пищевая ценность' })
    );
    await userEvent.click(
      await body.findByRole('button', { name: 'на всё блюдо' })
    );
    await expect(
      body.getByRole('button', { name: 'на всё блюдо' })
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(body.getByText(/Размер заготовки/)).toBeInTheDocument();
  },
};
