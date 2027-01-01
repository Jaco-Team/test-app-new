import { addressSuggestions } from '@stories/features/contacts/ui/map-search/addresses';
import { useState, type ComponentProps } from 'react';
import { useHomeMobileLayout } from '@/storefront/shared/lib/useHomeMobileLayout';
import {
  CatalogPage,
  CatalogSection,
  Specimen,
} from '@stories/shared/lib/storybook/catalog/Catalog';
import { MapSearch } from '@/storefront/features/contacts/ui/map-search/MapSearch';
import { ContactsPage } from '@stories/pages/contacts/ui/ContactsPage';
import './ContactSearchSamples.scss';

type Example = {
  title: string;
  initial?: ComponentProps<typeof MapSearch>['initial'];
};
const examples: Example[] = [
  { title: 'Пустое поле' },
  { title: 'Подсказки', initial: { value: 'Юбилейная', state: 'suggestions' } },
  {
    title: 'Выбранный дом',
    initial: {
      value: 'Юбилейная улица, 40, Тольятти, Самарская область',
      state: 'filled',
    },
  },
  {
    title: 'Идёт поиск',
    initial: { value: 'Юбилейная, 40', state: 'loading' },
  },
  {
    title: 'Не указан дом',
    initial: { value: 'Юбилейная улица', state: 'incomplete' },
  },
  {
    title: 'Адрес не найден',
    initial: { value: 'Неизвестная, 12', state: 'not-found' },
  },
];

function Sample({ title, initial }: Example) {
  const [address, setAddress] = useState('');
  return (
    <Specimen title={title} code="MapSearch">
      <div className="store-contacts">
        <MapSearch
          suggest={(query) => addressSuggestions('Тольятти', query)}
          initial={initial}
          initialOptions={
            initial?.state === 'suggestions'
              ? addressSuggestions('Тольятти', initial.value)
              : []
          }
          onResult={(result) => setAddress(result?.addr ?? '')}
        />
      </div>
      {address && <span role="status">Найдено · {address}</span>}
    </Specimen>
  );
}

export function ContactSearchSamples() {
  const mobile = useHomeMobileLayout();
  return (
    <CatalogPage
      title="Поиск адреса"
      description={
        mobile
          ? 'На телефоне можно выбрать кафе или определить своё местоположение. Поле поиска появляется с 668 px.'
          : 'Введите «Юбилейная» и выберите дом 40. Нажмите Enter для повторного поиска. Крестик очищает поле и снимает метку с карты.'
      }
    >
      {!mobile && (
        <CatalogSection
          title="Состояния поля"
          description="В примере «Идёт поиск» ожидание зафиксировано. Измените адрес или очистите поле, чтобы продолжить."
        >
          <div className="ds-contact-search">
            {examples.map((example) => (
              <Sample key={example.title} {...example} />
            ))}
          </div>
        </CatalogSection>
      )}
      <CatalogSection
        title="На карте"
        description="Тольятти и Самара · тестовый список адресов"
      >
        <div className="ds-contact-map">
          <ContactsPage city="Тольятти" />
        </div>
      </CatalogSection>
    </CatalogPage>
  );
}
