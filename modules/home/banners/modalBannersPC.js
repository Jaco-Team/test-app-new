import React, { useEffect, useState } from 'react';
import { sanitizeHtml } from '@/utils/sanitizeHtml';
import CdnPicture from '@/components/CdnPicture';

//import Image from 'next/image';

import {
  useHomeStore,
  useCartStore,
  useHeaderStoreNew,
  useCitiesStore,
} from '@/components/store';

import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import Backdrop from '@mui/material/Backdrop';
import IconButton from '@mui/material/IconButton';
import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Typography from '@mui/material/Typography';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';

import Button from '@mui/material/Button';

import { Close as CloseIcon } from '@/ui/Icons';

import { roboto } from '@/ui/Font';

import { reachGoalSplit, reachGoal } from '@/utils/metrika';
import { getItemImageSrcSet, hasItemImage } from '@/utils/itemImage';

const getValidBannerMediaKey = (item) => {
  const raw = String(item?.img ?? '').trim();

  if (!raw) {
    return null;
  }

  const normalized = raw.toLowerCase();
  if (normalized === 'undefined' || normalized === 'null') {
    return null;
  }

  return raw;
};

function CartItemPromo({
  item,
  data_key,
  promo,
  typePromo,
  isAuth,
  bannerTitle,
}) {
  const [thisItem, setThisItem] = useState({});
  const [CatsItems, getItem] = useHomeStore((state) => [
    state.CatsItems,
    state.getItem,
  ]);
  const [items, minus, plus, getInfoPromo] = useCartStore((state) => [
    state.items,
    state.minus,
    state.plus,
    state.getInfoPromo,
  ]);

  const [thisCity, thisCityRu] = useCitiesStore((state) => [
    state.thisCity,
    state.thisCityRu,
  ]);

  let count = 0;

  const metrica_param = {
    city: thisCityRu,
    tovar: thisItem?.name,
    category: thisItem?.cat_name,
    platform: 'pc',
    view: 'Баннер',
  };

  const metrica_param_min = {
    city: thisCityRu,
    tovar: thisItem?.name,
    category: thisItem?.cat_name,
  };

  useEffect(() => {
    CatsItems.map((cat) => {
      cat.items.map((item_) => {
        if (
          parseInt(item_.id) == parseInt(item?.id) ||
          parseInt(item_.id) == parseInt(item?.item_id)
        ) {
          setThisItem(item_);
        }
      });
    });
  }, [items, CatsItems]);

  function this_plus(item_id, cat_id) {
    if (promo?.name && promo?.name?.length > 0) {
      getInfoPromo(promo?.name, promo?.city_id);
    }

    plus(item_id, cat_id);
  }

  function this_minus(item_id) {
    if (promo?.name && promo?.name?.length > 0) {
      getInfoPromo(promo?.name, promo?.city_id);
    }

    minus(item_id);
  }

  count = items.find(
    (f_item) =>
      parseInt(f_item?.item_id) == parseInt(item?.id) ||
      parseInt(f_item?.item_id) == parseInt(item?.item_id)
  );

  count = count ? count['count'] : 0;

  const add_to_cart = () => {
    this_plus(thisItem?.id, thisItem?.cat_id);
    reachGoalSplit('add_to_cart', metrica_param, metrica_param_min);

    ymDataLayer.push({
      ecommerce: {
        currencyCode: 'RUB',
        add: {
          products: [
            {
              id: thisItem?.id,
              name: thisItem?.name,
              price: item?.price,
              //"brand": "Яндекс / Яndex",
              category: thisItem?.cat_name,
              quantity: 1,
              //"list": "Выдача категории",
              position: 1,
            },
          ],
        },
      },
    });

    reachGoal('active_actia_all', { akcia_name: bannerTitle });
    reachGoal('active_actia_home', { akcia_name: bannerTitle });

    try {
      // roistat.event.send('active_actia_all');
      // roistat.event.send('active_actia_home');
      // roistat.event.send('add_to_cart', {
      //   id: thisItem?.id,
      //   name: thisItem?.name,
      //   price: thisItem?.price,
      //   quantity: 1,
      //   category: {
      //     "level1": thisItem?.cat_name,
      //   },
      // });
    } catch (e) {
      console.log(e);
    }
  };

  const remove_from_cart = () => {
    this_minus(thisItem?.id);
    reachGoalSplit('remove_from_cart', metrica_param, metrica_param_min);

    ymDataLayer.push({
      ecommerce: {
        currencyCode: 'RUB',
        remove: {
          products: [
            {
              id: thisItem?.id,
              name: thisItem?.name,
              category: thisItem?.cat_name,
              quantity: 1,
              //"list": "Аксессуары",
              position: 1,
            },
          ],
        },
      },
    });

    try {
      // roistat.event.send('remove_from_cart', {
      //   id: thisItem?.item_id,
      //   name: thisItem?.name,
      //   price: thisItem?.price,
      //   quantity: 1,
      //   category: {
      //     "level1": thisItem?.cat_name,
      //   },
      // });
    } catch (e) {
      console.log(e);
    }
  };

  return (
    <div>
      <div className="itemNumber">
        <span className="ItemOther">{data_key + 1}.</span>
      </div>

      <div className="itemImg">
        {hasItemImage(thisItem?.img_app) ? (
          // <Image alt={item?.name} src={'${process.env.NEXT_PUBLIC_YANDEX_IMG}' + thisItem?.img_app + '_1420x1420.jpg'}

          // <Image alt={item?.name} src={'https://cdnimg.jacofood.ru/' + thisItem?.img_app + '_1420x1420.jpg'}
          //   width={1420}
          //   height={1420}
          //   priority={true}
          // />
          <CdnPicture>
            <source
              type="image/webp"
              srcSet={getItemImageSrcSet(thisItem.img_app, 'webp', 'thumbnail')}
              sizes="(max-width: 599px) 23.9316vw, 10.108vw"
            />
            <source
              type="image/jpeg"
              srcSet={getItemImageSrcSet(thisItem.img_app, 'jpg', 'thumbnail')}
              sizes="(max-width: 599px) 23.9316vw, 10.108vw"
            />

            <img
              alt={thisItem?.name}

              src={`${process.env.NEXT_PUBLIC_YANDEX_IMG}${thisItem.img_app}_366x366.jpg`}

              //src={`https://cdnimg.jacofood.ru/${thisItem.img_app}_292x292.jpg`}
              loading="lazy"
              onClick={() => getItem('home', thisCity, thisItem?.id)}
            />
          </CdnPicture>
        ) : (
          false
        )}
      </div>

      <div className="itemDesc">
        <Typography
          className="ItemName"
          variant="h5"
          component="span"
          onClick={() => getItem('home', thisCity, thisItem?.id)}
        >
          {thisItem?.name}
        </Typography>
        <Typography
          variant="h5"
          component="span"
          className="ItemDesk"
          onClick={() => getItem('home', thisCity, thisItem?.id)}
        >
          {thisItem?.marc_desc?.length > 0
            ? thisItem?.marc_desc
            : thisItem?.tmp_desc}
        </Typography>

        {parseInt(typePromo) == 2 ? (
          parseInt(item?.price) == 0 ? (
            false
          ) : (
            <div className="containerBTNitem">
              <span className="ModalItemButtonCartPC">
                {new Intl.NumberFormat('ru-RU').format(item?.price)} ₽
              </span>
            </div>
          )
        ) : (
          false
        )}

        {parseInt(typePromo) == 2 ? (
          false
        ) : count ? (
          <div className="containerBTNitem">
            <div variant="contained">
              <button className="minus" onClick={remove_from_cart}>
                –
              </button>
              <span>{count}</span>
              <button className="plus" onClick={add_to_cart}>
                +
              </button>
            </div>
          </div>
        ) : parseInt(item?.price) == 0 ? (
          false
        ) : (
          <div className="containerBTNitem">
            <Button
              variant="outlined"
              className="ModalItemButtonCartPC"
              onClick={add_to_cart}
            >
              {new Intl.NumberFormat('ru-RU').format(item?.price)} ₽
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ModalBannerPC() {
  const [getInfoPromo] = useCartStore((state) => [state.getInfoPromo]);

  const [setActiveModalAlert, isAuth] = useHeaderStoreNew((state) => [
    state?.setActiveModalAlert,
    state?.isAuth,
  ]);

  const [setActiveBanner, openModalBanner, banner, openBannerItems, typePromo] =
    useHomeStore((state) => [
      state.setActiveBanner,
      state.openModalBanner,
      state.banner,
      state.openBannerItems,
      state.typePromo,
    ]);

  const activePromo = async (item) => {
    const res = await getInfoPromo(item.name, item.city_id);

    if (res.st === false) {
      setActiveModalAlert(true, res.text, false);
    } else {
      setActiveModalAlert(true, 'Промокод активирован', true);
      setActiveBanner(false, null);
    }
  };

  const activeActia = () => {
    activePromo(banner?.info);

    reachGoal('active_actia_all', { akcia_name: banner?.title });
    reachGoal('active_actia_home', { akcia_name: banner?.title });
  };

  const hasVideo = Boolean(banner?.type_illustration == 'video');
  const bannerMediaKey = getValidBannerMediaKey(banner);
  const showVideo = Boolean(hasVideo && bannerMediaKey);
  const showImage = Boolean(!hasVideo && bannerMediaKey);

  return (
    <Dialog
      onClose={() => setActiveBanner(false, null)}
      className={'modalBannerPC ' + roboto.variable}
      open={openModalBanner}
      slots={Backdrop}
      slotProps={{ timeout: 500 }}
      scroll="body"
    >
      <DialogContent style={{ padding: 0, overflow: 'hidden' }}>
        <Box component="div" className="BannerPC BannerFontPC">
          <IconButton
            className="iconBTN"
            onClick={() => setActiveBanner(false, null)}
          >
            <CloseIcon />
          </IconButton>

          <Grid container justifyContent="center">
            <Grid className="ImgItem">
              {/* <Image alt={banner?.title} src={`${process.env.NEXT_PUBLIC_YANDEX_STORAGE}` + banner?.img + '_3700x1000.jpg'}
                width={3700}
                height={1000}
                priority={true}
              /> */}
              {showVideo ? (
                <video
                  // ref={(el) => { if (el) videoRefs.current[s.key] = el; }}
                  muted
                  playsInline
                  autoPlay
                  loop
                  preload="auto"
                  // className="item_banner_image"
                  style={{
                    width: '100%',
                    height: 'auto',
                    // minHeight: 300,
                    objectFit: 'cover',
                    pointerEvents: 'none',
                  }}
                  // onEnded={() => handleVideoEnded(s.key)}
                  // onCanPlay={() => handleVideoCanPlay(s.key)}
                >
                  <source
                    src={
                      `${process.env.NEXT_PUBLIC_YANDEX_STORAGE}` +
                      bannerMediaKey +
                      '_video_1920x1080.mp4'
                    }
                    type="video/mp4"
                  />
                  {/* <source src={`${process.env.NEXT_PUBLIC_YANDEX_STORAGE}` + banner?.img + '_video_1920x1080.webm'} type="video/webm" /> */}
                </video>
              ) : showImage ? (
                <CdnPicture>
                  <source
                    type="image/webp"
                    srcSet={
                      `${process.env.NEXT_PUBLIC_YANDEX_STORAGE}` +
                      bannerMediaKey +
                      '_3700x1000.jpg'
                    }
                    sizes="(max-width=1439px) 233px, (max-width=1279px) 218px, 292px"
                  />
                  <source
                    type="image/jpeg"
                    srcSet={
                      `${process.env.NEXT_PUBLIC_YANDEX_STORAGE}` +
                      bannerMediaKey +
                      '_3700x1000.jpg'
                    }
                    sizes="(max-width=1439px) 233px, (max-width=1279px) 218px, 292px"
                  />

                  <img
                    alt={banner?.title}
                    src={
                      `${process.env.NEXT_PUBLIC_YANDEX_STORAGE}` +
                      bannerMediaKey +
                      '_3700x1000.jpg'
                    }
                    loading="lazy"
                  />
                </CdnPicture>
              ) : null}
              <Typography
                className="ItemOther"
                variant="h5"
                component="span"
                onClick={() => setActiveBanner(false, null)}
              >
                Условия акции
                <KeyboardArrowUpIcon />
              </Typography>
            </Grid>

            <Grid className="DescItem">
              <Grid className="FirstItem">
                <div className="Title">
                  {openBannerItems?.length ? (
                    <Typography
                      variant="h5"
                      component="h2"
                      className="ItemTitle"
                    >
                      Состав
                    </Typography>
                  ) : null}
                </div>

                <div className="List">
                  {openBannerItems?.map((item, key) => (
                    <CartItemPromo
                      key={key}
                      data_key={key}
                      item={item}
                      typePromo={typePromo}
                      promo={banner?.info}
                      isAuth={isAuth}
                      bannerTitle={banner?.title}
                    />
                  ))}
                </div>

                {parseInt(typePromo) == 0 ? (
                  false
                ) : (
                  <div className="containerBTN">
                    <button onClick={activeActia}>Воспользоватся акцией</button>
                  </div>
                )}
              </Grid>

              <Grid className="SecondItem">
                <Typography
                  className="ItemTitle SecondItemTitle"
                  variant="h5"
                  component="span"
                >
                  {banner?.title}
                </Typography>

                {banner && banner?.text ? (
                  <Grid
                    dangerouslySetInnerHTML={{
                      __html: sanitizeHtml(banner?.text),
                    }}
                  />
                ) : null}
              </Grid>
            </Grid>
          </Grid>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
