import { useEffect, useId, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { Dialog, IconButton, InputAdornment, Stack, SwipeableDrawer, Typography, useMediaQuery } from '@mui/material';
import { ModalAlert } from '@stories/shared/ui/alert/ModalAlert';
import { BREAKPOINTS } from '@stories/shared/lib/layout/breakpoints';
import { Check, CheckAuthMobile, EyeHide_modalOrder, EyeShow_modalOrder, IconClose } from '@/ui/Icons';
import { SwitchAuthPC, SwitchAuthMobile } from '@/ui/MySwitch';
import MyTextInput, { FormattedInputs } from '@stories/shared/ui/text-input/MyTextInput';
import type { AuthIntent } from '../../model/authDemo';
import { useAuthForm, type AuthFormProps } from '../../model/useAuthForm';
import { AuthCodeStep, AuthDelivery } from './AuthDelivery';
import { AuthBoundary, DemoCaptcha } from './AuthFallback';
import './AuthDialog.scss';

type DocumentTarget = 'legal' | 'politika-konfidencialnosti';

interface AuthDialogProps extends AuthFormProps {
  city: string;
  onDocument?: (target: DocumentTarget) => void;
}

type ValueEvent = { target: { value: string } };

function PasswordInput({ label, value, onChange, visible, onToggle, readOnly, className = '' }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  visible: boolean;
  onToggle: () => void;
  readOnly: boolean;
  className?: string;
}) {
  return (
    <MyTextInput
      type={visible ? 'text' : 'password'} placeholder="••••••••" value={value}
      label={label} autoComplete="new-password" disableAutofill readOnly={readOnly} spellCheck={false} autoCorrect="off" autoCapitalize="off"
      func={(event: ValueEvent) => onChange(event.target.value.replaceAll(' ', ''))}
      className={`inputLogin${value ? '' : ' lable_position'} ${className}`}
      inputAdornment={
        <InputAdornment position="end">
          <button type="button" className="eye_icon" aria-label={visible ? 'Скрыть пароль' : 'Показать пароль'}
            disabled={readOnly} onClick={onToggle}>
            <span>{visible ? <EyeShow_modalOrder /> : <EyeHide_modalOrder />}</span>
          </button>
        </InputAdornment>
      }
    />
  );
}

// Разметка modules/header/modalAuth/{page,start,create,resetCode,resetNewPWD,resetDone}.js.
// Запросы, капча и проверка номера воспроизводятся в памяти текущей истории.
export function AuthDialog(props: AuthDialogProps) {
  return <AuthWindow key={[props.scenario, props.preview].join(':')} {...props} />;
}

