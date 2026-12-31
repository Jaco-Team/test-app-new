import { useState, type ComponentProps } from 'react';
import { createAuthDemo, type AuthIntent } from '../../model/authDemo';
import { AuthDialog } from './AuthDialog';

// Общая обёртка отдельных историй. Между открытиями сохраняется одна демосессия.
// В журнал Storybook передаём только результат проверки маски, без номера и пароля.
type ExampleProps = Omit<ComponentProps<typeof AuthDialog>, 'onComplete' | 'onAuthenticated'> & {
  onComplete: () => void;
  onSessionStarted: (intent: AuthIntent, masked: boolean, registered: boolean) => void;
};

export function ModalAuthPC({ onSessionStarted, ...props }: ExampleProps) {
  const [auth] = useState(createAuthDemo);
  const [open, setOpen] = useState(true);
  return open ? (
    <AuthDialog {...props} auth={auth}
      onClose={() => { props.onClose(); setOpen(false); }}
      onAuthenticated={(phone, intent) => onSessionStarted(intent, /^8 \(\d{3}\) \d{3}-\d{2}-\d{2}$/.test(phone), auth.isRegistered(phone))}
      onComplete={() => { props.onComplete(); setOpen(false); }} />
  ) : <button type="button" onClick={() => setOpen(true)}>Открыть вход</button>;
}
