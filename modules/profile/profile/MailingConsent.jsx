import { useId, useRef, useState } from 'react';
import Switch from '@mui/material/Switch';
import { useProfileStore } from '@/components/store';
import { getConsentDocumentLinks } from '@/utils/consentDocuments';
import styles from './MailingConsent.module.scss';

export default function MailingConsent({ city, token }) {
  const state = useProfileStore(store => store.mailingPreference);
  const save = useProfileStore(store => store.saveMailingPreference);
  const refresh = useProfileStore(store => store.getUserInfo);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const busy = useRef(false);
  const switchId = useId();
  const account = token && state?.token === token ? state : null;
  const choice = account?.value;
  const link = getConsentDocumentLinks(city).mailing;

  async function change(event) {
    if (busy.current || !choice) return;
    busy.current = true;
    setSaving(true);
    setError('');
    try {
      const result = await save(city, token, event.target.checked, choice);
      if (!result?.st) setError(result?.text || 'Не удалось сохранить настройку. Попробуйте ещё раз.');
    } catch {
      setError('Не удалось сохранить настройку. Попробуйте ещё раз.');
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return (
    <section className={styles.preference} aria-label="Рекламные рассылки">
      <div className={styles.copy}>
        <label htmlFor={switchId}>Хочу получать рассылки с акциями и скидками</label>
        {link && <a href={link} target="_blank" rel="noreferrer">Согласие на получение рекламных рассылок</a>}
      </div>
      <Switch
        id={switchId}
        className={styles.toggle}
        checked={choice?.enabled === true}
        onChange={change}
        disabled={saving || !choice || (!choice.enabled && (!link || !choice.document_version))}
        slotProps={{ input: { role: 'switch' } }}
      />
      {saving && <span role="status">Сохраняем выбор…</span>}
      {!choice && !account?.error && <span role="status">Загружаем настройку…</span>}
      {(error || account?.error) && <span role="alert">{error || account.error}</span>}
      {!choice && account?.error && <button type="button" onClick={() => refresh('profile', city, token)}>Повторить загрузку</button>}
    </section>
  );
}
