import { useId, useRef, useState, type ReactNode } from 'react';
import { Dialog, DialogContent, Grid, IconButton, SwipeableDrawer, Typography, useMediaQuery } from '@mui/material';
import { IconClose, IconInfo, IconInfoWhiteMobile } from '@/ui/Icons';
import { placeholder_img } from '@/public/placeholder_img';
import { BREAKPOINTS } from '@stories/shared/lib/layout/breakpoints';
import { allergensUrl as defaultAllergensUrl } from '@stories/shared/lib/storybook/siteLinks';
import { ResponsiveImage } from '@stories/shared/ui/responsive-image/ResponsiveImage';
import { createProductImageSources } from '../../model/productImage';
import { ProductBadges } from '../badge/Badge';
import { ProductAction } from '../product-card/ProductAction';
import { Composition, Details } from './Composition';
import { Nutrition } from './Nutrition';
import { Recommendations } from './Recommendations';
import type { ProductModalProps } from './model/types';
import './ProductModal.scss';

type Section = 'start' | 'set' | 'value';

function Sheet({ id, title, onClose, children }: {
  id: string;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <SwipeableDrawer
      anchor="bottom"
      open
      onClose={onClose}
      onOpen={() => {}}
      disableSwipeToOpen
      id={id}
      className="story-product-dialog"
      slotProps={{ paper: { role: 'dialog', 'aria-label': title } }}
    >
      {children}
    </SwipeableDrawer>
  );
}

export function ProductModal(props: ProductModalProps) {
  return props.isOpen ? <ProductView key={props.product.id} {...props} /> : null;
}

