import './NotFound.scss';

export function NotFound({ goBack, onHome }: { goBack: () => void; onHome: () => void }) {
  return (
    <div className="site-not-found">
      <main className="wrap" role="main" aria-labelledby="notfound-title">
        <div className="card">
          <div className="code">404</div>
          <h1 id="notfound-title">Страница не найдена</h1>
          <p className="desc">
            К сожалению, такой страницы нет. Проверьте адрес или воспользуйтесь
            кнопками ниже.
          </p>

          <div className="actions">
            <button
              className="notFoundButton notFoundButtonSecondary"
              onClick={goBack}
            >
              ← Назад
            </button>
            <a
              href="/togliatti" onClick={(event) => { event.preventDefault(); onHome(); }}
              className="notFoundButton notFoundButtonPrimary"
            >
              На главную
            </a>
          </div>
        </div>
      </main>
    </div>
  );
}
