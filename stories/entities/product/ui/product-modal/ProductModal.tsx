import { useState } from 'react';
import { useMediaQuery } from '@/storefront/shared/ui/PageMaterial';
import { placeholder_img } from '@/storefront/shared/media/placeholder';
import { BREAKPOINTS } from '@/storefront/shared/lib/layout/breakpoints';
import { allergensUrl as defaultAllergensUrl } from '@stories/shared/lib/storybook/siteLinks';
import { ResponsiveImage } from '@stories/shared/ui/responsive-image/ResponsiveImage';
import { createProductImageSources } from '../../model/productImage';
import { ProductDialog } from '@/storefront/entities/product/ui/product-modal/ProductDialog';
import { Recommendations } from './Recommendations';
import type {
  ProductModalProps,
  ProductSection,
  RenderProductImage,
} from '@/storefront/entities/product';
import '../badge/Badge.scss';
import './ProductModal.scss';

const renderImage: RenderProductImage = ({ src, alt, role, mobile }) => {
  const image = createProductImageSources(src, role);
  const hero = role === 'hero';
  return (
    <ResponsiveImage
      {...image}
      sizes={
        hero
          ? image.sizes
          : mobile
            ? '31.6239vw'
            : '(max-width: 990px) 10.9091vw, 8.6643vw'
      }
      alt={alt}
      width={hero ? 732 : 366}
      height={hero ? 732 : 366}
      fallbackSrc={placeholder_img}
      loading={hero ? 'eager' : 'lazy'}
      fetchPriority={hero ? 'high' : 'auto'}
      className={hero ? 'ProductModal-image-main' : undefined}
    />
  );
};

export function ProductModal(props: ProductModalProps) {
  return props.isOpen ? (
    <ProductView key={props.product.id} {...props} />
  ) : null;
}

// В Storybook данные вложенной карточки и рекомендаций берём из переданного каталога.
function ProductView({
  product: initial,
  catalog = [],
  recommendations,
  allergensUrl = defaultAllergensUrl,
  onClose,
  onQuantityChange,
  onProductQuantityChange,
  heroMaxWidth,
  nested = false,
}: ProductModalProps & { nested?: boolean }) {
  const mobile = useMediaQuery(`(max-width: ${BREAKPOINTS.compactMax}px)`, {
    noSsr: true,
  });
  const [section, setSection] = useState<ProductSection>('start');
  const [childId, setChildId] = useState<string>();
  const [selectedId, setSelectedId] = useState<string>();
  const [counts, setCounts] = useState<Record<string, number>>({});
  const related = (id: string) =>
    id === initial.id
      ? initial
      : catalog.find((item) => item.id === id) ||
        recommendations?.find((item) => item.id === id);
  const product = (selectedId && related(selectedId)) || initial;
  const count = counts[product.id] ?? (Number(product.count) || 0);
  const child = childId && related(childId);
  const changeRelated = (id: string, value: number) => {
    if (id === initial.id) onQuantityChange(value);
    else if (onProductQuantityChange) onProductQuantityChange(id, value);
    else setCounts((current) => ({ ...current, [id]: value }));
  };
  const suggested =
    recommendations ??
    product.recommendationIds?.flatMap((id) => {
      const item = related(id);
      return item ? [item] : [];
    }) ??
    [];
  const recommended = suggested
    .filter((item) => item.id !== product.id)
    .slice(0, mobile ? 6 : 8);
  const carousel = recommended.length > 0 && (
    <Recommendations
      products={recommended.map((item) => ({
        ...item,
        count: String(counts[item.id] ?? related(item.id)?.count ?? 0),
      }))}
      onSelect={setSelectedId}
      onChange={changeRelated}
    />
  );

  return (
    <>
      <ProductDialog
        key={product.id}
        nested={nested}
        product={product}
        count={count}
        catalog={catalog}
        section={section}
        recommendations={carousel}
        allergensUrl={allergensUrl}
        heroMaxWidth={heroMaxWidth}
        renderImage={renderImage}
        onSectionChange={setSection}
        onSelectRoll={setChildId}
        onClose={onClose}
        onQuantityChange={(value) => changeRelated(product.id, value)}
      />
      {child && (
        <ProductView
          key={child.id}
          nested
          isOpen
          product={{
            ...child,
            count: String(counts[child.id] ?? child.count ?? 0),
          }}
          catalog={catalog}
          recommendations={[]}
          allergensUrl={allergensUrl}
          onClose={() => setChildId(undefined)}
          onQuantityChange={(value) => changeRelated(child.id, value)}
          onProductQuantityChange={changeRelated}
        />
      )}
    </>
  );
}

export default ProductModal;
