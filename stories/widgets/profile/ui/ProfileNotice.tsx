import { Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton } from '@mui/material';
import { IconClose } from '@/ui/Icons';
import styles from '@/modules/profile/securityIncidentNotice/SecurityIncidentNotice.module.scss';

const TITLE_ID = 'security-incident-notice-title';
const DESCRIPTION_ID = 'security-incident-notice-description';

// Текст и разметка SecurityIncidentNotice. Подтверждение сохраняется только в демосессии.
export function ProfileNotice({ closeNotice }: { closeNotice: () => void }) {
  return (
    <Dialog
      open
      onClose={closeNotice}
      scroll="paper"
      aria-labelledby={TITLE_ID}
      aria-describedby={DESCRIPTION_ID}
      className={styles.root}
      classes={{ paper: styles.paper }}
    >
      <DialogTitle id={TITLE_ID} className={styles.title}>
        Уважаемый клиент!
      </DialogTitle>

      <IconButton
        type="button"
        className={styles.closeButton}
        onClick={closeNotice}
        aria-label="Закрыть уведомление"
      >
        <IconClose aria-hidden="true" focusable="false" />
      </IconButton>

      <DialogContent dividers className={styles.content}>
        <div id={DESCRIPTION_ID}>
          <p>
            Вы получили сообщение о возможной компрометации нашего сервиса. Мы
            понимаем, что эта ситуация могла вызвать у вас беспокойство, и
            приносим извинения за доставленные неудобства.
          </p>
          <p>
            В настоящее время мы проводим расследование и устанавливаем все
            обстоятельства произошедшего. О результатах проверки мы сообщим
            дополнительно.
          </p>
          <p className={styles.important}>
            <strong>Важно:</strong> компания не хранит реквизиты банковских карт
            клиентов, включая номера карт, CVV/CVC-коды и PIN-коды.
          </p>
          <p className={styles.recommendationTitle}>
            Рекомендуем в целях безопасности:
          </p>
          <ul className={styles.recommendations}>
            <li>изменить пароль от личного кабинета;</li>
            <li>не переходить по ссылкам из подозрительных сообщений;</li>
            <li>
              не сообщать никому SMS-коды, CVV/CVC-коды, PIN-коды и пароли.
            </li>
          </ul>
          <p>
            Если у вас возникли вопросы, пожалуйста, свяжитесь с нами по
            телефону, указанному на сайте, или напишите в официальное сообщество
            Жако ВКонтакте.
          </p>
          <p>
            Спасибо за понимание и доверие. Мы уже сделали всё возможное, чтобы
            как можно быстрее завершить проверку и обеспечить безопасность
            данных наших клиентов.
          </p>
        </div>
      </DialogContent>

      <DialogActions className={styles.actions}>
        <Button
          type="button"
          variant="contained"
          className={styles.closeAction}
          onClick={closeNotice}
          autoFocus
        >
          Закрыть
        </Button>
      </DialogActions>
    </Dialog>
  );
}
