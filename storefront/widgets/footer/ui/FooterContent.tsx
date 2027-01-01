import type { ElementType, MouseEvent } from 'react';
import {
  Typography,
  useScrollTrigger,
} from '@/storefront/shared/ui/PageMaterial';
import {
  ArrowUp,
  BasketFooterMobile,
  NewVKIcon,
  OdnIcon,
  RutubeIcon,
  TGIcon,
} from '@/storefront/shared/ui/icons/footer';
import styles from './FooterContent.module.scss';

interface FooterContentProps {
  base: string;
  mobile: boolean;
  links?: {
    link_vk?: string;
    link_tg?: string;
    link_ok?: string;
    link_rt?: string;
    link_allergens?: string;
  };
  Link?: ElementType;
  page?: string;
  withCookie?: boolean;
  filtered?: boolean;
  filterOffset?: string | number;
  cartHref?: string;
  city: string;
  cartLabel?: string;
  onCartOpen?: () => void;
  onNavigate?: (
    target: 'home' | 'menu' | 'about' | 'contacts' | 'docs'
  ) => void;
  onDocument?: (slug: string) => void;
  onCategory?: (id: string) => void;
}

const menu = [
  ['4', 'Роллы', 'rolly'],
  ['14', 'Пицца', 'pizza'],
  ['15', 'Паста', 'pasta'],
  ['20', 'Салаты', 'salaty'],
  ['21', 'Десерты', 'desserts'],
];

const documents = [
  ['publichnaya-oferta', 'Публичная оферта'],
  ['politika-konfidencialnosti', 'Политика конфиденциальности'],
  ['legal', 'Согласие на обработку персональных данных'],
  ['politika-legal', 'Политика в отношении обработки метрических данных'],
  [
    'sroki_godnosti_i_usloviia_hraneniia_gotovyh_bliud',
    'Сроки годности и условия хранения готовых блюд',
  ],
  ['instpayorders', 'Правила оплаты'],
  ['sitemap', 'Карта сайта'],
];

const external = { target: '_blank', rel: 'noopener noreferrer' };
const mobileArrowPages = [
  'sitemap',
  'document',
  'jobs',
  'contacts',
  'profile',
  'account',
  'address',
  'dostavka',
  'zakazy',
];

