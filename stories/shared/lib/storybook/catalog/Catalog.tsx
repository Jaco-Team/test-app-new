import {
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { getViewportMode } from '@/storefront/shared/lib/layout/breakpoints';
import './Catalog.scss';

const devices = {
  compact: 'Телефон',
  regular: 'Планшет',
  expanded: 'Компьютер',
};

function subscribe(update: () => void) {
  window.addEventListener('resize', update);
  return () => window.removeEventListener('resize', update);
}

export function useViewportWidth() {
  return useSyncExternalStore(
    subscribe,
    () => window.innerWidth,
    () => 0
  );
}

type SectionProps = {
  title: string;
  description?: string;
  children: ReactNode;
};

export function CatalogPage({ title, description, children }: SectionProps) {
  const width = useViewportWidth();
  return (
    <main className="ds-catalog">
      <header className="ds-heading">
        <div className="ds-heading__bar">
          <span>
            <svg
              width="18"
              height="18"
              viewBox="0 0 18 18"
              fill="#dd1a32"
              aria-hidden="true"
            >
              <rect width="8" height="8" rx="2" />
              <circle cx="14" cy="4" r="4" />
              <rect y="10" width="8" height="8" rx="4" />
              <rect x="10" y="10" width="8" height="8" rx="2" />
            </svg>
            Дизайн-система
          </span>
          <span className="ds-heading__device">
            {devices[getViewportMode(width)]} · {width} px
          </span>
        </div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </header>
      {children}
    </main>
  );
}

export function CatalogSection({
  title,
  description,
  actions,
  children,
}: SectionProps & { actions?: ReactNode }) {
  return (
    <section className="ds-section">
      <div className="ds-section__heading">
        <div>
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function SpecimenGrid({ children }: { children: ReactNode }) {
  return <div className="ds-grid">{children}</div>;
}

type SpecimenProps = SectionProps & { code?: string; measureButton?: boolean };

export function Specimen({
  title,
  description,
  code,
  children,
  measureButton,
}: SpecimenProps) {
  const preview = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState('');
  useLayoutEffect(() => {
    if (!measureButton) return;
    const button = preview.current?.querySelector('button');
    if (!button) return;
    const label = button.querySelector('span') || button;
    const update = () => {
      const { width, height } = button.getBoundingClientRect();
      const fontSize = parseFloat(getComputedStyle(label).fontSize);
      const text = label.textContent
        ? ' · текст ' +
          fontSize.toLocaleString('ru-RU', { maximumFractionDigits: 2 }) +
          ' px'
        : '';
      setDimensions(
        Math.round(width) + ' × ' + Math.round(height) + ' px' + text
      );
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(button);
    if (label !== button) observer.observe(label);
    return () => observer.disconnect();
  }, [measureButton, code]);

  return (
    <div className="ds-specimen">
      <div className="ds-specimen__preview" ref={preview}>
        {children}
      </div>
      <div className="ds-specimen__caption">
        <strong>{title}</strong>
        {measureButton && dimensions && <p>{dimensions}</p>}
        {description && <p>{description}</p>}
        {code && <code>{code}</code>}
      </div>
    </div>
  );
}

interface CopyValueProps {
  value: string;
  label?: string;
  onUnavailable?: () => void;
}

export function CopyValue({
  value,
  label = 'Скопировать ' + value,
  onUnavailable,
}: CopyValueProps) {
  const [result, setResult] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setResult('Скопировано');
    } catch {
      onUnavailable?.();
      setResult('Выделите текст и скопируйте вручную');
    }
  }
  return (
    <button
      className="ds-copy"
      type="button"
      aria-label={label}
      title={result || label}
      onClick={copy}
      onBlur={() => setResult('')}
      onMouseLeave={() => setResult('')}
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {result === 'Скопировано' ? (
          <path d="M3 10l5 5 9-10" />
        ) : (
          <>
            <rect x="7" y="7" width="10" height="11" rx="2" />
            <path d="M4 13H3a1 1 0 0 1-1-1V4a2 2 0 0 1 2-2h8a1 1 0 0 1 1 1v1" />
          </>
        )}
      </svg>
      <span role="status">{result}</span>
    </button>
  );
}
