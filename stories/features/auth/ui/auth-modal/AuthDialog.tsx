import { useId, useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
} from '@/storefront/shared/ui/PageMaterial';
import { ModalAlert } from '@/storefront/shared/ui/alert/ModalAlert';
import { useAuthForm, type AuthFormProps } from '../../model/useAuthForm';
import {
  AuthView,
  type DocumentTarget,
} from '@/storefront/features/auth/ui/auth-modal/AuthView';
import './AuthDialog.scss';

interface AuthDialogProps extends AuthFormProps {
  city: string;
  onDocument?: (target: DocumentTarget) => void;
}

export function AuthDialog(props: AuthDialogProps) {
  return (
    <AuthWindow key={[props.scenario, props.preview].join(':')} {...props} />
  );
}

function AuthWindow(props: AuthDialogProps) {
  const { city, onDocument, scenario } = props;
  const [unavailable, setUnavailable] = useState(scenario === 'form-error');
  const model = useAuthForm(props);
  const { busy, captcha, cancelCaptcha, confirmCaptcha, error, clearError } =
    model;
  const base = city === 'Самара' ? 'samara' : 'togliatti';

  function documentLink(target: DocumentTarget, label: string) {
    const story = target === 'legal' ? 'consent' : 'offer';
    return onDocument ? (
      <a
        href={`/${base}/${target}`}
        onClick={(event) => {
          event.preventDefault();
          if (!busy) onDocument(target);
        }}
      >
        {label}
      </a>
    ) : (
      <a
        href={`./iframe.html?id=страницы-документы-все-документы--${story}&viewMode=story&args=city:${city}`}
        target="_blank"
        rel="noreferrer"
      >
        {label}
      </a>
    );
  }

  return (
    <AuthView
      model={model}
      unavailable={unavailable}
      onRetry={() => setUnavailable(false)}
      documentLink={documentLink}
      showCaptchaNote={scenario !== 'captcha-off'}
    >
      {captcha && (
        <DemoCaptcha onCancel={cancelCaptcha} onSuccess={confirmCaptcha} />
      )}
      {error && <ModalAlert message={error} onClose={clearError} />}
    </AuthView>
  );
}

// Локальный эквивалент видимого задания SmartCaptcha. Внешние скрипты не подключаются.
function DemoCaptcha({
  onCancel,
  onSuccess,
}: {
  onCancel: () => void;
  onSuccess: () => void;
}) {
  const title = useId();
  return (
    <Dialog open aria-labelledby={title} onClose={onCancel}>
      <DialogTitle id={title}>Проверка перед отправкой кода</DialogTitle>
      <DialogContent>
        Это демонстрация проверки. Подтвердите, что вы не робот.
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel}>Отмена</Button>
        <Button variant="contained" onClick={onSuccess}>
          Я не робот
        </Button>
      </DialogActions>
    </Dialog>
  );
}
