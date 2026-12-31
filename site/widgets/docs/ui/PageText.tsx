import type { MouseEvent } from 'react';
import type { FooterLinks } from '@/site/entities/session/model/contracts';
import type { SitePage } from '@/site/shared/model/siteTypes';
import Link from 'next/link';
import { useFooterStore } from '@/site/entities/session';
import { reachGoal } from '@/site/shared/analytics/metrika';
import { DocumentContent } from '@stories/widgets/docs/ui/DocumentContent';
import {
  reminder,
  storage,
  type DocumentKey,
} from '@stories/widgets/docs/model/navigation';

const menuGoals: Partial<Record<DocumentKey, string>> = {
  about: 'О компании',
  jobs: 'Вакансии',
  'publichnaya-oferta': 'Публичная оферта',
  'politika-konfidencialnosti': 'Политика',
  instpayorders: 'Правила оплаты',
  allergens: 'Пищевая ценность',
  [storage]: 'Сроки годности и условия хранения готовых блюд',
};

interface TextPageProps {
  cityName: string;
  slug: string;
  page?: SitePage;
  presentation?: { classNameMobile?: string; classNamePC?: string };
  links?: string | FooterLinks;
}

export default function PageText({
  cityName,
  slug,
  page,
  presentation,
  links,
}: TextPageProps) {
  // При недоступности info на сервере Footer повторяет запрос в браузере.
  const storedUrl = useFooterStore((state) =>
    state.linksCity === cityName ? state.links?.link_allergens : undefined
  );
  const allergensUrl =
    (typeof links === 'string' ? links : links?.link_allergens) || storedUrl;

  function recordNavigation(path: DocumentKey) {
    if (path === reminder) {
      reachGoal('health_reminder');
    } else if (slug === 'document' && menuGoals[path]) {
      reachGoal('Клик в шапке ' + menuGoals[path]);
    }
  }

  function recordContentClick(event: MouseEvent<HTMLDivElement>) {
    const link =
      event.target instanceof Element ? event.target.closest('a') : null;
    if (
      cityName === 'samara' &&
      link?.href === 'https://b24-7m199r.bitrix24site.ru/crm_form_1trxt/'
    ) {
      reachGoal('go_to_job', {}, cityName);
    }
  }

  return (
    <DocumentContent
      city={cityName}
      slug={slug}
      page={page}
      presentation={presentation}
      allergensUrl={allergensUrl}
      Link={Link}
      onFollow={recordNavigation}
      onContentClick={recordContentClick}
    />
  );
}
