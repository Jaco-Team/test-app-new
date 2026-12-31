import { Component, useId, type ReactNode } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';

// Разметка и повторная попытка из modules/header/modalAuth/page.js.
// Поля остаются в родительской форме при повторном монтировании текущего шага.
export class AuthBoundary extends Component<{
  mobile: boolean;
  onClose: () => void;
  onRetry: () => void;
  unavailable: boolean;
  children: ReactNode;
}> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    const { children, mobile, onClose, onRetry, unavailable } = this.props;
    if (!this.state.hasError && !unavailable) return children;
    return (
      <div style={{ padding: mobile ? '6vw 0 2vw' : '24px 0 8px', display: 'grid', gap: mobile ? '4vw' : 16 }}>
        <div role="alert" style={{ fontSize: mobile ? '5.1vw' : 24, fontWeight: 700, textAlign: 'center' }}>
          Авторизация временно недоступна
        </div>
        <div style={{ fontSize: mobile ? '4.1vw' : 16, lineHeight: 1.45, textAlign: 'center', color: 'rgba(0, 0, 0, 0.6)' }}>
          Форма входа открылась с ошибкой. Попробуйте открыть ее еще раз или обновить страницу.
        </div>
        <div style={{ display: 'flex', justifyContent: 'center', gap: mobile ? '3vw' : 12, flexWrap: 'wrap' }}>
          <Button variant="contained" onClick={() => { this.setState({ hasError: false }); onRetry(); }}>
            Попробовать снова
          </Button>
          <Button variant="outlined" onClick={onClose}>Закрыть</Button>
        </div>
      </div>
    );
  }
}

// Локальный эквивалент видимого задания SmartCaptcha. Внешние скрипты не подключаются.
export function DemoCaptcha({ onCancel, onSuccess }: { onCancel: () => void; onSuccess: () => void }) {
  const title = useId();
  return (
    <Dialog open aria-labelledby={title} onClose={onCancel}>
      <DialogTitle id={title}>Проверка перед отправкой кода</DialogTitle>
      <DialogContent>Это демонстрация проверки. Подтвердите, что вы не робот.</DialogContent>
      <DialogActions>
        <Button onClick={onCancel}>Отмена</Button>
        <Button variant="contained" onClick={onSuccess}>Я не робот</Button>
      </DialogActions>
    </Dialog>
  );
}
