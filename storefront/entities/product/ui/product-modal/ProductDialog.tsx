import { useId, useRef, useState, type ReactNode } from 'react';
import {
  Dialog,
  DialogContent,
  Grid,
  IconButton,
  SwipeableDrawer,
  Typography,
  useMediaQuery,
} from '@/storefront/shared/ui/PageMaterial';
import {
  IconInfo,
  IconInfoWhiteMobile,
} from '@/storefront/shared/ui/icons/catalog';
import { IconClose } from '@/storefront/shared/ui/icons/navigation';
import { BREAKPOINTS } from '@/storefront/shared/lib/layout/breakpoints';
import { ProductBadges } from '../badge/ProductBadges';
import {
  ProductAction,
  type CartCtaVariant,
} from '../product-card/ProductAction';
import type { ProductItem } from '../../model/types';
import { Composition, Details } from './Composition';
import { Nutrition } from './Nutrition';
import type { ProductSection, RenderProductImage } from './model/types';

interface ProductDialogProps {
  product: ProductItem;
  count: number;
  limit?: number;
  section: ProductSection;
  catalog: ProductItem[];
  allergensUrl?: string;
  recommendations?: ReactNode;
  heroMaxWidth?: number;
  heroLoading?: boolean;
  nested?: boolean;
  ctaVariant?: CartCtaVariant;
  renderImage: RenderProductImage;
  onSectionChange: (section: ProductSection) => void;
  onSelectRoll: (id: string) => void;
  onQuantityChange: (value: number) => void;
  onClose: () => void;
}

