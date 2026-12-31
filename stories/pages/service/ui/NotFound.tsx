import type { ElementType } from 'react';
import styles from './NotFound.module.scss';

interface NotFoundProps {
  goBack: () => void;
  homeHref: string;
  onHome?: () => void;
  Link?: ElementType;
}

export function NotFound({
  goBack,
  homeHref,
  onHome,
  Link = 'a',
}: NotFoundProps) {
  return (
    <main className={styles.wrap} role="main" aria-labelledby="notfound-title">
      <div className={styles.card}>
        <div className={styles.code}>404</div>
        <h1 id="notfound-title">Страница не найдена</h1>
        <p className={styles.desc}>
          К сожалению, такой страницы нет. Проверьте адрес или воспользуйтесь
          кнопками ниже.
        </p>

        <div className={styles.actions}>
          <button
            type="button"
            className={`${styles.notFoundButton} ${styles.notFoundButtonSecondary}`}
            onClick={goBack}
          >
            ← Назад
          </button>
          <Link
            href={homeHref}
            onClick={
              onHome &&
              ((event: React.MouseEvent) => {
                event.preventDefault();
                onHome();
              })
            }
            className={`${styles.notFoundButton} ${styles.notFoundButtonPrimary}`}
          >
            На главную
          </Link>
        </div>
      </div>
    </main>
  );
}