function AuthWindow(props: AuthDialogProps) {
  const { city, onDocument, scenario } = props;
  const mobile = useMediaQuery(`(max-width:${BREAKPOINTS.compactMax}px)`, { noSsr: true });
  const [unavailable, setUnavailable] = useState(scenario === 'form-error');
  const {
    stage, intent, phone, password, repeat, channel, delivery, consent, offer, error, captcha,
    busy, start, register, ready, validCredentials, canSend, canSave, passwordVisibility,
    setPassword, setRepeat, changePhone, setConsent, setOffer, setChannel, changeIntent,
    verify, submit, closeDialog, backToChannel, clearError, cancelCaptcha, confirmCaptcha,
  } = useAuthForm(props);
  const titleId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const variant = mobile ? 'Mobile' : 'PC';
  const base = city === 'Самара' ? 'samara' : 'togliatti';
  const chooseChannel = stage === 'phone' && channel === null;

  useEffect(() => {
    if (error || captcha || unavailable || stage === 'code') return;
    if (stage === 'phone' && !chooseChannel) return;
    const selector = stage === 'done' ? '.loginLogin' : chooseChannel ? '[role="radio"]' : '.inputLogin input';
    containerRef.current?.querySelector<HTMLElement>(selector)?.focus();
  }, [intent, stage, chooseChannel, error, captcha, unavailable, mobile]);

  const title = {
    phone: start || register ? 'Мой Жако' : intent === 'loginSMS' ? 'Вход без пароля' : 'Восстановление пароля',
    code: 'Проверочный код',
    password: register ? 'Придумайте пароль' : 'Новый пароль',
    done: register ? 'Аккаунт создан' : 'Пароль обновлён',
  }[stage];
  const Switch: ComponentType<{ checked: boolean; onClick: () => void }> = mobile ? SwitchAuthMobile : SwitchAuthPC;

  function documentLink(target: DocumentTarget, label: string) {
    const story = target === 'legal' ? 'consent' : 'privacy';
    return onDocument ? (
      <a href={`/${base}/${target}`} onClick={(event) => {
        event.preventDefault();
        if (!busy) onDocument(target);
      }}>{label}</a>
    ) : (
      <a href={`./iframe.html?id=страницы-документы-все-документы--${story}&viewMode=story&args=city:${city}`}
        target="_blank" rel="noreferrer">{label}</a>
    );
  }

  function action(label: string, valid: boolean) {
    const enabled = valid && !busy;
    const pendingLabel = stage === 'password' ? 'Сохраняем…' : start ? 'Входим…' : 'Отправляем…';
    return (
      <button type="submit" className="loginLogin" aria-disabled={!enabled} disabled={busy}
        style={{ backgroundColor: enabled ? '#dd1a32' : 'rgba(0, 0, 0, 0.1)' }}>
        <Typography component="span" aria-live="polite">{busy ? pendingLabel : label}</Typography>
      </button>
    );
  }
  function link(label: string, next: AuthIntent) {
    return <button type="button" onClick={() => changeIntent(next)}><Typography component="span">{label}</Typography></button>;
  }

  let form: ReactNode;
  if (stage === 'done') {
    form = (
      <div className={`modalLoginFinish${variant} resetStep resetDone`}>
        <div className="loginSVG"><CheckAuthMobile /></div>
        <div className="loginSubHeader">
          <Typography component="span">Вы вошли в аккаунт.</Typography>
          <Typography component="span">
            {register ? 'Теперь можно сохранять адреса и повторять прежние заказы.' : 'Новый пароль работает на сайте и в приложении.'}
          </Typography>
        </div>
        <div className="resetActions">
          <button type="button" className="loginLogin" onClick={closeDialog}><Typography component="span">Продолжить</Typography></button>
        </div>
      </div>
    );
  } else if (stage === 'code' && delivery) {
    form = (
      <div className={`modalLoginStart${variant} resetStep`}>
        <AuthCodeStep phone={phone} delivery={delivery} checking={busy} error={Boolean(error)}
          onVerify={verify} onBack={backToChannel} />
      </div>
    );
  } else {
    form = (
      <form className={`modalLoginStart${variant}${start ? '' : ' resetStep'}${register && stage === 'phone' ? ' regStep' : ''}`}
        autoComplete="off" aria-busy={busy} onSubmit={(event) => { event.preventDefault(); submit(); }}>
        {stage === 'password' ? (
          <>
            <div className="resetVerified">
              <Check className="check_icon" aria-hidden="true" />
              <span>Номер {phone} подтверждён</span>
            </div>
            <PasswordInput value={password} label="Новый пароль" onChange={setPassword}
              className="legendWide12 margin_bottom_30" {...passwordVisibility} />
            <PasswordInput value={repeat} label="Повторите пароль" onChange={setRepeat}
              className="legendWide16" {...passwordVisibility} />
            <ul className="resetRules" aria-live="polite">
              {[
                ['Не менее 6 символов', password.length >= 6],
                ['Буквы и цифры — так надёжнее', /\p{L}/u.test(password) && /\d/.test(password)],
                ['Пароли совпадают', Boolean(password) && password === repeat],
              ].map(([label, ok]) => (
                <li key={String(label)} className={ok ? 'ok' : ''}>
                  <Check className="ruleIcon" aria-hidden="true" />
                  <span>{label}<span className="visuallyHidden">{ok ? ' — выполнено' : ' — не выполнено'}</span></span>
                </li>
              ))}
            </ul>
            <div className="resetActions">{action('Сохранить пароль', canSave)}</div>
          </>
        ) : (
          <>
            {!start && !register && <div className="resetText">
              {intent === 'loginSMS' ? 'Подтвердите номер, чтобы войти без пароля' : 'Подтвердим номер, затем придумаете новый пароль'}
            </div>}
            <FormattedInputs type="tel" placeholder="8 (000) 000-00-00" value={phone} mask label="Телефон" autoComplete="off"
              readOnly={busy} func={(event: ValueEvent) => changePhone(event.target.value)}
              className={`inputLogin margin_bottom_30${phone ? '' : ' lable_position'}`}
              inputAdornment={<InputAdornment position="end">{ready && <Check className="check_icon" />}</InputAdornment>} />
            {start ? (
              <>
                <PasswordInput value={password} label="Пароль" onChange={setPassword} {...passwordVisibility} />
                <div className="loginBox">{link('Не помню пароль', 'recovery')}{link('Войти без пароля', 'loginSMS')}</div>
                {action('Войти', validCredentials)}
              </>
            ) : (
              <>
                <AuthDelivery disabled={busy} channel={channel} onChange={setChannel} />
                {register && <div className="authConsents">
                  <label className="authConsent">
                    <input type="checkbox" disabled={busy} checked={consent} onChange={(event) => setConsent(event.target.checked)} />
                    <span>Я даю {documentLink('legal', 'согласие')} на обработку персональных данных в соответствии с Политикой, а также согласие на рекламную рассылку, от которой можно отказаться в любой момент</span>
                  </label>
                  <label className="authConsent">
                    <input type="checkbox" disabled={busy} checked={offer} onChange={(event) => setOffer(event.target.checked)} />
                    <span>Я принимаю условия {documentLink('politika-konfidencialnosti', 'оферты')}</span>
                  </label>
                </div>}
                <div className="resetActions">
                  {action('Получить код', canSend)}
                  {!register && <div className="loginBox">
                    {link(intent === 'loginSMS' ? 'Войти с паролем' : 'Вспомнил пароль', 'start')}
                    {intent === 'recovery' ? link('Войти без пароля', 'loginSMS') : link('Не помню пароль', 'recovery')}
                  </div>}
                  {scenario !== 'captcha-off' && <div className="captchaNote">Защищено Yandex SmartCaptcha</div>}
                </div>
              </>
            )}
          </>
        )}
      </form>
    );
  }

  const content = (
    <div ref={containerRef} className={`ContainerModalAuth${variant}`}>
      {mobile ? <button className="Line" aria-label="Закрыть вход" type="button" onClick={closeDialog} /> :
        <IconButton className="closeButton" aria-label="Закрыть вход" onClick={closeDialog}><IconClose /></IconButton>}
      <div className="authLogin" id={titleId} aria-live="polite">{title}</div>
      {stage === 'phone' && (start || register) && (
        <Stack className="stack" component="label">
          <span className="visuallyHidden">Регистрация</span>
          <Switch checked={register} onClick={() => changeIntent(register ? 'start' : 'register')} />
        </Stack>
      )}
      <AuthBoundary key={`${stage}-${intent}`} mobile={mobile} unavailable={unavailable}
        onClose={closeDialog} onRetry={() => setUnavailable(false)}>
        {form}
      </AuthBoundary>
      {captcha && <DemoCaptcha onCancel={cancelCaptcha} onSuccess={confirmCaptcha} />}
      {error && <ModalAlert message={error} onClose={clearError} />}
    </div>
  );

  return mobile ? (
    <SwipeableDrawer open anchor="bottom" disableSwipeToOpen onClose={closeDialog} onOpen={() => {}}
      className="home-auth modalAuthMobile" slotProps={{ paper: { role: 'dialog', 'aria-modal': true, 'aria-labelledby': titleId } }}>
      <div key={stage} style={{ overflow: 'auto' }}>{content}</div>
    </SwipeableDrawer>
  ) : (
    <Dialog open className="home-auth modalAuthPC" aria-labelledby={titleId} onClose={closeDialog}>
      <div style={{ overflow: 'hidden' }}>{content}</div>
    </Dialog>
  );
}