function Sheet({
  id,
  title,
  onClose,
  children,
}: {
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

// Одна разметка для сайта и Storybook. Источники данных и обработчики передаёт вызывающая сторона.
export function ProductDialog({
  product,
  count,
  limit,
  catalog,
  section,
  recommendations,
  nested,
  heroMaxWidth,
  heroLoading,
  ctaVariant,
  renderImage,
  allergensUrl,
  onSectionChange,
  onSelectRoll,
  onQuantityChange,
  onClose,
}: ProductDialogProps) {
  const mobile = useMediaQuery(`(max-width: ${BREAKPOINTS.compactMax}px)`, {
    noSsr: true,
  });
  const titleId = useId();
  const compositionTrigger = useRef<HTMLButtonElement>(null);
  const [wholeDish, setWholeDish] = useState(false);
  const back = () => {
    if (!mobile && section === 'set')
      compositionTrigger.current?.focus({ preventScroll: true });
    onSectionChange('start');
  };
  const showRecommendations =
    section === 'start' && count > 0 && Boolean(recommendations);
  const carousel = showRecommendations && recommendations;
  const imageClass = mobile ? 'ImgModalCardMobile' : 'ImgItem';
  const image = (
    <div
      className={`ProductModal-image ${imageClass}${heroLoading ? ' ' + imageClass + '_loading' : ''}`}
      aria-busy={heroLoading}
      style={
        mobile && heroMaxWidth
          ? {
              maxWidth: heroMaxWidth,
              maxHeight: heroMaxWidth,
              marginInline: 'auto',
            }
          : undefined
      }
    >
      {renderImage({
        src: product.img_app,
        alt: product.name,
        role: 'hero',
        mobile,
      })}
      <ProductBadges product={product} mobile={mobile} />
    </div>
  );
  const details = (
    <div className={mobile ? 'DopModalCardMobile' : 'dop'}>
      <Details
        product={product}
        mobile={mobile}
        expanded={section === 'set'}
        triggerRef={compositionTrigger}
        onOpen={() => onSectionChange(section === 'set' ? 'start' : 'set')}
      />
      {!['17', '237', '351'].includes(product.id) && (
        <button
          type="button"
          className="dop_icon story-product-control"
          aria-label="Пищевая ценность"
          aria-expanded={section === 'value'}
          onClick={() =>
            onSectionChange(section === 'value' ? 'start' : 'value')
          }
        >
          {mobile ? (
            <IconInfoWhiteMobile />
          ) : (
            <IconInfo
              fill={section === 'value' ? '#dd1a32' : 'rgba(0,0,0,0.2)'}
            />
          )}
        </button>
      )}
    </div>
  );
  const action = (
    <ProductAction
      item={product}
      count={count}
      limit={limit}
      changeQuantity={onQuantityChange}
      ctaVariant={ctaVariant}
      mobile={mobile}
      modal
      disabled={section !== 'start'}
    />
  );
  const panel =
    section === 'set' ? (
      <Composition
        product={product}
        mobile={mobile}
        catalog={catalog}
        onSelect={onSelectRoll}
        renderImage={renderImage}
        onClose={back}
      />
    ) : (
      <Nutrition
        product={product}
        mobile={mobile}
        allergensUrl={allergensUrl}
        whole={wholeDish}
        onModeChange={setWholeDish}
        onClose={back}
      />
    );
  const desc = product.marc_desc || product.tmp_desc || '';
  const withRecommendations = (name: string) =>
    showRecommendations ? `${name} ${name}_hasRecommendations` : name;

  return (
    <>
      {mobile ? (
        <>
          <Sheet
            title={product.name}
            id={nested ? 'modalCardItemMobileRoll' : 'modalCardItemMobile'}
            onClose={onClose}
          >
            <button
              type="button"
              className="containerLine story-modal-handle"
              onClick={onClose}
              aria-label="Закрыть"
            >
              <span className="lineModalCardMobile" />
            </button>
            <div
              className="ContainerModalCardMobile ProductModal"
              tabIndex={-1}
            >
              <div className="ItemModalCardMobile">
                <div className="ItemContainer">
                  {image}
                  <div
                    className="TitleModalCardMobile"
                    style={{
                      height:
                        product.name.length > 26
                          ? '13.6752137vw'
                          : '6.8376068vw',
                    }}
                  >
                    <span>{product.name}</span>
                  </div>
                  {details}
                  <div
                    className="DescModalCardMobile"
                    style={{
                      minHeight:
                        desc.length > 131
                          ? '23.931624vw'
                          : desc.length > 89
                            ? '15.384615vw'
                            : '10.25641vw',
                    }}
                  >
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
            <Sheet
              title={section === 'set' ? 'Состав сета' : 'Пищевая ценность'}
              id={
                section === 'set'
                  ? 'modalCardItemMobileSet'
                  : 'modalCardItemMobileValue'
              }
              onClose={back}
            >
              {panel}
            </Sheet>
          )}
        </>
      ) : (
        <Dialog
          open
          className="modalCardItemPC story-product-dialog"
          scroll="body"
          aria-labelledby={titleId}
          onClose={section === 'start' ? onClose : back}
        >
          <DialogContent
            tabIndex={-1}
            className={withRecommendations('modalDialogContent')}
            style={{ background: section === 'start' ? '#fff' : '#e6e6e6' }}
          >
            <div
              className={`ProductModal ModalFontPC ${withRecommendations('modalItemPC')}`}
            >
              <IconButton
                className="closeButton"
                onClick={onClose}
                aria-label="Закрыть"
              >
                <IconClose />
              </IconButton>
              <Grid container>
                {section === 'start' ? image : panel}
                <Grid
                  className={withRecommendations('SecondItem')}
                  onClick={(event) => {
                    if (
                      section !== 'start' &&
                      !(event.target as Element).closest('button')
                    )
                      back();
                  }}
                >
                  <Typography
                    id={titleId}
                    variant="h5"
                    component="h2"
                    className="ItemTitleStart"
                  >
                    {product.name}
                  </Typography>
                  {details}
                  <Typography
                    variant="h5"
                    component="div"
                    className="desc ItemDescStart"
                  >
                    {product.marc_desc_full || product.tmp_desc}
                  </Typography>
                  {carousel && (
                    <div className="RecommendationModalCardPCInline">
                      {carousel}
                    </div>
                  )}
                  {action}
                </Grid>
              </Grid>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
