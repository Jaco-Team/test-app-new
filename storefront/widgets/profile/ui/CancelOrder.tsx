import { useEffect, useId, useRef, useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogContent,
  Grid,
  IconButton,
  SwipeableDrawer,
  Typography,
} from '@/storefront/shared/ui/PageMaterial';
import { ModalAlert } from '@/storefront/shared/ui/alert/ModalAlert';
import { IconClose } from '@/storefront/shared/ui/icons/navigation';
import { CommentField } from '@/storefront/shared/ui/text-input/CommentField';

const reasons = [
  'Хочу отредактировать заказ',
  'Изменились планы',
  'Долгое время ожидания',
  'Недостаточно средств',
  'Просто отмените',
  'Другое',
] as const;

interface CancelOrderProps {
  mobile: boolean;
  confirm: (reason: string) => void | Promise<void>;
  back: () => void;
}

export function CancelOrder({ mobile, confirm, back }: CancelOrderProps) {
  const [reason, select] = useState('');
  const [other, setOther] = useState('');
  const [error, setError] = useState('');
  const sending = useRef(false);
  const inputId = useId();
  const field = useRef<HTMLDivElement>(null);
  const custom = reason === 'Другое';
  const title = 'Отменить заказ?';
  const placeholder = 'Опишите причину отмены';

  useEffect(() => {
    if (custom) field.current?.scrollIntoView({ block: 'nearest' });
  }, [custom]);

  function changeComment(value: string) {
    if (value.length > 50 || value.split(/\r\n|\r|\n/).length > 2) return;
    setOther(value);
  }

  async function cancel() {
    const value = custom ? other : reason;
    if (!value.trim()) {
      setError('Укажите причину отмены заказа');
      return;
    }
    if (sending.current) return;
    sending.current = true;
    try {
      await confirm(value);
    } catch {
      setError('Не удалось отменить заказ. Попробуйте ещё раз.');
    } finally {
      sending.current = false;
    }
  }

  const answers = reasons.map((label) => {
    const selected = label === reason;
    const props = { 'aria-pressed': selected, onClick: () => select(label) };
    return mobile ? (
      <button
        key={label}
        type="button"
        className="zakazyAnswer cancel-order__option"
        {...props}
      >
        {label}
      </button>
    ) : (
      <div key={label} className={selected ? 'active' : ''}>
        <button type="button" className="cancel-order__option" {...props}>
          <span>{label}</span>
        </button>
      </div>
    );
  });

  // Место для поля сохраняется при любом выборе. На маленьких экранах до него
  // прокручивается только список причин, кнопки остаются вне прокрутки.
  const comment = (
    <div
      ref={field}
      className={mobile ? 'zakazyText' : 'header_custom_text'}
      style={{ visibility: custom ? 'visible' : 'hidden' }}
      aria-hidden={!custom}
    >
      {custom && (
        <>
          <label htmlFor={inputId} className="cancel-order__label">
            {placeholder}
          </label>
          <CommentField
            id={inputId}
            value={other}
            onChange={changeComment}
            className="message"
            placeholder={placeholder}
          />
        </>
      )}
    </div>
  );
  const alert = error && (
    <ModalAlert message={error} onClose={() => setError('')} />
  );

  if (mobile)
    return (
      <SwipeableDrawer
        open
        anchor="bottom"
        disableSwipeToOpen
        onOpen={() => {}}
        onClose={back}
        className="profile-dialog cancel-order ZakazyModalOrderDelete"
        slotProps={{
          paper: { role: 'dialog', 'aria-modal': true, 'aria-label': title },
        }}
      >
        <DialogContent>
          <div className="ContainerZakazyModalOrderDelete">
            <div className="cancel-order__scroll">
              <div className="Line" />
              <div className="loginHeader">{title}</div>
              <div className="loginText">
                <span>Вы можете отменить в любой момент.</span>
                <span>Почему решили отменить?</span>
              </div>
              {answers}
              <div className="cancel-order__slot">
                {reason && !custom && (
                  <div className="dopText">
                    <span>Спасибо, что рассказали!</span>
                    <span>Удачи с планами, пусть всё получится :)</span>
                  </div>
                )}
                {comment}
              </div>
            </div>
            <Button className="buttonBack" variant="contained" onClick={back}>
              <span>Вернуться к заказу</span>
            </Button>
            <Button
              className="buttonDelete"
              variant="outlined"
              onClick={cancel}
            >
              <span>Отменить заказ</span>
            </Button>
          </div>
        </DialogContent>
        {alert}
      </SwipeableDrawer>
    );

  return (
    <Dialog
      open
      className="profile-dialog cancel-order modalOrderDelPC"
      onClose={back}
      slotProps={{ paper: { 'aria-label': title } }}
    >
      <DialogContent>
        <div className="container">
          <IconButton
            className="closeButton"
            onClick={back}
            aria-label="Закрыть"
          >
            <IconClose />
          </IconButton>
          <Box className="cancel-order__body">
            <div className="cancel-order__scroll">
              <Grid size={12} className="header_status">
                <Typography variant="h5" component="h2">
                  {title}
                </Typography>
              </Grid>
              <Grid size={12} className="header_text">
                <Typography variant="h5" component="span">
                  Вы можете отменить в любой момент.
                </Typography>
                <Typography variant="h5" component="span">
                  Почему решили отменить сейчас?
                </Typography>
              </Grid>
              <Grid size={12} className="header_table">
                {answers}
              </Grid>
              {comment}
            </div>
            <Grid size={12} className="header_btn">
              <button type="button" onClick={cancel}>
                Отменить
              </button>
              <button type="button" onClick={back}>
                Вернуться
              </button>
            </Grid>
          </Box>
        </div>
      </DialogContent>
      {alert}
    </Dialog>
  );
}
