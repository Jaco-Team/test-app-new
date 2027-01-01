import { CdnImage } from '@/storefront/shared/ui/CdnPicture';
import { useId, useState, type ReactNode } from 'react';
import {
  Dialog,
  DialogContent,
  Grid,
  IconButton,
  SwipeableDrawer,
  Typography,
  useMediaQuery,
  KeyboardArrowUpIcon,
} from '@/storefront/shared/ui/PageMaterial';
import { Close as CloseIcon } from '@/storefront/shared/ui/icons/catalog';
import { sanitizeHtml } from '@/storefront/shared/lib/sanitizeHtml';
import { productPrice } from '@/storefront/entities/product';
import { ProductAction } from '@/storefront/entities/product/ui/product-card/ProductAction';
import type { ProductItem } from '@/storefront/entities/product';
import { BREAKPOINTS } from '@/storefront/shared/lib/layout/breakpoints';
import type { Banner } from '../banner-list/model/types';
import { BannerMedia } from '../banner-list/BannerMedia';

interface PromoPanelProps {
  banner: Banner;
  onClose: () => void;
  paused?: boolean;
  quantity: (item: ProductItem) => number;
  changeQuantity: (item: ProductItem, value: number) => void;
  onOpenProduct: (item: ProductItem) => void;
  onApplyPromo?: (code: string) => boolean | Promise<boolean>;
  renderProductImage?: (item: ProductItem) => ReactNode;
}

export function PromoPanel({
  banner,
  onClose,
  quantity,
  changeQuantity,
  onOpenProduct,
  onApplyPromo,
  paused,
  renderProductImage,
}: PromoPanelProps) {
  const titleId = useId();
  const mobile = useMediaQuery(`(max-width: ${BREAKPOINTS.compactMax}px)`, {
    noSsr: true,
  });
  const [error, setError] = useState(false);
  const [pending, setPending] = useState(false);
  const { title, items = [], text, promoCode, typePromo } = banner;

  async function apply() {
    if (!promoCode || pending) return;
    setError(false);
    setPending(true);
    try {
      if (await onApplyPromo?.(promoCode)) onClose();
      else setError(true);
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }

  const description = (
    <Grid className={mobile ? 'FirstItemMobile' : 'SecondItem'}>
      <Typography
        id={titleId}
        className="ItemTitle SecondItemTitle"
        variant="h5"
        component={mobile ? 'span' : 'h2'}
      >
        {title}
      </Typography>
      {text && (
        <Grid dangerouslySetInnerHTML={{ __html: sanitizeHtml(text) }} />
      )}
    </Grid>
  );

  const actionClass = mobile ? 'containerBTNItemMobile' : 'containerBTNitem';
  const composition = (
    <Grid className={mobile ? 'SecondItemMobile' : 'FirstItem'}>
      {items.length > 0 && (
        <div className="Title">
          <Typography className="ItemTitle" variant="h5" component="h2">
            Состав
          </Typography>
        </div>
      )}
      <div className="List">
        {items.map((item, index) => (
          <div key={item.id} className="banner-product">
            <div className="itemNumber">
              <span className="ItemOther">{index + 1}.</span>
            </div>
            <div className="itemImg">
              <button
                type="button"
                aria-label={`Открыть ${item.name}`}
                onClick={() => onOpenProduct(item)}
              >
                {renderProductImage ? (
                  renderProductImage(item)
                ) : (
                  <CdnImage
                    src={item.img_app}
                    alt=""
                    width={366}
                    height={366}
                    loading="lazy"
                  />
                )}
              </button>
            </div>
            <div className="itemDesc">
              <Typography className="ItemName" variant="h5" component="span">
                {item.name}
              </Typography>
              <Typography className="ItemDesk" variant="h5" component="span">
                {item.marc_desc || item.tmp_desc}
              </Typography>
              {Number(item.price) > 0 &&
                (typePromo === 2 ? (
                  <div className={actionClass}>
                    <span>{productPrice(item.price)}</span>
                  </div>
                ) : (
                  <ProductAction
                    className={actionClass}
                    mobile={mobile}
                    item={item}
                    count={quantity(item)}
                    changeQuantity={(value) => changeQuantity(item, value)}
                  />
                ))}
            </div>
          </div>
        ))}
      </div>
      {promoCode && (
        <div className="containerBTN">
          <button type="button" disabled={pending} onClick={apply}>
            Воспользоваться акцией
          </button>
          {error && (
            <p role="alert">Не удалось применить промокод «{promoCode}».</p>
          )}
        </div>
      )}
    </Grid>
  );

  const content = (
    <div
      className={
        mobile ? 'BannerMobile BannerFontMobile' : 'BannerPC BannerFontPC'
      }
    >
      {!mobile && (
        <IconButton aria-label="Закрыть" className="iconBTN" onClick={onClose}>
          <CloseIcon />
        </IconButton>
      )}
      <Grid container sx={{ justifyContent: 'center' }}>
        <Grid className={mobile ? 'ImgItemMobile' : 'ImgItem'}>
          <BannerMedia banner={banner} mobile={mobile} active={!paused} modal />
          <button
            type="button"
            className="banner-collapse"
            onClick={onClose}
            aria-label="Закрыть условия акции"
          >
            <Typography
              className={mobile ? 'ItemTime BannerConditions' : 'ItemOther'}
              variant="h5"
              component="span"
            >
              Условия акции
              <KeyboardArrowUpIcon />
            </Typography>
          </button>
        </Grid>
        <Grid className={mobile ? 'DescItemMobile' : 'DescItem'}>
          {mobile ? description : composition}
          {mobile ? composition : description}
        </Grid>
      </Grid>
    </div>
  );

  return mobile ? (
    <SwipeableDrawer
      anchor="bottom"
      open
      disableSwipeToOpen
      onClose={onClose}
      onOpen={() => {}}
      id="modalBannerMobile"
      className="home-promo-modal"
      slotProps={{
        paper: {
          role: 'dialog',
          'aria-modal': true,
          'aria-labelledby': titleId,
        },
      }}
    >
      {content}
    </SwipeableDrawer>
  ) : (
    <Dialog
      open
      scroll="body"
      className="home-promo-modal modalBannerPC"
      onClose={onClose}
      aria-labelledby={titleId}
      slotProps={{
        transition: {
          onEntered: (node) => {
            node.scrollTop = 0;
          },
        },
      }}
    >
      <DialogContent>{content}</DialogContent>
    </Dialog>
  );
}
