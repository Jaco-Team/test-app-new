import Link from 'next/link';
import { useFooterStore } from '@/components/store';
import { reachGoal } from '@/utils/metrika';
import { DocumentContent } from '@stories/widgets/docs/ui/DocumentContent';
import { reminder, storage } from '@stories/widgets/docs/model/navigation';

const menuGoals = {
  about: 'О компании',
  jobs: 'Вакансии',
  'publichnaya-oferta': 'Публичная оферта',
  'politika-konfidencialnosti': 'Политика',
  instpayorders: 'Правила оплаты',
  allergens: 'Пищевая ценность',
  [storage]: 'Сроки годности и условия хранения готовых блюд',
};

export default function PageText({ cityName, slug, page, presentation, links }) {
  // При недоступности info на сервере Footer повторяет запрос в браузере.
  const storedUrl = useFooterStore((state) =>
    state.linksCity === cityName ? state.links?.link_allergens : undefined
  );
  const allergensUrl = (typeof links === 'string' ? links : links?.link_allergens) || storedUrl;

  function recordNavigation(path) {
    if (path === reminder) {
      reachGoal('health_reminder');
    } else if (slug === 'document' && menuGoals[path]) {
      reachGoal('Клик в шапке ' + menuGoals[path]);
    }
  }

  function recordContentClick(event) {
    const link = event.target.closest('a');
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
