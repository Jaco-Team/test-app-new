import { Fragment, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { CatalogPage, CatalogSection } from '@stories/shared/lib/storybook/catalog/Catalog';
import './CaseGallery.scss';

type Example = { group: string; label: string; hint?: string };
type GalleryProps<T extends Example> = {
  title: string;
  description: string;
  examples: readonly T[];
  initial?: T;
  inline?: boolean;
  children: (example: T, close: () => void) => ReactNode;
};

// Смена состояния пересоздаёт только образец и его тестовую сессию.
export function CaseGallery<T extends Example>({ title, description, examples, initial, inline, children }: GalleryProps<T>) {
  const [active, select] = useState(initial);
  const [revision, reset] = useState(0);
  const selectedButton = useRef<HTMLButtonElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (!inline || !revision || !active) return;
    const frame = requestAnimationFrame(() => {
      if (document.activeElement?.closest('[role="dialog"], [role="alertdialog"]')) return;
      back.current?.focus({ preventScroll: true });
      back.current?.scrollIntoView({ block: 'start' });
    });
    return () => cancelAnimationFrame(frame);
  }, [inline, active, revision]);
  const close = () => select(undefined);
  return <>
    <CatalogPage title={title} description={description}>
      {Array.from(new Set(examples.map(item => item.group))).map(group => (
        <CatalogSection key={group} title={group}>
          <div className="ds-case-list">
            {examples.filter(item => item.group === group).map(item =>
              <button key={item.label} type="button" aria-pressed={item === active} ref={item === active ? selectedButton : null}
                onClick={() => { select(item); reset(value => value + 1); }}>
                {item.label}
              </button>)}
          </div>
        </CatalogSection>
      ))}
      {inline && active && <div className="ds-case-list ds-case-back">
        <button type="button" ref={back} onClick={() => selectedButton.current?.focus()}>К выбору состояния</button>
        <strong>{active.label}</strong>
      </div>}
      {active?.hint && <p className="ds-case-note">{active.hint}</p>}
    </CatalogPage>
    {active && <Fragment key={revision}>{children(active, close)}</Fragment>}
  </>;
}
