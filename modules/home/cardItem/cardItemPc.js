import { memo } from 'react';
import CdnPicture from '@/components/CdnPicture';

import { motion } from 'framer-motion';

import Grid from '@mui/material/Grid';
import Typography from '@mui/material/Typography';

import {
  useHomeStore,
  useCitiesStore,
  useCartStore,
} from '@/components/store.js';

import BadgeItem from './badge';
import CartCtaButton from '@/ui/CartCtaButton';
import { trackCommerce, reachGoalSplit } from '@/utils/metrika';
import { getItemImageSrcSet, getItemImageUrl } from '@/utils/itemImage';

export default memo(function CardItem({ item, count, isPriority = false }) {
  const [getItem] = useHomeStore((state) => [state.getItem]);
  const [thisCity, thisCityRu] = useCitiesStore((state) => [
    state.thisCity,
    state.thisCityRu,
  ]);
  const [minus, plus] = useCartStore((state) => [state.minus, state.plus]);

  //732
  //1420

  const metrica_param = {
    city: thisCityRu,
    tovar: item.name,
    category: item.cat_name,
    platform: 'pc',
    view: 'Главная',
  };

  const metrica_param_min = {
    city: thisCityRu,
    tovar: item.name,
    category: item.cat_name,
  };

  const add_to_cart = () => {
    plus(item.id, item.cat_id);
    reachGoalSplit('add_to_cart', metrica_param, metrica_param_min);

    trackCommerce({
      ecommerce: {
        currencyCode: 'RUB',
        add: {
          products: [
            {
              id: item.id,
              name: item.name,
              price: item?.price,
              //"brand": "Яндекс / Яndex",
              category: item.cat_name,
              quantity: 1,
              //"list": "Выдача категории",
              position: 1,
            },
          ],
        },
      },
    });

    try {
      // roistat.event.send('add_to_cart', {
      //   id: item?.id,
      //   name: item?.name,
      //   price: item?.price,
      //   quantity: 1,
      //   category: {
      //     "level1": item?.cat_name,
      //   },
      // })
    } catch (e) {
      console.log(e);
    }
  };

  const remove_from_cart = () => {
    minus(item.id);
    reachGoalSplit('remove_from_cart', metrica_param, metrica_param_min);

    trackCommerce({
      ecommerce: {
        currencyCode: 'RUB',
        remove: {
          products: [
            {
              id: item.id,
              name: item.name,
              category: item.cat_name,
              quantity: 1,
              //"list": "Аксессуары",
              position: 1,
            },
          ],
        },
      },
    });

    try {
      // roistat.event.send('remove_from_cart');
    } catch (e) {
      console.log(e);
    }
  };

  const hasDopSideOffset = parseInt(item.cat_id) !== 4;

  return (
    <motion.div
      className="CardItemPCMotion"
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.9 }}
    >
      <Grid
        className={'CardItemPC ' + (count > 0 ? 'active' : '')}
        sx={{ display: { xs: 'none', sm: 'flex' } }}
        id={item.link}
        name={item.link}
      >
        <div>
          <div className="imgItem">
            <CdnPicture>
              <source
                type="image/webp"
                srcSet={getItemImageSrcSet(item.img_app, 'webp', 'card')}
                sizes="(max-width: 990px) 30vw, 21.66065vw"
              />
              <source
                type="image/jpeg"
                srcSet={getItemImageSrcSet(item.img_app, 'jpg', 'card')}
                sizes="(max-width: 990px) 30vw, 21.66065vw"
              />
              <img
                alt={item?.name}
                src={getItemImageUrl(item.img_app, '585x585')}
                width={2000}
                height={2000}
                loading={isPriority ? 'eager' : 'lazy'}
                fetchPriority={isPriority ? 'high' : 'auto'}
                decoding="async"
                onClick={() => getItem('home', thisCity, item.id)}
                style={{ cursor: 'pointer' }}
              />
            </CdnPicture>

            <div className="badgecontainer">
              {parseInt(item.is_new) == 1 ? (
                <BadgeItem size={'big'} type={'new'} view={'pc'} />
              ) : (
                false
              )}

              {parseInt(item.is_hit) == 1 ? (
                <BadgeItem size={'big'} type={'hit'} view={'pc'} />
              ) : (
                false
              )}

              {parseInt(item?.is_updated) == 1 ? (
                <BadgeItem size={'big'} type={'updated'} view={'pc'} />
              ) : (
                false
              )}

              {item?.tags?.includes(14) === true ? (
                <BadgeItem size={'big'} type={'hot'} view={'pc'} />
              ) : (
                false
              )}
            </div>
          </div>

          <Typography
            className="CardNameItem"
            variant="h5"
            component="span"
            style={{ cursor: 'pointer' }}
            onClick={() => getItem('home', thisCity, item.id)}
          >
            {item.name}
          </Typography>

          <div
            className="dop_text"
            style={{
              cursor: 'pointer',
              justifyContent:
                parseInt(item.cat_id) == 4 ? 'space-evenly' : 'center',
            }}
            onClick={() => getItem('home', thisCity, item.id)}
          >
            {parseInt(item.cat_id) != 4 ? null : (
              <span className="first_text">{item.count_part_new}</span>
            )}

            {parseInt(item.cat_id) == 4 ? <span className="divider" /> : null}

            {parseInt(item.cat_id) == 5 ||
            parseInt(item.cat_id) == 6 ||
            parseInt(item.cat_id) == 7 ||
            parseInt(item.cat_id) == 15 ? null : (
              <span
                className={`second_text ${hasDopSideOffset ? 'withSideOffset' : ''}`}
              >
                {parseInt(item.cat_id) == 14
                  ? item.size_pizza
                  : item.count_part}{' '}
                {parseInt(item.cat_id) == 14
                  ? 'см'
                  : parseInt(item.cat_id) == 6
                    ? 'л'
                    : 'шт.'}{' '}
              </span>
            )}

            {parseInt(item.cat_id) == 5 ||
            parseInt(item.cat_id) == 6 ||
            parseInt(item.cat_id) == 7 ||
            parseInt(item.cat_id) == 15 ? null : (
              <span className="divider" />
            )}

            <span
              className={`third_text ${hasDopSideOffset ? 'withSideOffset' : ''}`}
            >
              {new Intl.NumberFormat('ru-RU').format(item.weight)}{' '}
              {parseInt(item.id) == 17 || parseInt(item.id) == 237
                ? 'шт.'
                : parseInt(item.cat_id) == 6
                  ? 'л'
                  : 'г'}
            </span>
          </div>

          <div
            className="desc_text"
            style={{ cursor: 'pointer' }}
            onClick={() => getItem('home', thisCity, item.id)}
          >
            {item.marc_desc.length > 0 ? item.marc_desc : item.tmp_desc}
          </div>

          {count ? (
            <div className="containerBTN">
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
          ) : (
            <div className="containerBTN">
              <CartCtaButton price={item.price} onClick={add_to_cart} />
            </div>
          )}
        </div>
      </Grid>
    </motion.div>
  );
});
