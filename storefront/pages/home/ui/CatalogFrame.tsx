import type { CSSProperties, ReactNode, Ref } from 'react';
import DeliveryTitle from './DeliveryTitle';
import PreFooterText from './PreFooterText';
import styles from './CatalogFeedback.module.scss';

interface CatalogFrameProps {
  as?: 'main' | 'div';
  page?: { page_h?: string; content?: string };
  style?: CSSProperties;
  banner: ReactNode;
  menuRef?: Ref<HTMLDivElement>;
  children: ReactNode;
}

export function CatalogFrame({
  as: Root = 'main',
  page,
  style,
  banner,
  menuRef,
  children,
}: CatalogFrameProps) {
  return (
    <Root className="store-home__main" style={style}>
      {banner}
      <div ref={menuRef} className="store-home__menu">
        <DeliveryTitle text={page?.page_h} />
        {children}
      </div>
      <PreFooterText htmlContent={page?.content} />
    </Root>
  );
}

interface CatalogFeedbackProps {
  status: 'loading' | 'error' | 'empty';
  filtered?: boolean;
  onRetry?: () => void;
}

export function CatalogFeedback({
  status,
  filtered,
  onRetry,
}: CatalogFeedbackProps) {
  if (status === 'loading') {
    return (
      <div role="status" aria-label="Загружаем меню" className={styles.loading}>
        <span />
        <span />
        <span />
        <span />
      </div>
    );
  }
  if (status === 'error') {
    return (
      <div role="alert" className={styles.notice}>
        <p>Не удалось загрузить меню</p>
        {onRetry && (
          <button type="button" onClick={onRetry}>
            Попробовать снова
          </button>
        )}
      </div>
    );
  }
  return (
    <div role="status" className={styles.notice}>
      {filtered
        ? 'По этому фильтру блюд нет'
        : 'В этом городе пока нет доступных блюд'}
    </div>
  );
}