// На сайте modalCardItemPC / Mobile открывают modal_item_PC / Mobile поверх
// состава сета. Второй диалог использует тот же шаблон без рекомендаций.
function ProductView({
  product: initial, catalog = [], recommendations, allergensUrl = defaultAllergensUrl, onClose,
  onQuantityChange, onProductQuantityChange, heroMaxWidth,
}: ProductModalProps) {
  const mobile = useMediaQuery(`(max-width: ${BREAKPOINTS.compactMax}px)`, { noSsr: true });
  const titleId = useId();
  const content = useRef<HTMLDivElement>(null);
  const compositionTrigger = useRef<HTMLButtonElement>(null);
  const [section, setSection] = useState<Section>('start');
  const [wholeDish, setWholeDish] = useState(false);
  const [childId, setChildId] = useState<string>();
  const [selectedId, setSelectedId] = useState<string>();
  const [counts, setCounts] = useState<Record<string, number>>({});
  const related = (id: string) => id === initial.id ? initial
    : catalog.find((item) => item.id === id) || recommendations?.find((item) => item.id === id);
  const product = (selectedId && related(selectedId)) || initial;
  const count = counts[product.id] ?? (Number(product.count) || 0);
  const child = childId && related(childId);
  const changeRelated = (id: string, value: number) => {
    if (id === initial.id) onQuantityChange(value);
    else if (onProductQuantityChange) onProductQuantityChange(id, value);
    else setCounts((current) => ({ ...current, [id]: value }));
  };
  const back = () => {
    if (!mobile && section === 'set') compositionTrigger.current?.focus({ preventScroll: true });
    setSection('start');
  };
  const suggested = recommendations ?? product.recommendationIds?.flatMap((id) => related(id) ?? []) ?? [];
  const recommended = suggested.filter((item) => item.id !== product.id).slice(0, mobile ? 6 : 8);
  const showRecommendations = section === 'start' && count > 0 && recommended.length > 0;
  const carousel = showRecommendations && (
    <Recommendations key={product.id}
      products={recommended.map((item) => ({ ...item, count: String(counts[item.id] ?? related(item.id)?.count ?? 0) }))}
      onSelect={(id) => {
        setSelectedId(id);
        setWholeDish(false);
        content.current?.scrollTo({ top: 0, behavior: 'instant' });
        content.current?.focus();
      }}
      onChange={changeRelated}
    />
  );
  const image = (
    <div className={`ProductModal-image ${mobile ? 'ImgModalCardMobile' : 'ImgItem'}`}
      style={mobile && heroMaxWidth ? { maxWidth: heroMaxWidth, maxHeight: heroMaxWidth, marginInline: 'auto' } : undefined}>
      <ResponsiveImage
        {...createProductImageSources(product.img_app, 'hero')}
        alt={product.name}
        width={732}
        height={732}
        fallbackSrc={placeholder_img}
        loading="eager"
        fetchPriority="high"
        className="ProductModal-image-main"
      />
      <ProductBadges product={product} mobile={mobile} />
    </div>
  );
  const details = (
    <div className={mobile ? 'DopModalCardMobile' : 'dop'}>
      <Details product={product} mobile={mobile} expanded={section === 'set'} triggerRef={compositionTrigger}
        onOpen={() => setSection(section === 'set' ? 'start' : 'set')} />
      {!['17', '237', '351'].includes(product.id) && (
        <button type="button" className="dop_icon story-product-control" aria-label="Пищевая ценность"
          aria-expanded={section === 'value'} onClick={() => setSection(section === 'value' ? 'start' : 'value')}>
          {mobile ? <IconInfoWhiteMobile /> : <IconInfo fill={section === 'value' ? '#dd1a32' : 'rgba(0,0,0,0.2)'} />}
        </button>
      )}
    </div>
  );
  const action = (
    <ProductAction item={product} count={count} changeQuantity={(value) => changeRelated(product.id, value)}
      mobile={mobile} modal disabled={section !== 'start'} />
  );
  const panel = section === 'set'
    ? <Composition product={product} mobile={mobile} catalog={catalog} onSelect={setChildId} onClose={back} />
    : <Nutrition product={product} mobile={mobile} allergensUrl={allergensUrl}
        whole={wholeDish} onModeChange={setWholeDish} onClose={back} />;
  const desc = product.marc_desc || product.tmp_desc || '';
  const withRecommendations = (name: string) => showRecommendations ? `${name} ${name}_hasRecommendations` : name;

  return (
    <>
      {mobile ? (
        <>
          <Sheet title={product.name} id="modalCardItemMobile" onClose={onClose}>
            <button type="button" className="containerLine story-modal-handle" onClick={onClose} aria-label="Закрыть">
              <span className="lineModalCardMobile" />
            </button>
            <div className="ContainerModalCardMobile ProductModal" ref={content} tabIndex={-1}>
              <div className="ItemModalCardMobile">
                <div className="ItemContainer">
                  {image}
                  <div className="TitleModalCardMobile" style={{ height: product.name.length > 26 ? '13.6752137vw' : '6.8376068vw' }}>
                    <span>{product.name}</span>
                  </div>
                  {details}
                  <div className="DescModalCardMobile" style={{ minHeight: desc.length > 131 ? '23.931624vw' : desc.length > 89 ? '15.384615vw' : '10.25641vw' }}>
                    <span>{desc}</span>
                  </div>
                  {carousel}
                </div>
              </div>
              <div className="blockShadowModalCardItem" />
              {action}
            </div>
          </Sheet>
          {section !== 'start' && (
            <Sheet title={section === 'set' ? 'Состав сета' : 'Пищевая ценность'}
              id={section === 'set' ? 'modalCardItemMobileSet' : 'modalCardItemMobileValue'} onClose={back}>
              {panel}
            </Sheet>
          )}
        </>
      ) : (
        <Dialog open className="modalCardItemPC story-product-dialog" scroll="body" aria-labelledby={titleId}
          onClose={section === 'start' ? onClose : back}>
          <DialogContent ref={content} tabIndex={-1} className={withRecommendations('modalDialogContent')}
            style={{ background: section === 'start' ? '#fff' : '#e6e6e6' }}>
            <div className={`ProductModal ModalFontPC ${withRecommendations('modalItemPC')}`}>
              <IconButton className="closeButton" onClick={onClose} aria-label="Закрыть"><IconClose /></IconButton>
              <Grid container>
                {section === 'start' ? image : panel}
                <Grid className={withRecommendations('SecondItem')}>
                  <Typography id={titleId} variant="h5" component="h1" className="ItemTitleStart">{product.name}</Typography>
                  {details}
                  <Typography variant="h5" component="div" className="desc ItemDescStart">
                    {product.marc_desc_full || product.tmp_desc}
                  </Typography>
                  {carousel && <div className="RecommendationModalCardPCInline">{carousel}</div>}
                  {action}
                </Grid>
              </Grid>
            </div>
          </DialogContent>
        </Dialog>
      )}
      {child && (
        <ProductModal isOpen product={{ ...child, count: String(counts[child.id] ?? child.count ?? 0) }}
          catalog={catalog} recommendations={[]} allergensUrl={allergensUrl} onClose={() => setChildId(undefined)}
          onQuantityChange={(value) => changeRelated(child.id, value)}
          onProductQuantityChange={changeRelated} />
      )}
    </>
  );
}

export default ProductModal;
