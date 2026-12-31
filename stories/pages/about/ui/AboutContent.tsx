import { useEffect, useId, useState } from 'react';
import { Grid, Typography, useMediaQuery } from '@mui/material';
import { ArrowLeftMobile } from '@/ui/Icons';
import { observeScrollSections } from '@/utils/sectionScrollSpy';
import { BREAKPOINTS } from '@stories/shared/lib/layout/breakpoints';
import { AboutIntro } from '@stories/widgets/about/ui/AboutIntro';
import { aboutSections } from '@stories/widgets/about/ui/AboutSections';
import './AboutPagePC.scss';

interface AboutContentProps {
  city: string;
  onDocuments?: () => void;
  title?: string;
  showScrollTop?: boolean;
}

export function AboutContent({ city, onDocuments, title = 'О нас', showScrollTop }: AboutContentProps) {
  const prefix = useId();
  const mobile = useMediaQuery(`(max-width: ${BREAKPOINTS.compactMax}px)`, { noSsr: true });
  const [active, setActive] = useState('');
  const cityPath = city === 'Самара' ? 'samara' : 'togliatti';
  useEffect(() => {
    if (mobile) return;
    return observeScrollSections(aboutSections.map(({ id }) => `${prefix}-${id}`), setActive);
  }, [mobile, prefix]);

  return (
    <main className="story-about" id={prefix}>
      <Grid container spacing={3} className="aboutPagePCWrap" style={{ width: '100%', margin: 0 }}>
        <Grid className="PAGEabout" style={{ paddingBottom: 15 }}>
          <Grid size={12} className="about">
            {mobile && (
              <a
                href={`/${cityPath}/document`} className="arrow" aria-label="Назад к документам"
                onClick={onDocuments && ((event) => { event.preventDefault(); onDocuments(); })}
              >
                <ArrowLeftMobile aria-hidden="true" />
              </a>
            )}
            <Typography variant="h1">{title}</Typography>
            <AboutIntro />
          </Grid>
          {aboutSections.map(({ id, title, Content }) => (
            <Grid key={id} size={12} component="section" id={`${prefix}-${id}`} tabIndex={-1}>
              <Typography variant="h2">{title}</Typography>
              <Content />
            </Grid>
          ))}
          <Grid size={12}>
            <p>
              <strong>
                Мы искренне надеемся, что наше знакомство перерастёт в крепкую дружбу. С Жако — всегда легко!
              </strong>
            </p>
            {showScrollTop && <a href={`#${prefix}`}>Наверх ↑</a>}
          </Grid>
        </Grid>
        {!mobile && (
          <Grid component="nav" className="DocsBreadcrumbs" aria-label="Оглавление" style={{ paddingBottom: 15 }}>
            <div>
              <span>О компании</span>
              <ul>
                {aboutSections.map(({ id, title }) => {
                  const target = `${prefix}-${id}`;
                  return (
                    <li key={id}>
                      <a
                        href={`#${target}`}
                        className={active === target ? 'active' : undefined}
                        aria-current={active === target ? 'location' : undefined}
                        onClick={(event) => {
                          const section = document.getElementById(target);
                          if (!section) return;
                          event.preventDefault();
                          section.focus({ preventScroll: true });
                          const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                          section.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth' });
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
