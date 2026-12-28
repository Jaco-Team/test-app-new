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

import { useRouter } from 'next/router';

import Grid from '@mui/material/Grid';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';

import { reachGoalSplit, reachGoal } from '@/utils/metrika';
import { hasItemImage } from '@/utils/itemImage';

const getValidBannerMediaKey = (banner) => {
  const raw = String(banner?.img ?? '').trim();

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

  const metrica_param = {
    city: thisCityRu,
    tovar: thisItem?.name,
    category: thisItem?.cat_name,
    platform: 'mobile',
    view: 'Акция',
  };

  const metrica_param_min = {
    city: thisCityRu,
    tovar: thisItem?.name,
    category: thisItem?.cat_name,
  };

  let count = 0;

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
    reachGoal('active_actia_akcii', { akcia_name: bannerTitle });

    try {
      //roistat.event.send('active_actia_all');
      //roistat.event.send('active_actia_akcii');

      // roistat.event.send('add_to_cart', {
      //   id: thisItem?.id,
      //   name: thisItem?.name,
      //   price: item?.price,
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
      //   id: thisItem?.id,
      //   name: thisItem?.name,
      //   price: item?.price,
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
      <span className="itemNumber">{data_key + 1}.</span>

      <div className="itemImg">
        {hasItemImage(thisItem?.img_app) ? (
          <CdnPicture>
            <source
              type="image/webp"
              srcSet={`
                ${process.env.NEXT_PUBLIC_YANDEX_IMG}${thisItem.img_app}_292x292.webp 138w,
                ${process.env.NEXT_PUBLIC_YANDEX_IMG}${thisItem.img_app}_366x366.webp 146w,
                ${process.env.NEXT_PUBLIC_YANDEX_IMG}${thisItem.img_app}_466x466.webp 183w,
                ${process.env.NEXT_PUBLIC_YANDEX_IMG}${thisItem.img_app}_585x585.webp 233w,
                ${process.env.NEXT_PUBLIC_YANDEX_IMG}${thisItem.img_app}_732x732.webp 292w,
                ${process.env.NEXT_PUBLIC_YANDEX_IMG}${thisItem.img_app}_1168x1168.webp 366w,
                ${process.env.NEXT_PUBLIC_YANDEX_IMG}${thisItem.img_app}_1420x1420.webp 584w,
                ${process.env.NEXT_PUBLIC_YANDEX_IMG}${thisItem.img_app}_2000x2000.webp 760w,
                ${process.env.NEXT_PUBLIC_YANDEX_IMG}${thisItem.img_app}_2000x2000.webp 1875w`}
              sizes="(max-width=1439px) 233px, (max-width=1279px) 218px, 292px"
            />
            <source
              type="image/jpeg"
              srcSet={`
                ${process.env.NEXT_PUBLIC_YANDEX_IMG}${thisItem.img_app}_292x292.jpg 138w,
                ${process.env.NEXT_PUBLIC_YANDEX_IMG}${thisItem.img_app}_366x366.jpg 146w,
                ${process.env.NEXT_PUBLIC_YANDEX_IMG}${thisItem.img_app}_466x466.jpg 183w,
                ${process.env.NEXT_PUBLIC_YANDEX_IMG}${thisItem.img_app}_585x585.jpg 233w,
                ${process.env.NEXT_PUBLIC_YANDEX_IMG}${thisItem.img_app}_732x732.jpg 292w,
                ${process.env.NEXT_PUBLIC_YANDEX_IMG}${thisItem.img_app}_1168x1168.jpg 366w,
                ${process.env.NEXT_PUBLIC_YANDEX_IMG}${thisItem.img_app}_1420x1420.jpg 584w,
                ${process.env.NEXT_PUBLIC_YANDEX_IMG}${thisItem.img_app}_2000x2000.jpg 760w,
                ${process.env.NEXT_PUBLIC_YANDEX_IMG}${thisItem.img_app}_2000x2000.jpg 1875w`}

              sizes="(max-width=1439px) 233px, (max-width=1279px) 218px, 292px"
            />

            <img
              alt={thisItem?.name}
              src={`${process.env.NEXT_PUBLIC_YANDEX_IMG}${thisItem.img_app}_292x292.jpg`}

              //src={`https://cdnimg.jacofood.ru/${thisItem.img_app}_292x292.jpg`}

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
            <div className="containerBTNItemMobile">
              <span>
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
          <div className="containerBTNItemMobile">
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
          <div className="containerBTNItemMobile">
            <Button variant="outlined" onClick={add_to_cart}>
              {new Intl.NumberFormat('ru-RU').format(item?.price)} ₽
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AkciiItemMobile({ actia, is_one_actia }) {
  const { push } = useRouter();

  const [dataForActia] = useHomeStore((state) => [state.dataForActia]);
  const [getInfoPromo] = useCartStore((state) => [state.getInfoPromo]);
  const [setActiveModalAlert, isAuth] = useHeaderStoreNew((state) => [
    state?.setActiveModalAlert,
    state?.isAuth,
  ]);

  const [thisCity] = useCitiesStore((state) => [state.thisCity]);

  const data = dataForActia(actia);
  const bannerMediaKey = getValidBannerMediaKey(data?.banner);

  const activePromo = async (item) => {
    const res = await getInfoPromo(item.name, item.city_id);

    if (res.st === false) {
      setActiveModalAlert(true, res.text, false);
    } else {
      setActiveModalAlert(true, 'Промокод активирован', true);
    }
  };

  const activeActia = (item, data_banner) => {
    activePromo(item);

    reachGoal('active_actia_all', { akcia_name: data_banner?.banner?.title });
    reachGoal('active_actia_akcii', { akcia_name: data_banner?.banner?.title });

    if (parseInt(data_banner?.typePromo) == 1 && is_one_actia) {
      push(`/${thisCity}`);
    }

    try {
      // roistat.event.send('active_actia_all');
      // roistat.event.send('active_actia_akcii');
    } catch (e) {
      console.log(e);
    }
  };

  return (
    <Grid
      container
      className="containerAcciaMobile"
      id={data?.banner?.link}
      name={data?.banner?.link}
    >
      {bannerMediaKey ? (
        <CdnPicture>
          <source
            type="image/webp"
            srcSet={`${process.env.NEXT_PUBLIC_YANDEX_STORAGE}${bannerMediaKey}_1000x500.webp`}
            sizes="(max-width=1439px) 233px, (max-width=1279px) 218px, 292px"
          />
          <source
            type="image/jpeg"
            srcSet={`${process.env.NEXT_PUBLIC_YANDEX_STORAGE}${bannerMediaKey}_1000x500.jpg`}
            sizes="(max-width=1439px) 233px, (max-width=1279px) 218px, 292px"
          />

          <img
            alt={data?.banner?.title}
            src={`${process.env.NEXT_PUBLIC_YANDEX_STORAGE}${bannerMediaKey}_1000x500.jpg`}
            loading="lazy"
          />
        </CdnPicture>
      ) : null}

      <Grid className="DescItemMobile">
        <Grid className="FirstItemMobile">
          <Typography
            className="title"
            variant="h5"
            component={is_one_actia ? 'h1' : 'h2'}
          >
            {data?.banner?.title}
          </Typography>

          {data && data?.banner?.text ? (
            <Grid
              dangerouslySetInnerHTML={{
                __html: sanitizeHtml(data?.banner?.text),
              }}
            />
          ) : (
            false
          )}
        </Grid>

        <Grid className="SecondItemMobile">
          {data?.openBannerItems?.length > 0 ? (
            <Typography
              variant="h5"
              component={is_one_actia ? 'h2' : 'h3'}
              className="itemTitle"
            >
              Состав
            </Typography>
          ) : (
            false
          )}

          <div className="List">
            {data?.openBannerItems?.map((item, key) => (
              <CartItemPromo
                key={key}
                data_key={key}
                item={item}
                typePromo={data?.typePromo}
                promo={data?.banner?.info}
                isAuth={isAuth}
                bannerTitle={data?.banner?.title}
              />
            ))}
          </div>

          {parseInt(data?.typePromo) == 0 ? (
            false
          ) : (
            <div className="containerBTN">
              <button onClick={() => activeActia(data?.banner?.info, data)}>
                Воспользоватся акцией
              </button>
            </div>
          )}
        </Grid>
      </Grid>
    </Grid>
  );
}
