import { useId, useRef, useState, type FormEvent } from 'react';
import {
  Button,
  Dialog,
  DialogContent,
  IconButton,
  SwipeableDrawer,
  TextField,
} from '@/storefront/shared/ui/PageMaterial';
import { IconClose } from '@/storefront/shared/ui/icons/navigation';
import { isValidEmail, normalizeEmail } from '@/storefront/shared/lib/email';

interface ReceiptEmailProps {
  mobile: boolean;
  className?: string;
  email?: string;
  onClose: () => void;
  onSave: (email: string) => void | Promise<boolean>;
}

const title = 'Введите электронную почту';

export function ReceiptEmailView({
  mobile,
  email,
  onClose,
  onSave,
  className = '',
}: ReceiptEmailProps) {
  const errorId = useId();
  const pending = useRef(false);
  const [saving, setSaving] = useState(false);
  const [value, setValue] = useState(() => normalizeEmail(email));
  const [error, setError] = useState(() =>
    value && !isValidEmail(value)
      ? 'Сохранённое значение не похоже на email'
      : ''
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending.current) return;
    const next = normalizeEmail(value);
    if (!next) return setError(title);
    if (!isValidEmail(next))
      return setError('Введите корректный email, например name@example.ru');
    pending.current = true;
    setSaving(true);
    setError('');
    try {
      if ((await onSave(next)) === false)
        setError('Не удалось сохранить почту. Попробуйте ещё раз.');
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  const fields = (
    <>
      <span className={mobile ? 'mailHeader' : 'mailHeader mailHeader_2'}>
        Введите
      </span>
      <span
        className={
          mobile ? 'mailHeader mailHeader_2' : 'mailHeader mailHeader_3'
        }
      >
        электронную почту
      </span>
      <span className="mailText">
        Электронная почта необходима для онлайн оплаты
      </span>
      <span className={mobile ? 'mailText mailText_2' : 'mailText'}>
        На электронную почту будет направлен чек об оплате
      </span>
      <div className="mailInput">
        <TextField
          autoFocus
          type="email"
          autoComplete="email"
          size="small"
          className="mail"
          placeholder="электронная @ почта"
          value={value}
          disabled={saving}
          slotProps={{
            htmlInput: {
              'aria-label': 'Электронная почта',
              'aria-invalid': !!error,
              'aria-describedby': error ? errorId : undefined,
            },
          }}
          onChange={({ target }) => {
            setValue(target.value);
            if (error && isValidEmail(target.value)) setError('');
          }}
        />
        {error && (
          <span className="mailError" id={errorId} role="alert">
            {error}
          </span>
        )}
      </div>
    </>
  );

  if (mobile) {
    return (
      <SwipeableDrawer
        open
        anchor="bottom"
        disableSwipeToOpen
        onClose={onClose}
        onOpen={() => {}}
        className={`cartMailFormMobile ${className}`}
        slotProps={{ paper: { role: 'dialog', 'aria-label': title } }}
      >
        <form className="container" onSubmit={submit} noValidate>
          <button
            type="button"
            className="line"
            style={{ border: 0, padding: 0 }}
            aria-label="Закрыть"
            onClick={onClose}
          />
          {fields}
          <Button
            type="submit"
            className="mailButton"
            variant="contained"
            disabled={saving}
          >
            <span>{saving ? 'Сохраняем…' : 'Сохранить'}</span>
          </Button>
        </form>
      </SwipeableDrawer>
    );
  }
  return (
    <Dialog
      open
      className={`cartMailFormPC ${className}`}
      onClose={onClose}
      slotProps={{
        paper: { 'aria-label': title, component: 'form', onSubmit: submit },
      }}
    >
      <DialogContent>
        <IconButton
          type="button"
          className="closeButton"
          aria-label="Закрыть"
          onClick={onClose}
        >
          <IconClose />
        </IconButton>
        {fields}
        <button
          type="submit"
          className="mailBTN"
          formNoValidate
          disabled={saving}
        >
          {saving ? 'Сохраняем…' : 'Сохранить'}
        </button>
      </DialogContent>
    </Dialog>
  );
}
