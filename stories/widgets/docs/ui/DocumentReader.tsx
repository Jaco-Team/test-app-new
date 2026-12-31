import { Grid, Typography, useMediaQuery } from '@mui/material';
import type { MouseEvent } from 'react';
import { ArrowLeftMobile, ArrowRightMobile } from '@/ui/Icons';
import { getCityTextPagePresentation } from '@/utils/cityPageRoute';
import { BREAKPOINTS } from '@stories/shared/lib/layout/breakpoints';
import { breadcrumbs, citySlug, getDocument, menu, mobileMenu, reminder, titles } from '../model/documents';
import './DocsPage.scss';

interface DocumentReaderProps {
  city: string;
  slug?: string;
  onSelect: (slug: string) => void;
}

export function DocumentReader({ city, slug = 'document', onSelect }: DocumentReaderProps) {
  const mobile = useMediaQuery(`(max-width: ${BREAKPOINTS.compactMax}px)`, { noSsr: true });
  const page = getDocument(city, slug);
  const { classNameMobile, classNamePC, rootClass, contentWrapperClass } = getCityTextPagePresentation(slug);
  const href = (path: string) => path.startsWith('https:') ? path : `/${citySlug(city)}/${path}`;

  function navigate(event: MouseEvent<HTMLDivElement>) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = (event.target as Element).closest('a');
    if (!link || (link.origin !== location.origin && link.hostname !== 'jacofood.ru')) return;
    const match = link.pathname.match(/^\/(?:samara|togliatti)\/([^/]+)\/?$/);
    if (!match) return;
    event.preventDefault();
    onSelect(match[1]);
  }

  return (
    <div className="store-documents" lang="ru" onClick={navigate}>
      {!page ? (
        <Grid className="pageDocumentMobile">
          <div className="containerDocumentMobile">
            <nav className="listDocumentMobile" aria-label="Документы">
              {(mobile ? mobileMenu : menu).map((path) => (
                <a key={path} href={href(path)} target={path.startsWith('https:') ? '_blank' : undefined} rel="noopener">
                  <div className="linkDocumentMobile">
                    <span>{titles[path]}</span><ArrowRightMobile />
                  </div>
                </a>
              ))}
            </nav>
          </div>
        </Grid>
      ) : (
        <div className={rootClass}>
          <div className={contentWrapperClass}>
            <Grid container className="pageTextPCWrap">
              <Grid className={mobile ? classNameMobile : classNamePC} style={{ minHeight: slug === 'jobs' ? '50vh' : undefined }}>
                {mobile && <a className="arrow" href={href('document')} aria-label="Документы"><ArrowLeftMobile /></a>}
                <Grid size={12} style={{ paddingBottom: 15 }}>
                  <Typography variant="h5" component="h1">{page.page_h}</Typography>
                </Grid>
                <Grid size={12} className="document-content" dangerouslySetInnerHTML={{ __html: page.content }} />
                {slug === reminder && (
                  <Grid size={12} style={{ paddingBottom: 15 }}>
                    <link rel="stylesheet" href="/health-reminder/health-reminder.css" />
                    <a className="download" aria-label="Скачать памятку в PDF"
                      href="https://storage.yandexcloud.net/site-other-data/health_reminder_jaco.pdf?response-content-disposition=attachment%3B%20filename%3Dhealth_reminder_jaco.pdf">
                      <span className="download_text">Скачать</span>
                    </a>
                  </Grid>
                )}
              </Grid>
              {!mobile && (
                <Grid className="DocsBreadcrumbs" style={{ paddingBottom: 15 }} component="nav" aria-label="Документы">
                  <div>
                    <div><span>Документы</span></div>
                    <ul>
                      {breadcrumbs.map((path) => (
                        <li key={path} className={slug === path ? 'activeMarker' : ''}>
                          <a className={slug === path ? 'active' : ''} href={href(path)}
                            aria-current={slug === path ? 'page' : undefined}
                            target={path.startsWith('https:') ? '_blank' : undefined} rel="noopener">
                            {titles[path]}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                </Grid>
              )}
            </Grid>
          </div>
        </div>
      )}
    </div>
  );
}
