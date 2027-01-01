import type { MouseEvent } from 'react';
import { normalizeSitemap } from '@/storefront/pages/sitemap/model/normalizeSitemap';
import data from '../model/sitemap.json';
import { SitemapView } from '@/storefront/pages/sitemap/ui/SitemapView';
import './SitemapContent.scss';

interface SitemapProps {
  city: string;
  onNavigate: (path: string) => void;
  empty?: boolean;
}

export function SitemapContent({ city, onNavigate, empty }: SitemapProps) {
  const slug = ['Самара', 'samara'].includes(city) ? 'samara' : 'togliatti';
  const { pages, promotions } = data[slug];
  const content = normalizeSitemap(
    empty
      ? {}
      : {
          pages,
          category: data.category,
          promotions: promotions.map((promo) => ({
            ...promo,
            is_active_actii: 1,
          })),
        }
  );

  function navigate(event: MouseEvent<HTMLDivElement>) {
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    )
      return;
    const link = (event.target as Element).closest('a');
    if (!link) return;
    event.preventDefault();
    onNavigate(link.pathname + link.search);
  }

  return (
    <div className="store-sitemap" onClick={navigate}>
      <SitemapView city={slug} {...content} />
    </div>
  );
}
