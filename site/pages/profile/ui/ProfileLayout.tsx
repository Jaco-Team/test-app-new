import { useEffect, type ReactNode } from 'react';
import { useRouter } from 'next/router';
import { roboto } from '@/storefront/shared/ui/Font';
import { SiteStyles } from '@/site/shared/ui/SiteStyles';
import Footer from '@/site/widgets/footer/ui/Footer';
import { SiteButton } from '@/storefront/shared/ui/button/SiteButton';
import { useHeaderStoreNew } from '@/site/entities/session';
import Meta from '@/site/shared/ui/Meta';
import { readSbpReturn } from '@/storefront/shared/lib/sbpReturn';
import {
  useCityPage,
  type CityData,
} from '@/site/features/city/model/useCityPage';

interface Props {
  data: CityData;
  section: 'account' | 'address' | 'profile' | 'promokody' | 'zakazy';
  children: ReactNode;
}

export function ProfileLayout({ data, section, children }: Props) {
  const { city, links } = data;
  const router = useRouter();
  useCityPage(data, section);
  const [token, check, retry, showAuth] = useHeaderStoreNew((state) => [
    state.token,
    state.sessionCheck,
    state.checkToken,
    state.setActiveModalAuth,
  ]);
  const returning =
    section === 'zakazy' &&
    router.isReady &&
    readSbpReturn(router.query, router.asPath).requested;

  useEffect(() => {
    if (!router.isReady || !city || token || check !== 'ready' || returning)
      return;
    void router.replace('/' + city);
  }, [router, city, token, check, returning]);

  if (!token) {
    const unavailable = check === 'unavailable';
    const login = check === 'expired' || (check === 'ready' && returning);
    return (
      <Meta
        title={data.page?.title}
        description={data.page?.description}
        robots="noindex, nofollow"
      >
        <main
          className={roboto.variable}
          style={{ padding: 'max(132px, 15vh) 16px', textAlign: 'center' }}
        >
          <h1>Личный кабинет</h1>
          <p role="status">
            {unavailable
              ? 'Не удалось проверить вход. Проверьте соединение и попробуйте ещё раз.'
              : check === 'expired'
                ? 'Срок действия сеанса истёк. Войдите снова.'
                : login
                  ? 'Войдите, чтобы проверить статус заказа.'
                  : 'Проверяем вход…'}
          </p>
          {unavailable && (
            <SiteButton onClick={() => void retry()}>Повторить</SiteButton>
          )}
          {login && (
            <SiteButton onClick={() => showAuth(true)}>Войти</SiteButton>
          )}
        </main>
      </Meta>
    );
  }

  const tablet = section !== 'address' && section !== 'account';
  const active =
    section === 'profile' || section === 'promokody' ? undefined : section;
  const footer = <Footer cityName={city} active_page={active} links={links} />;
  if (!tablet)
    return (
      <SiteStyles group="profile">
        <div className={roboto.variable}>
          {children}
          {footer}
        </div>
      </SiteStyles>
    );

  const base = section + 'TabletPage';
  return (
    <SiteStyles group="profile">
      <div className={roboto.variable + ' ' + base}>
        <div className={base + 'Content'}>{children}</div>
        <div className={base + 'Footer'}>{footer}</div>
      </div>
    </SiteStyles>
  );
}
