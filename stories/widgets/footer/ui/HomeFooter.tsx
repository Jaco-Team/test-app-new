import { useMediaQuery } from '@/storefront/shared/ui/PageMaterial';
import { BREAKPOINTS } from '@/storefront/shared/lib/layout/breakpoints';
import { allergensUrl } from '@stories/shared/lib/storybook/siteLinks';
import { FooterContent } from '@/storefront/widgets/footer/ui/FooterContent';

interface HomeFooterProps {
  city: string;
  cartLabel?: string;
  onCartOpen?: () => void;
  onNavigate: (target: 'home' | 'menu' | 'about' | 'contacts' | 'docs') => void;
  onDocument?: (slug: string) => void;
  onCategory?: (id: string) => void;
}

export function HomeFooter(props: HomeFooterProps) {
  const mobile = useMediaQuery(`(max-width:${BREAKPOINTS.compactMax}px)`, {
    noSsr: true,
  });
  const samara = props.city === 'Самара';
  return (
    <FooterContent
      {...props}
      mobile={mobile}
      base={
        samara ? 'https://jacofood.ru/samara' : 'https://jacofood.ru/togliatti'
      }
      links={{
        link_vk: samara
          ? 'https://vk.com/jacofood_smr'
          : 'https://vk.ru/club62653794',
        link_tg: 'https://t.me/jaco_ru',
        link_ok: 'https://ok.ru/group/54671948841166',
        link_rt: 'https://rutube.ru/channel/67465750/',
        link_allergens: allergensUrl,
      }}
    />
  );
}
