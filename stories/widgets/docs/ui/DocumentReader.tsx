import type { MouseEvent } from 'react';
import { getCityTextPagePresentation } from '@/storefront/shared/routing/cityTextPage';
import { allergensUrl } from '@stories/shared/lib/storybook/siteLinks';
import { citySlug, getDocument, reminder } from '../model/documents';
import { DocumentContent } from '@/storefront/widgets/docs/ui/DocumentContent';
import './DocsPage.scss';

interface DocumentReaderProps {
  city: string;
  slug?: string;
  onSelect: (slug: string) => void;
  showAllDocuments?: boolean;
}

// Только для Storybook: снимки ответов CMS и переходы без смены URL браузера.
export function DocumentReader({
  city,
  slug = 'document',
  onSelect,
  showAllDocuments = true,
}: DocumentReaderProps) {
  const page = getDocument(city, slug);
  const presentation = getCityTextPagePresentation(slug);

  function navigate(event: MouseEvent<HTMLDivElement>) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
      return;
    const link = (event.target as Element).closest('a');
    if (
      !link ||
      (link.origin !== location.origin && link.hostname !== 'jacofood.ru')
    )
      return;
    const match = link.pathname.match(/^\/(?:samara|togliatti)\/([^/]+)\/?$/);
    if (!match) return;
    event.preventDefault();
    onSelect(match[1]);
  }

  return (
    <div className="store-documents" lang="ru" onClick={navigate}>
      {slug === reminder && (
        <link rel="stylesheet" href="/health-reminder/health-reminder.css" />
      )}
      <div className={presentation.rootClass}>
        <div className={presentation.contentWrapperClass}>
          <DocumentContent
            city={citySlug(city)}
            slug={page ? slug : 'document'}
            page={page}
            presentation={presentation}
            allergensUrl={allergensUrl}
            showAllDocuments={showAllDocuments}
          />
        </div>
      </div>
    </div>
  );
}
