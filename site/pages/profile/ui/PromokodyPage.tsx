import type { SitePageProps } from '@/site/shared/model/siteTypes';
import { useEffect } from 'react';
import {
  useCartStore,
  useHeaderStoreNew,
  useProfileStore,
} from '@/site/entities/session';
import { PromoList } from '@/storefront/widgets/profile/ui/PromoList';
import ProfilePage from './ProfileShell';

export default function PromokodyPage({
  page,
  this_module = 'promokody',
  city,
}: SitePageProps<'promokody'>) {
  const token = useHeaderStoreNew((state) => state.token);
  const [load, promos, session] = useProfileStore((state) => [
    state.getPromoList,
    state.promoListActive,
    state.sessionRevision,
  ]);
  useEffect(() => {
    if (token) load(this_module, city, token);
  }, [token, city, load, this_module, session]);

  async function activate(code: string, index: number) {
    const alert = useHeaderStoreNew.getState().setActiveModalAlert;
    if (!code) {
      alert(true, 'Промокод недоступен.', false);
      return;
    }
    try {
      const result = await useCartStore
        .getState()
        .getInfoPromo(code, promos[index]?.city_id ?? city);
      if (
        session !== useProfileStore.getState().sessionRevision ||
        result.reason === 'stale'
      )
        return;
      alert(
        true,
        result.st === false ? result.text : 'Промокод активирован',
        result.st !== false
      );
    } catch {
      if (session !== useProfileStore.getState().sessionRevision) return;
      alert(
        true,
        'Не удалось активировать промокод. Попробуйте ещё раз.',
        false
      );
    }
  }
  return (
    <ProfilePage section="promokody" page={page} city={city}>
      {({ mobile }) => (
        <PromoList
          mobile={mobile}
          items={(promos ?? []).map((item) => ({
            code: item.promo_name ?? '',
            title: item.promo_action_text ?? '',
            text: item.promo_text ?? '',
            term: item.diff_days_text ?? '',
          }))}
          onApply={activate}
        />
      )}
    </ProfilePage>
  );
}
