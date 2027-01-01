import {
  getCleaningSchedule,
  getCleaningSchedulePaths,
} from '@/storefront/shared/lib/cleaningSchedules';

export { default } from '@/site/pages/cleaning/ui/CleaningSchedulePage';

export function getStaticPaths() {
  return {
    paths: getCleaningSchedulePaths(),
    fallback: false,
  };
}

export function getStaticProps({
  params,
}: import('next').GetStaticPropsContext<{
  location: string;
  document: string;
}>) {
  const schedule = getCleaningSchedule(params?.location, params?.document);

  if (!schedule) {
    return { notFound: true };
  }

  return {
    props: { schedule },
  };
}
