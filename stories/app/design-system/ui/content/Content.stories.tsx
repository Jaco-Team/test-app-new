import { useState } from 'react';
import { expect, fireEvent, waitFor } from 'storybook/test';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import {
  CatalogPage,
  CatalogSection,
} from '@stories/shared/lib/storybook/catalog/Catalog';
import { AboutCafeLooks } from '@/storefront/widgets/about/ui/AboutCafeLooks';
import { homeFixture } from '@stories/pages/home/model/fixtures';
import { Storefront } from '../../../storefront/ui/Storefront';
import DeliveryTitle from '@/storefront/pages/home/ui/DeliveryTitle';
import PreFooterText from '@/storefront/pages/home/ui/PreFooterText';
import { SampleTabs } from '../catalog/SampleTabs';
import '@stories/pages/home/ui/HomePage.scss';
import '@stories/pages/about/ui/AboutPagePC.scss';
import './Content.scss';

const pages = {
  about: 'Оглавление',
  document: 'Документы',
  terms: 'Оферта',
  details: 'Реквизиты',
  sitemap: 'Карта сайта',
};
const paths = {
  about: 'about',
  document: 'document',
  terms: 'publichnaya-oferta',
  details: 'company-details',
  sitemap: 'sitemap',
};
const texts = {
  full: 'С разворачиванием',
  short: 'Без разворачивания',
  empty: 'Пустые поля',
};

function Content({ initial = 'about' }: { initial?: keyof typeof pages }) {
  const [page, select] = useState(initial);
  const [text, choose] = useState<keyof typeof texts>('full');
  const html =
    text === 'full'
      ? homeFixture.page.content
      : text === 'short'
        ? '<p>Самовывоз и доставка из ближайшего кафе.</p>'
        : '';
  return (
    <>
      <CatalogPage
        title="Текст и навигация"
        description="Проверьте раскрытие текста и переходы по ссылкам. Содержимое выбранного раздела показано ниже в окружении сайта."
      >
        <CatalogSection title="Заголовок и текст главной">
          <SampleTabs<keyof typeof texts>
            label="Длина текста"
            options={texts}
            selected={text}
            onSelect={choose}
          />
          {text === 'empty' && (
            <p role="status">
              При пустых полях заголовок и описание не занимают места.
            </p>
          )}
          <div className="ds-content-example store-home" key={text}>
            <DeliveryTitle
              text={text === 'empty' ? '' : homeFixture.page.page_h}
            />
            <PreFooterText htmlContent={html} />
          </div>
        </CatalogSection>
        <CatalogSection
          title="Навигация по разделам"
          description="Список документов открывается на телефоне. На широком экране выберите документ в меню шапки."
        >
          <SampleTabs<keyof typeof pages>
            label="Страница"
            options={pages}
            selected={page}
            onSelect={select}
          />
        </CatalogSection>
      </CatalogPage>
      <div className="ds-case-preview">
        <Storefront
          key={page}
          path={'/togliatti/' + paths[page]}
          authenticated={false}
        />
      </div>
    </>
  );
}

const meta = {
  title: 'Дизайн-система / Контент',
  component: Content,
  parameters: { layout: 'fullscreen' },
  tags: ['!autodocs'],
} satisfies Meta<typeof Content>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = { name: 'Текст и навигация' };
export const Mobile: Story = {
  name: 'Телефон',
  globals: responsiveStoryGlobals.Mobile,
  args: { initial: 'document' },
};
export const Tablet: Story = {
  name: 'Планшет',
  globals: responsiveStoryGlobals.Tablet,
  args: { initial: 'terms' },
};
export const Desktop: Story = {
  name: 'Компьютер',
  globals: responsiveStoryGlobals.Desktop,
};
export const Sitemap: Story = {
  name: 'Ссылки на разделы и блюда',
  render: () => <Storefront path="/togliatti/sitemap" />,
};
export const Document: Story = {
  name: 'Документ и хлебные крошки',
  render: () => <Storefront path="/togliatti/instpayorders" />,
};
export const Gallery: Story = {
  name: 'Галерея интерьеров',
  render: () => (
    <div className="story-about">
      <div className="aboutPagePCWrap">
        <div className="PAGEabout">
          <section>
            <AboutCafeLooks />
          </section>
        </div>
      </div>
    </div>
  ),
  play: async ({ canvas, userEvent }) => {
    const gallery = await canvas.findByLabelText('Интерьеры кафе');
    gallery.scrollIntoView({ block: 'center' });
    await userEvent.hover(gallery);
    await expect(
      canvas.queryByRole('button', { name: /показ фото/ })
    ).toBeNull();
    const currentSlide = () =>
      gallery.querySelector('.swiper-slide-active img');
    await waitFor(() => expect(currentSlide()).toBeVisible());
    const first = currentSlide();
    // Swiper читает числовой keyCode, который userEvent.keyboard не заполняет.
    await fireEvent.keyDown(gallery, { key: 'ArrowRight', keyCode: 39 });
    await waitFor(() => {
      expect(currentSlide()).toBeVisible();
      expect(currentSlide()).not.toBe(first);
    });
  },
};
export const Expand: Story = {
  name: 'Раскрытие и пустые данные',
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Подробнее' })
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Свернуть' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Пустые поля' }));
    await expect(
      canvas.queryByRole('button', { name: 'Подробнее' })
    ).toBeNull();
    await expect(canvas.getByText(/не занимают места/)).toBeVisible();
  },
};
