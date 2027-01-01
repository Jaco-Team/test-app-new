export function AppErrorFallback({
  city,
  resetError,
  onHome,
}: {
  city?: string;
  resetError: () => void;
  onHome?: () => void;
}) {
  const homeHref = city ? `/${city}` : '/';

  return (
    <div
      style={{
        boxSizing: 'border-box',
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        padding: '24px',
        background:
          'radial-gradient(1200px 600px at 10% -10%, rgba(204, 0, 51, 0.08), transparent 60%), #f7f7f8',
      }}
    >
      <div
        style={{
          boxSizing: 'border-box',
          maxWidth: '610px',
          width: '100%',
          background: '#ffffff',
          border: '1px solid #e5e7eb',
          borderRadius: '20px',
          boxShadow: '0 18px 40px rgba(15, 23, 42, 0.08)',
          padding: '28px 24px',
          textAlign: 'center',
        }}
      >
        <h1 style={{ margin: '0 0 12px', fontSize: '28px' }}>
          Страница загрузилась с ошибкой
        </h1>
        <p style={{ margin: '0 0 20px', color: '#6b7280', lineHeight: 1.5 }}>
          Похоже, часть скриптов или данных не успела загрузиться из-за
          нестабильного соединения. Попробуйте обновить страницу.
        </p>

        <div
          style={{
            display: 'flex',
            gap: '12px',
            justifyContent: 'center',
            flexWrap: 'wrap',
          }}
        >
          <button
            type="button"
            onClick={resetError}
            style={{
              border: 'none',
              borderRadius: '999px',
              background: '#cc0033',
              color: '#ffffff',
              padding: '12px 18px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Обновить страницу
          </button>

          <a
            href={homeHref}
            onClick={
              onHome &&
              ((event) => {
                event.preventDefault();
                onHome();
              })
            }
            style={{
              borderRadius: '999px',
              border: '1px solid #d1d5db',
              color: '#111827',
              padding: '12px 18px',
              fontWeight: 700,
              textDecoration: 'none',
            }}
          >
            На главную
          </a>
        </div>
      </div>
    </div>
  );
}
