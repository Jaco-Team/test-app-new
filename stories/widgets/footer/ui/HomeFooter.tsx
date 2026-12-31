import useScrollTrigger from '@mui/material/useScrollTrigger';
import useMediaQuery from '@mui/material/useMediaQuery';
import Typography from '@mui/material/Typography';
import { ArrowUp, BasketFooterMobile, NewVKIcon, OdnIcon, RutubeIcon, TGIcon } from '@/ui/Icons.js';
import { BREAKPOINTS } from '@stories/shared/lib/layout/breakpoints';
import { allergensUrl } from '@stories/shared/lib/storybook/siteLinks';
import './HomeFooter.scss';

interface HomeFooterProps {
  city: string;
  cartLabel?: string;
  onCartOpen?: () => void;
  onNavigate: (target: 'home' | 'menu' | 'about' | 'contacts' | 'docs') => void;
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
  ['sroki_godnosti_i_usloviia_hraneniia_gotovyh_bliud', 'Сроки годности и условия хранения готовых блюд'],
  ['instpayorders', 'Правила оплаты'],
  ['sitemap', 'Карта сайта'],
];

const external = { target: '_blank', rel: 'noopener noreferrer' };

// Разметка modules/footer/footerPC.js и footerMobile.js. В Storybook город и переходы
// приходят через props, без подписок на корзину, профиль и хранилище приложения.
export function HomeFooter({ city, onNavigate, onCategory, cartLabel, onCartOpen, onDocument }: HomeFooterProps) {
  const showArrow = useScrollTrigger({ threshold: 50, disableHysteresis: true });
  const base = city === 'Самара' ? 'https://jacofood.ru/samara' : 'https://jacofood.ru/togliatti';
  const vk = city === 'Самара' ? 'https://vk.com/jacofood_smr' : 'https://vk.ru/club62653794';

  const mobile = useMediaQuery(`(max-width:${BREAKPOINTS.compactMax}px)`, { noSsr: true });
  const documentLink = (slug: string) => ({
    ...external,
    href: `${base}/${slug}`,
    onClick: (event: React.MouseEvent<HTMLAnchorElement>) => {
      if (onDocument) { event.preventDefault(); onDocument(slug); }
    },
  });
  const company = (
    <nav className="column" aria-label="Жако">
      <Typography component="span">Жако</Typography>
      <a href={`${base}/about`} onClick={(event) => { event.preventDefault(); onNavigate('about'); }}>О Компании</a>
      <a {...documentLink('company-details')}>Реквизиты</a>
      <a href={`${base}/contacts`} onClick={(event) => { event.preventDefault(); onNavigate('contacts'); }}>Контакты</a>
      <a {...documentLink('dostavka')}>Доставка</a>
      <a {...external} href="https://franchise.jacofood.ru">Франшиза</a>
      <a {...external} href="https://invest.jacofood.ru">Инвестиции</a>
    </nav>
  );
  const docs = (
    <nav className="column" aria-label="Документы">
      <Typography component="span">Документы</Typography>
      <a {...external} href={allergensUrl}>
        Калорийность, состав, БЖУ
      </a>
      {documents.map(([slug, label]) => (
        <a {...documentLink(slug)} key={slug}>{label}</a>
      ))}
    </nav>
  );
  const jobs = (
    <div className="column">
      <Typography component="span">Работа в Жако</Typography>
      <a {...documentLink('jobs')}>Вакансии</a>
    </div>
  );
  const social = (
    <nav className="icon" aria-label="Мы в социальных сетях">
      <a {...external} href={vk} aria-label="Мы ВКонтакте"><NewVKIcon aria-hidden="true" /></a>
      <a {...external} href="https://t.me/jaco_ru" aria-label="Мы в Telegram"><TGIcon aria-hidden="true" /></a>
      <a {...external} href="https://ok.ru/group/54671948841166" aria-label="Мы в Одноклассниках">
        <OdnIcon aria-hidden="true" />
      </a>
      <a {...external} href="https://rutube.ru/channel/67465750/" aria-label="Мы в RuTube"><RutubeIcon aria-hidden="true" /></a>
    </nav>
  );
  const copyright = (
    <div className="copy">
      <Typography component="span">{new Date().getFullYear()} © Жако</Typography>
    </div>
  );
  const arrow = showArrow && (
    <button type="button" className={mobile ? 'ArrowMobile' : 'ArrowPC'} aria-label="Наверх" onClick={() => onNavigate('home')}>
      <ArrowUp aria-hidden="true" />
    </button>
  );

  return (
    <div className="home-footer">
      {mobile ? (
        <div className="containerArrowBasket">
          {cartLabel && (
            <button type="button" className="BasketFooterMobile" onClick={onCartOpen}
              aria-label={`Открыть корзину, сумма ${cartLabel}`}>
              <span><BasketFooterMobile /></span>
              <span>{cartLabel}</span>
            </button>
          )}
          {arrow}
        </div>
      ) : arrow}
      <footer className={mobile ? 'footerMobile' : 'footerPC'} aria-label={`Жако, ${city}`}>
        {mobile ? (
          <div className="ContainerMobileFooter">
            {social}
            <div className="row">{company}{docs}</div>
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
                  <a key={id} href={`${base}/menu/${slug}`} onClick={(event) => {
                    event.preventDefault();
                    if (onCategory) onCategory(id);
                    else onNavigate('menu');
                  }}>{label}</a>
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
