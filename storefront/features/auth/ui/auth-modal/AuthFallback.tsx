import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from '@/storefront/shared/ui/PageMaterial';

// Поля остаются в родительской форме при повторном монтировании текущего шага.
export class AuthBoundary extends Component<{
  mobile: boolean;
  onClose: () => void;
  onRetry: () => void;
  unavailable: boolean;
  onError?: (error: Error, info: ErrorInfo) => void;
  renderFallback?: (content: ReactNode) => ReactNode;
  children: ReactNode;
}> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    this.props.onError?.(error, info);
  }

  render() {
    const { children, mobile, onClose, onRetry, unavailable } = this.props;
    if (!this.state.hasError && !unavailable) return children;
    const fallback = (
      <div
        style={{
          padding: mobile ? '6vw 0 2vw' : '24px 0 8px',
          display: 'grid',
          gap: mobile ? '4vw' : 16,
        }}
      >
        <div
          role="alert"
          style={{
            fontSize: mobile ? '5.1vw' : 24,
            fontWeight: 700,
            textAlign: 'center',
          }}
        >
          Авторизация временно недоступна
        </div>
        <div
          style={{
            fontSize: mobile ? '4.1vw' : 16,
            lineHeight: 1.45,
            textAlign: 'center',
            color: 'rgba(0, 0, 0, 0.6)',
          }}
        >
          Форма входа открылась с ошибкой. Попробуйте открыть ее еще раз или
          обновить страницу.
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            gap: mobile ? '3vw' : 12,
            flexWrap: 'wrap',
          }}
        >
          <Button
            variant="contained"
            onClick={() => {
              this.setState({ hasError: false });
              onRetry();
            }}
          >
            Попробовать снова
          </Button>
          <Button variant="outlined" onClick={onClose}>
            Закрыть
          </Button>
        </div>
      </div>
    );
    return this.props.renderFallback?.(fallback) ?? fallback;
  }
}
