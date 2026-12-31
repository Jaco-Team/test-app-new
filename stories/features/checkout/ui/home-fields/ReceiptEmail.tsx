import { useId, useState, type FormEvent } from 'react';
import { Button, Dialog, DialogContent, IconButton, SwipeableDrawer, TextField } from '@mui/material';
import { IconClose } from '@/ui/Icons';
import { isValidEmail, normalizeEmail } from '@/utils/email';
import './ReceiptEmail.scss';

interface ReceiptEmailProps {
  mobile: boolean;
  email?: string;
  onClose: () => void;
  onSave: (email: string) => void;
}

const title = 'Введите электронную почту';

// Форма modules/cart/mailForm.js. Сохранением почты управляет локальный профиль.
export function ReceiptEmail({ mobile, email, onClose, onSave }: ReceiptEmailProps) {
  const errorId = useId();
  const [value, setValue] = useState(() => normalizeEmail(email));
  const [error, setError] = useState(() =>
    value && !isValidEmail(value) ? 'Сохранённое значение не похоже на email' : ''
  );

  function submit(event: FormEvent) {
    event.preventDefault();
    const next = normalizeEmail(value);
    if (!next) return setError(title);
    if (!isValidEmail(next)) return setError('Введите корректный email, например name@example.ru');
    onSave(next);
  }

  const fields = (
    <>
      <span className={mobile ? 'mailHeader' : 'mailHeader mailHeader_2'}>Введите</span>
      <span className={mobile ? 'mailHeader mailHeader_2' : 'mailHeader mailHeader_3'}>электронную почту</span>
      <span className="mailText">Электронная почта необходима для онлайн оплаты</span>
      <span className={mobile ? 'mailText mailText_2' : 'mailText'}>На электронную почту будет направлен чек об оплате</span>
      <div className="mailInput">
        <TextField autoFocus type="email" autoComplete="email" size="small" className="mail"
          placeholder="электронная @ почта" value={value}
          slotProps={{ htmlInput: {
            'aria-label': 'Электронная почта', 'aria-invalid': !!error,
            'aria-describedby': error ? errorId : undefined,
          } }}
          onChange={({ target }) => {
            setValue(target.value);
            if (error && isValidEmail(target.value)) setError('');
          }} />
        {error && <span className="mailError" id={errorId} role="alert">{error}</span>}
      </div>
    </>
  );

  if (mobile) {
    return (
      <SwipeableDrawer open anchor="bottom" disableSwipeToOpen onClose={onClose} onOpen={() => {}}
        className="home-receipt-email cartMailFormMobile" slotProps={{ paper: { role: 'dialog', 'aria-label': title } }}>
        <form className="container" onSubmit={submit} noValidate>
          <button type="button" className="line" aria-label="Закрыть" onClick={onClose} />
          {fields}
          <Button type="submit" className="mailButton" variant="contained"><span>Сохранить</span></Button>
        </form>
      </SwipeableDrawer>
    );
  }
  return (
    <Dialog open className="home-receipt-email cartMailFormPC" onClose={onClose}
      slotProps={{ paper: { 'aria-label': title, component: 'form', onSubmit: submit } }}>
      <DialogContent>
        <IconButton type="button" className="closeButton" aria-label="Закрыть" onClick={onClose}><IconClose /></IconButton>
        {fields}
        <button type="submit" className="mailBTN" formNoValidate>Сохранить</button>
      </DialogContent>
    </Dialog>
  );
}
