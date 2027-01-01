import type { ElementType, MouseEventHandler } from 'react';
import {
  Grid,
  Typography,
  useMediaQuery,
} from '@/storefront/shared/ui/PageMaterial';
import {
  ArrowLeftMobile,
  ArrowRightMobile,
} from '@/storefront/shared/ui/icons/navigation';
import { sanitizeHtml } from '@/storefront/shared/lib/sanitizeHtml';
import { BREAKPOINTS } from '@/storefront/shared/lib/layout/breakpoints';
import {
  breadcrumbs,
  menu,
  mobileMenu,
  reminder,
  titles,
  type DocumentKey,
} from '../model/navigation';
import styles from './DocumentContent.module.scss';

interface DocumentContentProps {
  city: string;
  slug: string;
  page?: { page_h?: string; content?: string };
  presentation?: { classNameMobile?: string; classNamePC?: string };
  allergensUrl?: string;
  Link?: ElementType;
  onFollow?: (key: DocumentKey) => void;
  onContentClick?: MouseEventHandler<HTMLDivElement>;
  showAllDocuments?: boolean;
}

export function DocumentContent({
  city,
  slug,
  page,
  presentation,
  allergensUrl,
  Link = 'a',
  onFollow,
  onContentClick,
  showAllDocuments = false,
}: DocumentContentProps) {
  const mobile = useMediaQuery(`(max-width: ${BREAKPOINTS.compactMax}px)`);

  function documentLink(path: DocumentKey, inMenu: boolean) {
    const external = path === 'allergens';
    if (external && !allergensUrl) return null;
    const active = path === slug;
    const Anchor = external ? 'a' : Link;
    const link = (
      <Anchor
        key={path}
        href={external ? allergensUrl : `/${city}/${path}`}
        target={external ? '_blank' : undefined}
        rel={external ? 'noopener' : undefined}
        className={active ? 'active' : undefined}
        aria-current={active ? 'page' : undefined}
        onClick={() => onFollow?.(path)}
      >
        {inMenu ? (
          <div className="linkDocumentMobile">
            <span>{titles[path]}</span>
            <ArrowRightMobile />
          </div>
        ) : (
          titles[path]
        )}
      </Anchor>
    );
    return inMenu ? (
      link
    ) : (
      <li key={path} className={active ? 'activeMarker' : undefined}>
        {link}
      </li>
    );
  }

  if (slug === 'document') {
    if (!mobile && !showAllDocuments) return null;
    return (
      <Grid className="pageDocumentMobile" style={{ display: 'flex' }}>
        <div className="containerDocumentMobile">
          <nav className="listDocumentMobile" aria-label="Документы">
            {(mobile ? mobileMenu : menu).map((path) =>
              documentLink(path, true)
            )}
          </nav>
        </div>
      </Grid>
    );
  }

  const className = mobile
    ? presentation?.classNameMobile
    : presentation?.classNamePC;
  return (
    <Grid container className="pageTextPCWrap">
      <Grid
        className={className}
        style={{ minHeight: slug === 'jobs' ? '50vh' : undefined }}
      >
        {mobile && (
          <Link
            className="arrow"
            href={`/${city}/document`}
            aria-label="Документы"
          >
            <ArrowLeftMobile />
          </Link>
        )}
        <Grid size={12} style={{ paddingBottom: 15 }}>
          <Typography variant="h5" component="h1">
            {page?.page_h ?? ''}
          </Typography>
        </Grid>
        {page?.content && (
          <Grid
            size={12}
            className={styles.content}
            onClick={onContentClick}
            dangerouslySetInnerHTML={{ __html: sanitizeHtml(page.content) }}
          />
        )}
        {slug === reminder && (
          <Grid size={12} style={{ paddingBottom: 15 }}>
            <a
              className={`download ${styles.download}`}
              aria-label="Скачать памятку в PDF"
              href="https://storage.yandexcloud.net/site-other-data/health_reminder_jaco.pdf?response-content-disposition=attachment%3B%20filename%3Dhealth_reminder_jaco.pdf"
            >
              <span className="download_text">Скачать</span>
            </a>
          </Grid>
        )}
      </Grid>
      {!mobile && (
        <Grid
          className="DocsBreadcrumbs"
          style={{ paddingBottom: 15 }}
          component="nav"
          aria-label="Документы"
        >
          <div>
            <div>
              <span>Документы</span>
            </div>
            <ul>{breadcrumbs.map((path) => documentLink(path, false))}</ul>
          </div>
        </Grid>
      )}
    </Grid>
  );
}