export function FooterContent({
  city,
  mobile,
  base,
  links = {},
  Link = 'a',
  page = '',
  withCookie = false,
  filtered,
  filterOffset,
  onNavigate,
  onCategory,
  cartLabel,
  cartHref,
  onCartOpen,
  onDocument,
}: FooterContentProps) {
  const showArrow = useScrollTrigger({
    threshold: 50,
    disableHysteresis: true,
  });
  const Cart = cartHref ? Link : 'button';
  const arrowOffset = mobile
    ? mobileArrowPages.includes(page)
      ? '-10.25641025641vw'
      : undefined
    : page === 'sitemap' || page === 'contacts' || filtered
      ? '-4.3321299638989vw'
      : undefined;

  function internal(slug: string, action?: () => void) {
    return {
      href: `${base}/${slug}`,
      onClick: action
        ? (event: MouseEvent<HTMLAnchorElement>) => {
            if (
              event.ctrlKey ||
              event.metaKey ||
              event.altKey ||
              event.shiftKey
            )
              return;
            event.preventDefault();
            action();
          }
        : undefined,
    };
  }
  const documentLink = (slug: string) => ({
    ...(base.startsWith('https://') ? external : {}),
    ...internal(slug, onDocument && (() => onDocument(slug))),
  });
  const company = (
    <nav className="column" aria-label="Жако">
      <Typography component="span">Жако</Typography>
      <Link {...internal('about', onNavigate && (() => onNavigate('about')))}>
        О Компании
      </Link>
      <Link {...documentLink('company-details')}>Реквизиты</Link>
      <Link
        {...internal('contacts', onNavigate && (() => onNavigate('contacts')))}
      >
        Контакты
      </Link>
      <Link {...documentLink('dostavka')}>Доставка</Link>
      <a {...external} href="https://franchise.jacofood.ru">
        Франшиза
      </a>
      <a {...external} href="https://invest.jacofood.ru">
        Инвестиции
      </a>
    </nav>
  );
  const docs = (
    <nav className="column" aria-label="Документы">
      <Typography component="span">Документы</Typography>
      {links.link_allergens && (
        <a {...external} href={links.link_allergens}>
          Калорийность, состав, БЖУ
        </a>
      )}
      {documents.map(([slug, label]) => (
        <Link {...documentLink(slug)} key={slug}>
          {label}
        </Link>
      ))}
    </nav>
  );
  const jobs = (
    <div className="column">
      <Typography component="span">Работа в Жако</Typography>
      <Link {...documentLink('jobs')}>Вакансии</Link>
    </div>
  );
  const social = (
    <nav className="icon" aria-label="Мы в социальных сетях">
      {links.link_vk && (
        <a {...external} href={links.link_vk} aria-label="Мы ВКонтакте">
          <NewVKIcon aria-hidden="true" />
        </a>
      )}
      {links.link_tg && (
        <a {...external} href={links.link_tg} aria-label="Мы в Telegram">
          <TGIcon aria-hidden="true" />
        </a>
      )}
      {links.link_ok && (
        <a {...external} href={links.link_ok} aria-label="Мы в Одноклассниках">
          <OdnIcon aria-hidden="true" />
        </a>
      )}
      {links.link_rt && (
        <a {...external} href={links.link_rt} aria-label="Мы в RuTube">
          <RutubeIcon aria-hidden="true" />
        </a>
      )}
    </nav>
  );
  const copyright = (
    <div className="copy">
      <Typography component="span" className="copy" suppressHydrationWarning>
        {new Date().getFullYear()} © Жако
      </Typography>
    </div>
  );
  const arrow = showArrow && !(mobile && page === 'cart') && (
    <button
      type="button"
      className={mobile ? 'ArrowMobile' : 'ArrowPC'}
      aria-label="Наверх"
      style={{
        marginTop: arrowOffset,
        transform:
          !mobile && page === 'contacts' ? 'translate(0, -50%)' : undefined,
      }}
      onClick={() =>
        onNavigate
          ? onNavigate('home')
          : window.scrollTo({ top: 0, left: 0, behavior: 'smooth' })
      }
    >
      <ArrowUp aria-hidden="true" />
    </button>
  );

  return (
    <div className={`home-footer ${styles.root}`} data-cookie={withCookie}>
      {mobile ? (
        <div
          className="containerArrowBasket"
          style={{ marginTop: filterOffset }}
        >
          {cartLabel && (
            <Cart
              {...(cartHref ? { href: cartHref } : { type: 'button' })}
              className="BasketFooterMobile"
              onClick={onCartOpen}
              aria-label={`Открыть корзину, сумма ${cartLabel}`}
            >
              <span>
                <BasketFooterMobile />
              </span>
              <span>{cartLabel}</span>
            </Cart>
          )}
          {arrow}
        </div>
      ) : (
        arrow
      )}
      <footer
        className={
          mobile
            ? 'footerMobile'
            : page === 'contacts'
              ? 'footerPC footerPC--contacts'
              : 'footerPC'
        }
        aria-label={`Жако, ${city}`}
      >
        {mobile ? (
          <div className="ContainerMobileFooter">
            {social}
            <div className="row">
              {company}
              {docs}
            </div>
            <div className="row">{jobs}</div>
            {copyright}
          </div>
        ) : (
          <>
            <div className="ContainerPCFooter">
              {company}
              <nav className="column" aria-label="Меню">
                <Typography component="span">Меню</Typography>
                {menu.map(([id, label, slug]) => (
                  <Link
                    key={id}
                    {...internal(
                      `menu/${slug}`,
                      onCategory
                        ? () => onCategory(id)
                        : onNavigate && (() => onNavigate('menu'))
                    )}
                  >
                    {label}
                  </Link>
                ))}
              </nav>
              {docs}
              {jobs}
              <div className="container">{social}</div>
            </div>
            <div className="ContainerCopyFooter">{copyright}</div>
          </>
        )}
      </footer>
    </div>
  );
}
