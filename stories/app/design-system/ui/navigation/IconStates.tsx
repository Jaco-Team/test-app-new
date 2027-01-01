import { useState } from 'react';
import { useHomeMobileLayout } from '@/storefront/shared/lib/useHomeMobileLayout';
import {
  CatalogSection,
  Specimen,
  SpecimenGrid,
} from '@stories/shared/lib/storybook/catalog/Catalog';
import { ProfileTrigger } from '@stories/widgets/header/ui/HomeHeader';
import { FilterButton } from '@stories/widgets/home/ui/catalog-menu/CatalogMenu';
import '@/storefront/widgets/contacts/ui/map/MapRender.scss';

function FilterIcon({ initial }: { initial: boolean }) {
  const [selected, setSelected] = useState(initial);
  return (
    <div className="menuCatMobile">
      <div className="menuCat">
        <FilterButton
          selected={selected}
          open={false}
          onClick={() => setSelected(!selected)}
        />
      </div>
    </div>
  );
}

function MapPin({ initial }: { initial: boolean }) {
  const [chosen, select] = useState(initial);
  return (
    <div className="store-contacts">
      <div className="contactsMapWrap">
        <div className="cafe-map">
          <button
            className="cafe-pin"
            type="button"
            aria-label="Выбрать кафе"
            aria-pressed={chosen}
            onClick={() => select(!chosen)}
          >
            <img alt="" src="/Favikon.png" />
          </button>
        </div>
      </div>
    </div>
  );
}

const profiles = [
  { title: 'Гость', name: '', signedIn: false },
  { title: 'Без имени', name: '', signedIn: true },
  { title: 'Есть обновления', name: 'Анна', signedIn: true, hasUpdates: true },
];

export function IconStates() {
  const mobile = useHomeMobileLayout();
  const [active, select] = useState(2);
  return (
    <CatalogSection
      title="Иконки в действии"
      description="Переходите клавишей Tab и меняйте состояние нажатием. На телефоне показана кнопка фильтра, на планшете и компьютере — кнопки профиля."
    >
      <div className="ds-icon-examples">
        <SpecimenGrid>
          {mobile ? (
            <>
              <Specimen title="Без фильтра">
                <FilterIcon initial={false} />
              </Specimen>
              <Specimen title="Фильтр выбран">
                <FilterIcon initial />
              </Specimen>
            </>
          ) : (
            profiles.map(({ title, ...props }, index) => (
              <Specimen key={title} title={title}>
                <div className="home-header">
                  <div className="headerNew">
                    <div>
                      <div>
                        <ProfileTrigger
                          {...props}
                          active={active === index}
                          onClick={() => select(index)}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </Specimen>
            ))
          )}
          <Specimen title="Кафе на карте">
            <MapPin initial={false} />
          </Specimen>
          <Specimen title="Выбранное кафе">
            <MapPin initial />
          </Specimen>
        </SpecimenGrid>
      </div>
    </CatalogSection>
  );
}
