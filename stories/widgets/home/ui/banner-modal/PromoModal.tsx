import { useId, useState } from 'react';
import { Dialog, DialogContent, Grid, IconButton, SwipeableDrawer, Typography, useMediaQuery } from '@mui/material';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import { Close as CloseIcon } from '@/ui/Icons';
import { sanitizeHtml } from '@/utils/sanitizeHtml';
import { productPrice } from '@stories/entities/product/model/productInfo';
import { ProductAction } from '@stories/entities/product/ui/product-card/ProductAction';
import type { ProductItem } from '@stories/entities/product/ui/product-card/model/types';
import { ProductModal } from '@stories/entities/product/ui/product-modal/ProductModal';
import type { ProductRelations } from '@stories/entities/product/ui/product-modal/model/types';
import { BREAKPOINTS } from '@stories/shared/lib/layout/breakpoints';
import type { Banner } from '../banner-list/model/types';
import { BannerMedia } from '../banner-list/BannerMedia';
import './PromoModal.scss';

export interface BannerActions extends Omit<ProductRelations, 'onProductQuantityChange'> {
  counts?: Record<string, number>;
  onQuantityChange?: (id: string, value: number) => void;
  onApplyPromo?: (code: string) => boolean;
}

interface PromoModalProps extends BannerActions {
  isOpen: boolean;
  onClose: () => void;
  banner: Banner;
}

export function PromoModal(props: PromoModalProps) {
  return props.isOpen ? <BannerDetails key={props.banner.id} {...props} /> : null;
}

function BannerDetails({
  banner, onClose, counts, onQuantityChange, onApplyPromo, ...relations
}: PromoModalProps) {
  const titleId = useId();
  const mobile = useMediaQuery(`(max-width: ${BREAKPOINTS.compactMax}px)`, { noSsr: true });
  const [selected, setSelected] = useState<ProductItem | null>(null);
  const [localCounts, setLocalCounts] = useState<Record<string, number>>({});
  const [error, setError] = useState(false);
  const { title, items = [], text, promoCode, typePromo } = banner;
  const quantity = (item: ProductItem) => counts?.[item.id] ?? localCounts[item.id] ?? (Number(item.count) || 0);
  const changeQuantity = (id: string, value: number) => {
    if (!counts) setLocalCounts((prev) => ({ ...prev, [id]: value }));
    onQuantityChange?.(id, value);
  };

  function apply() {
    if (onApplyPromo?.(promoCode)) onClose();
    else setError(true);
  }

  const description = (
    <Grid className={mobile ? 'FirstItemMobile' : 'SecondItem'}>
      <Typography id={titleId} className="ItemTitle SecondItemTitle" variant="h5" component={mobile ? 'span' : 'h2'}>
        {title}
      </Typography>
      {text && <Grid dangerouslySetInnerHTML={{ __html: sanitizeHtml(text) }} />}
    </Grid>
  );

  const actionClass = mobile ? 'containerBTNItemMobile' : 'containerBTNitem';
  const composition = (
    <Grid className={mobile ? 'SecondItemMobile' : 'FirstItem'}>
      {items.length > 0 && (
        <div className="Title">
          <Typography className="ItemTitle" variant="h5" component="h2">Состав</Typography>
        </div>
      )}
      <div className="List">
        {items.map((item, index) => (
          <div key={item.id} className="banner-product">
            <div className="itemNumber"><span className="ItemOther">{index + 1}.</span></div>
            <div className="itemImg">
              <button type="button" aria-label={`Открыть ${item.name}`} onClick={() => {
                const original = typePromo === 2 && relations.catalog?.find(dish => dish.id === item.id);
                setSelected(original || item);
              }}>
                <img src={item.img_app} alt="" width={366} height={366} loading="lazy" />
              </button>
            </div>
            <div className="itemDesc">
              <Typography className="ItemName" variant="h5" component="span">{item.name}</Typography>
              <Typography className="ItemDesk" variant="h5" component="span">
                {item.marc_desc || item.tmp_desc}
              </Typography>
              {Number(item.price) > 0 && (typePromo === 2 ? (
                <div className={actionClass}><span>{productPrice(item.price)}</span></div>
              ) : (
                <ProductAction
                  className={actionClass}
                  mobile={mobile}
                  item={item}
                  count={quantity(item)}
                  changeQuantity={(value) => changeQuantity(item.id, value)}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
      {promoCode && (
        <div className="containerBTN">
          <button type="button" onClick={apply}>Воспользоваться акцией</button>
          {error && <p role="alert">Не удалось применить промокод «{promoCode}».</p>}
        </div>
      )}
    </Grid>
  );

  const content = (
    <div className={mobile ? 'BannerMobile BannerFontMobile' : 'BannerPC BannerFontPC'}>
      {!mobile && (
        <IconButton aria-label="Закрыть" className="iconBTN" onClick={onClose}><CloseIcon /></IconButton>
      )}
      <Grid container justifyContent="center">
        <Grid className={mobile ? 'ImgItemMobile' : 'ImgItem'}>
          <BannerMedia banner={banner} mobile={mobile} active={!selected} modal />
          <button type="button" className="banner-collapse" onClick={onClose} aria-label="Закрыть условия акции">
            <Typography className={mobile ? 'ItemTime BannerConditions' : 'ItemOther'} variant="h5" component="span">
              Условия акции<KeyboardArrowUpIcon />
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

  return (
    <>
      {mobile ? (
        <SwipeableDrawer
          anchor="bottom" open disableSwipeToOpen onClose={onClose} onOpen={() => {}}
          id="modalBannerMobile" className="home-promo-modal"
          slotProps={{ paper: { role: 'dialog', 'aria-modal': true, 'aria-labelledby': titleId } }}
        >
          {content}
        </SwipeableDrawer>
      ) : (
        <Dialog open scroll="body" className="home-promo-modal modalBannerPC" onClose={onClose} aria-labelledby={titleId}
          slotProps={{ transition: { onEntered: (node) => { node.scrollTop = 0; } } }}>
          <DialogContent>{content}</DialogContent>
        </Dialog>
      )}
      {selected && (
        <ProductModal
          {...relations}
          isOpen onClose={() => setSelected(null)}
          product={{ ...selected, count: String(quantity(selected)) }}
          onQuantityChange={(value) => changeQuantity(selected.id, value)}
          onProductQuantityChange={changeQuantity}
        />
      )}
    </>
  );
}
