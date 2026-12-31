import { useState } from 'react';
import { useCartStore, useProfileStore } from '@/site/entities/session';

// Сохранённый код восстанавливает корзина. До ответа сервера показываем ввод клиента.
export function usePromoInput() {
  const source = useCartStore(
    (state) => state.promoInfo?.promo_name ?? state.checkPromo?.code ?? ''
  );
  const session = useProfileStore((state) => state.sessionRevision);
  const [draft, setDraft] = useState<{
    source: string;
    code: string;
    session: number;
  } | null>(null);
  if (draft && (draft.source !== source || draft.session !== session))
    setDraft(null);

  const promo = draft?.code ?? source;
  const setPromo = (code: string) => setDraft({ source, code, session });
  return { promo, setPromo };
}
