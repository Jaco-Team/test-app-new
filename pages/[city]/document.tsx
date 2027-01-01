import type { GetServerSidePropsContext } from 'next';
import {
  useCityPage,
  type CityPageProps,
} from '@/site/features/city/model/useCityPage';
import { loadCityPage } from '@/site/pages/city/api/loadCityPage';
import React from 'react';

import Footer from '@/site/widgets/footer/ui/Footer';
import PageText from '@/site/widgets/docs/ui/PageText';

import { roboto } from '@/storefront/shared/ui/Font';

export default React.memo(function Document(props: CityPageProps) {
  const { city, links } = props.data1;
  useCityPage(props.data1, 'document');

  return (
    <div className={roboto.variable}>
      <PageText cityName={city} slug="document" links={links} />

      <Footer cityName={city} active_page={'document'} links={links} />
    </div>
  );
});

export function getServerSideProps(context: GetServerSidePropsContext) {
  return loadCityPage(context, 'document');
}
