import type { ReactNode } from 'react';
import { AboutContent } from '@/storefront/pages/about/ui/AboutContent';

interface AboutPageProps {
  header?: ReactNode;
  footer?: ReactNode;
  onBack?: () => void;
  page?: { page_h?: string };
  showScrollTop?: boolean;
  city?: string;
}

export function AboutPagePC({
  header,
  footer,
  onBack,
  page,
  showScrollTop,
  city = 'Тольятти',
}: AboutPageProps) {
  return (
    <>
      {header}
      <AboutContent
        city={city}
        onDocuments={onBack}
        title={page?.page_h}
        showScrollTop={showScrollTop}
      />
      {footer}
    </>
  );
}
