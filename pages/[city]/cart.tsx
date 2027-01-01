import type { GetServerSidePropsContext } from 'next';
import {
  useCityPage,
  type CityPageProps,
} from '@/site/features/city/model/useCityPage';
import { loadCityPage } from '@/site/pages/city/api/loadCityPage';
import React from 'react';

import dynamic from 'next/dynamic';

import Footer from '@/site/widgets/footer/ui/Footer';
const CartPage = dynamic(() => import('@/site/pages/cart/ui/CartPage'));
const LoadMap = dynamic(() => import('@/site/features/address/model/loadMap'));

import { roboto } from '@/storefront/shared/ui/Font';

export default React.memo(function Cart(props: CityPageProps) {
  const { city, page, links } = props.data1;
  useCityPage(props.data1, 'cart');

  return (
    <div className={roboto.variable}>
      {city == '' ? false : <LoadMap city={city} />}

      <CartPage page={page} cityName={city} />

      <Footer cityName={city} active_page={'cart'} links={links} />
    </div>
  );
});

export function getServerSideProps(context: GetServerSidePropsContext) {
  return loadCityPage(context, 'cart');
}
