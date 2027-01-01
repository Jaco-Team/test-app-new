import { useEffect, useId, useState } from 'react';
import {
  Grid,
  Typography,
  useMediaQuery,
} from '@/storefront/shared/ui/PageMaterial';
import Link from 'next/link';
import { ArrowLeftMobile } from '@/storefront/shared/ui/icons/navigation';
import { observeScrollSections } from '@/storefront/shared/lib/sectionScrollSpy';
import { BREAKPOINTS } from '@/storefront/shared/lib/layout/breakpoints';
import { AboutIntro } from '@/storefront/widgets/about/ui/AboutIntro';
import { aboutSections } from '@/storefront/widgets/about/ui/AboutSections';
import styles from './AboutContent.module.scss';

interface AboutContentProps {
  city: string;
  onDocuments?: () => void;
  title?: string;
  showScrollTop?: boolean;
  sectionPrefix?: string;
}

export function AboutContent({
  city,
  onDocuments,
  title,
  showScrollTop,
  sectionPrefix,
}: AboutContentProps) {
  const pageId = useId();
  // На сайте сохраняем публичные якоря #tag1–#tag8. В историях несколько экземпляров могут быть рядом.
  const prefix = sectionPrefix ?? `${pageId}-`;
  const mobile = useMediaQuery(`(max-width: ${BREAKPOINTS.compactMax}px)`);
  const [active, setActive] = useState(prefix + aboutSections[0].id);
  const cityPath =
    city === 'Самара' ? 'samara' : city === 'Тольятти' ? 'togliatti' : city;
  useEffect(() => {
    if (mobile) return;
    return observeScrollSections(
      aboutSections.map(({ id }) => prefix + id),
      setActive
    );
  }, [mobile, prefix]);

  return (
    <main className={`story-about ${styles.content}`} id={pageId}>
      <Grid
        container
        spacing={3}
        className="aboutPagePCWrap"
        style={{ width: '100%', margin: 0 }}
      >
        <Grid className="PAGEabout" style={{ paddingBottom: 15 }}>
          <Grid size={12} className="about">
            {mobile && (
              <Link
                href={`/${cityPath}/document`}
                className="arrow"
                aria-label="Назад к документам"
                onClick={
                  onDocuments &&
                  ((event) => {
                    event.preventDefault();
                    onDocuments();
                  })
                }
              >
                <ArrowLeftMobile aria-hidden="true" />
              </Link>
            )}
            <Typography variant="h1">{title?.trim() || 'О нас'}</Typography>
            <AboutIntro />
          </Grid>
          {aboutSections.map(({ id, title, Content }) => (
            <Grid
              key={id}
              size={12}
              component="section"
              id={prefix + id}
              tabIndex={-1}
            >
              <Typography variant="h2">{title}</Typography>
              <Content />
            </Grid>
          ))}
          <Grid size={12}>
            <p>
              <strong>
                Мы искренне надеемся, что наше знакомство перерастёт в крепкую
                дружбу. С Жако — всегда легко!
              </strong>
            </p>
            {showScrollTop && <a href={`#${pageId}`}>Наверх ↑</a>}
          </Grid>
        </Grid>
        {!mobile && (
          <Grid
            component="nav"
            className="DocsBreadcrumbs"
            aria-label="Оглавление"
            style={{ paddingBottom: 15 }}
          >
            <div>
              <span>О компании</span>
              <ul>
                {aboutSections.map(({ id, title }) => {
                  const target = prefix + id;
                  return (
                    <li key={id}>
                      <a
                        href={`#${target}`}
                        className={active === target ? 'active' : undefined}
                        aria-current={
                          active === target ? 'location' : undefined
                        }
                        onClick={(event) => {
                          const section = document.getElementById(target);
                          if (!section) return;
                          event.preventDefault();
                          section.focus({ preventScroll: true });
                          const reduced = window.matchMedia(
                            '(prefers-reduced-motion: reduce)'
                          ).matches;
                          section.scrollIntoView({
                            behavior: reduced ? 'instant' : 'smooth',
                          });
                        }}
                      >
                        {title}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          </Grid>
        )}
      </Grid>
    </main>
  );
}
