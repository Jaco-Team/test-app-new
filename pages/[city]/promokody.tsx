import type { GetServerSidePropsContext } from 'next';
import dynamic from 'next/dynamic';
import type { CityPageProps } from '@/site/features/city/model/useCityPage';
import { ProfileLayout } from '@/site/pages/profile/ui/ProfileLayout';
import { loadCityPage } from '@/site/pages/city/api/loadCityPage';

const Content = dynamic(() => import('@/site/pages/profile/ui/PromokodyPage'));

export default function ProfileRoute({ data1 }: CityPageProps) {
  return (
    <ProfileLayout data={data1} section="promokody">
      <Content page={data1.page} this_module="promokody" city={data1.city} />
    </ProfileLayout>
  );
}

export function getServerSideProps(context: GetServerSidePropsContext) {
  return loadCityPage(context, 'promokody');
}
