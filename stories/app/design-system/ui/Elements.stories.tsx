import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, waitFor, within } from 'storybook/test';
import { placeholder_img } from '@/storefront/shared/media/placeholder';
import { useHomeMobileLayout } from '@/storefront/shared/lib/useHomeMobileLayout';
import { sampleProduct } from '@stories/entities/product/model/fixtures';
import { Badge } from '@stories/entities/product/ui/badge/Badge';
import { ProductSample } from '@stories/entities/product/ui/product-card/ProductSample';
import {
  CatalogPage,
  CatalogSection,
  Specimen,
  SpecimenGrid,
} from '@stories/shared/lib/storybook/catalog/Catalog';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { ModalAlert } from '@/storefront/shared/ui/alert/ModalAlert';
import { SiteButton } from '@/storefront/shared/ui/button/SiteButton';
import { ResponsiveImage } from '@stories/shared/ui/responsive-image/ResponsiveImage';
import './Elements.scss';

const badges = [
  ['new', 'Новинка'],
  ['hit', 'Хит'],
  ['updated', 'Обновлено'],
  ['hot', 'Остро'],
  ['sale', 'Скидка'],
] as const;
const product = sampleProduct('33');

function Elements() {
  const mobile = useHomeMobileLayout();
  const [notice, setNotice] = useState<'success' | 'error'>();
  return (
    <CatalogPage
      title="Элементы"
      description="Метки, цены, счётчики и уведомления. Изменения количества действуют только в выбранном примере."
    >
      <CatalogSection
        title="Метки товара"
        description="В каждой паре показаны обычный и компактный варианты."
      >
        <div className="ds-labels">
          {badges.map(([type, title]) => (
            <Specimen key={type} title={title} code={'Badge · ' + type}>
              <Badge type={type} size="big" />
              <Badge type={type} size="small" view="mobile" />
            </Specimen>
          ))}
        </div>
      </CatalogSection>
      <CatalogSection
        title="Цена и количество"
        description="Нажмите на цену. Когда количество вернётся к нулю, вместо счётчика снова появится цена."
      >
        <SpecimenGrid>
          <Specimen title="Добавить товар" code="ProductAction">
            <ProductSample item={product} />
          </Specimen>
          <Specimen title="В корзине" code="QuantityControl">
            <ProductSample item={sampleProduct('172')} initialCount={2} />
          </Specimen>
          <Specimen title="Достигнут лимит" code="QuantityControl · limit">
            <ProductSample item={sampleProduct('221')} initialCount={99} />
          </Specimen>
        </SpecimenGrid>
      </CatalogSection>
      <CatalogSection title="Фотография товара">
        <SpecimenGrid>
          <Specimen title="Есть фото" code="ResponsiveImage">
            <div className="ds-photo">
              <ResponsiveImage
                src={product.img_app}
                alt={product.name}
                width={585}
                height={585}
                fallbackSrc={placeholder_img}
              />
            </div>
          </Specimen>
          <Specimen
            title="Фото отсутствует"
            code="ResponsiveImage · fallbackSrc"
          >
            <div className="ds-photo">
              <ResponsiveImage
                alt="Нет фотографии"
                width={585}
                height={585}
                fallbackSrc={placeholder_img}
              />
            </div>
          </Specimen>
          <Specimen title="Фото с меткой" code="ResponsiveImage + Badge">
            <div className="ds-photo">
              <ResponsiveImage
                src={sampleProduct('172').img_app}
                alt="Атлантида сет"
                width={585}
                height={585}
                fallbackSrc={placeholder_img}
              />
              <Badge type="hit" size={mobile ? 'small' : 'big'} />
            </div>
          </Specimen>
        </SpecimenGrid>
      </CatalogSection>
      <CatalogSection
        title="Уведомления"
        description="Сообщение появляется над страницей. Его можно закрыть крестиком или клавишей Esc."
      >
        <div className="ds-notices">
          <SiteButton variant="secondary" onClick={() => setNotice('success')}>
            Показать успех
          </SiteButton>
          <SiteButton variant="secondary" onClick={() => setNotice('error')}>
            Показать ошибку
          </SiteButton>
        </div>
      </CatalogSection>
      {notice && (
        <ModalAlert
          success={notice === 'success'}
          onClose={() => setNotice(undefined)}
          message={
            notice === 'success'
              ? 'Промокод активирован'
              : 'Необходимо выбрать адрес доставки'
          }
        />
      )}
    </CatalogPage>
  );
}

const meta = {
  title: 'Дизайн-система / Элементы',
  component: Elements,
  parameters: { layout: 'fullscreen' },
  tags: ['!autodocs'],
} satisfies Meta<typeof Elements>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Метки, счётчики и уведомления' };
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

export const Actions: Story = {
  name: 'Проверка состояний',
  play: async ({ canvasElement, canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole('button', {
        name: /^Добавить Закат в корзину за [\d\s]+ ₽$/,
      })
    );
    await expect(
      canvas.getByRole('status', { name: 'В корзине Закат' })
    ).toHaveTextContent('1');
    await expect(
      canvas.getByRole('button', { name: 'Увеличить количество Мадейра сет' })
    ).toBeDisabled();
    await userEvent.click(
      canvas.getByRole('button', { name: 'Показать ошибку' })
    );
    const alert = within(
      await within(canvasElement.ownerDocument.body).findByRole('alertdialog')
    );
    await waitFor(() =>
      expect(alert.getByText('Необходимо выбрать адрес доставки')).toBeVisible()
    );
    await userEvent.click(
      alert.getByRole('button', { name: 'Закрыть уведомление' })
    );
  },
};
