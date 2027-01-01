import { useState } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import {
  CatalogPage,
  CatalogSection,
  Specimen,
  SpecimenGrid,
} from '@stories/shared/lib/storybook/catalog/Catalog';
import { FooterCookie } from '@/storefront/shared/ui/footer-cookie/FooterCookie';
import { CityField } from '@stories/shared/ui/select/CityField';
import { CitySample } from './CitySample';
import {
  HomeHeader,
  type HeaderSection,
  type HomeTarget,
} from '@stories/widgets/header/ui/HomeHeader';
import { HomeFooter } from '@stories/widgets/footer/ui/HomeFooter';
import { CitySelection } from '@stories/pages/city-selection/ui/CitySelection';
import { Storefront } from '../../../storefront/ui/Storefront';
import { SampleTabs } from '../catalog/SampleTabs';
import { IconStates } from './IconStates';
import './Navigation.scss';

const sections = {
  menu: 'Меню',
  promotions: 'Акции',
  contacts: 'Адреса',
  docs: 'Жако',
  profile: 'Аккаунт',
  cart: 'Корзина',
};
const users = {
  guest: 'Гость',
  name: 'С именем',
  empty: 'Без имени',
  update: 'С уведомлением',
};
const baskets = {
  empty: 'Пусто',
  full: 'С товарами',
  long: 'Длинная сумма',
  open: 'Открыта пустая корзина',
};

function Navigation({ start = 'promotions' }: { start?: HeaderSection }) {
  const [section, select] = useState(start);
  const [user, setUser] = useState<keyof typeof users>('update');
  const [basket, setBasket] = useState<keyof typeof baskets>('full');
  const [city, setCity] = useState('Тольятти');
  const [cookie, setCookie] = useState(false);
  const [result, report] = useState('');
  const total = basket === 'long' ? 123456789 : basket === 'full' ? 3828 : 0;
  function navigate(target: HomeTarget) {
    const key =
      target === 'home' ? 'menu' : target === 'about' ? 'docs' : target;
    select(key);
    report(sections[key]);
  }
  function openCart() {
    select('cart');
    if (!total) setBasket('open');
    report('Корзина');
  }
  const header = {
    city,
    onNavigate: navigate,
    onCategory: (id: string) => {
      select('menu');
      report('Категория № ' + id);
    },
    onCartOpen: openCart,
    onDocument: (slug: string) => {
      select('docs');
      report(slug);
    },
  };
  return (
    <div className="store-home">
      <HomeHeader
        {...header}
        onCityChange={setCity}
        activeSection={section}
        basketOpen={basket === 'open'}
        authenticated={user !== 'guest'}
        profileName={user === 'empty' ? '' : 'Анна'}
        hasUpdates={user === 'update'}
        onSignIn={() => setUser('name')}
        cartCount={total ? 8 : 0}
        cartTotal={total}
      />
      <CatalogPage
        title="Навигация"
        description="Поменяйте раздел и откройте меню. Прокрутите к подвалу, чтобы проверить закрепление шапки и кнопку возврата наверх."
      >
        <CatalogSection
          title="Текущий раздел"
          actions={<span role="status">{result}</span>}
        >
          <SampleTabs<HeaderSection>
            label="Раздел сайта"
            options={sections}
            selected={section}
            onSelect={(navigateSection) => {
              select(navigateSection);
              report('');
            }}
          />
        </CatalogSection>
        <CatalogSection title="Профиль и корзина">
          <SampleTabs<keyof typeof users>
            label="Вид профиля"
            options={users}
            selected={user}
            onSelect={setUser}
          />
          <SampleTabs<keyof typeof baskets>
            label="Количество товаров"
            options={baskets}
            selected={basket}
            onSelect={setBasket}
          />
          <button
            type="button"
            className="ds-navigation-link"
            onClick={() => setCookie(!cookie)}
          >
            {cookie ? 'Убрать уведомление' : 'Показать уведомление о cookie'}
          </button>
        </CatalogSection>
        <CatalogSection
          title="Город"
          description="В шапке откройте выбор города. В раскрытом списке попробуйте стрелки и Esc."
        >
          <SpecimenGrid>
            <Specimen title="Список в контактах" code="ContactCity">
              <CitySample city={city} onSelect={setCity} />
            </Specimen>
            <Specimen title="Поле адреса" code="CityField">
              <CityField
                key={city}
                initialCity={city === 'Самара' ? 'samara' : 'togliatti'}
              />
            </Specimen>
          </SpecimenGrid>
        </CatalogSection>
        <IconStates />
      </CatalogPage>
      <HomeFooter
        {...header}
        cartLabel={total ? total.toLocaleString('ru-RU') + ' ₽' : undefined}
      />
      {cookie && (
        <FooterCookie
          cityName={city === 'Самара' ? 'samara' : 'togliatti'}
          onPolicy={() => navigate('docs')}
        />
      )}
    </div>
  );
}

const meta = {
  title: 'Дизайн-система / Навигация',
  component: Navigation,
  parameters: { layout: 'fullscreen' },
  tags: ['!autodocs'],
} satisfies Meta<typeof Navigation>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = { name: 'Шапка, меню и подвал' };
const checkHeader: Story['play'] = async ({
  canvas,
  canvasElement,
  userEvent,
}) => {
  const body = within(canvasElement.ownerDocument.body);
  const compact = canvas.queryByRole('button', { name: 'Открыть меню' });
  const dropdown = canvas.queryByRole('combobox', { name: 'Раздел сайта' });
  for (const key of [
    'contacts',
    'docs',
    'promotions',
    'profile',
    'cart',
    'menu',
  ] as const) {
    if (dropdown) await userEvent.selectOptions(dropdown, key);
    else
      await userEvent.click(
        within(canvas.getByRole('group', { name: 'Раздел сайта' })).getByRole(
          'button',
          { name: sections[key] }
        )
      );
    if (compact) {
      await userEvent.click(compact);
      const menu = await body.findByRole('list', { name: 'Основное меню' });
      await expect(
        menu.querySelector('[aria-current="page"]')
      ).toHaveTextContent(sections[key]);
      await userEvent.keyboard('{Escape}');
      await waitFor(() =>
        expect(body.queryByRole('list', { name: 'Основное меню' })).toBeNull()
      );
    } else if (key !== 'cart' && key !== 'menu') {
      await expect(
        canvasElement.querySelector('.home-header [aria-current="page"]')
      ).toHaveClass(key === 'promotions' ? 'activeCat' : 'active');
    }
  }
};
export const Mobile: Story = {
  name: 'Телефон',
  globals: responsiveStoryGlobals.Mobile,
  play: checkHeader,
};
export const Tablet: Story = {
  name: 'Планшет',
  globals: responsiveStoryGlobals.Tablet,
  play: checkHeader,
};
export const Desktop: Story = {
  name: 'Компьютер',
  globals: responsiveStoryGlobals.Desktop,
  play: checkHeader,
};
export const Entry: Story = {
  name: 'Выбор города при входе',
  render: () => <Storefront path="/" showCookie />,
};
function StartPage({ blank }: { blank?: boolean }) {
  const [path, go] = useState('');
  return path ? (
    <Storefront path={path} />
  ) : (
    <CitySelection
      page={
        blank
          ? { page_h: '', content: '' }
          : { page_h: 'Выберите город', content: '<p>Самара и Тольятти</p>' }
      }
      showCookie={false}
      onPolicy={() => go('/togliatti/politika-legal')}
      onSelect={(name) => go(name === 'Самара' ? '/samara' : '/togliatti')}
    />
  );
}
export const CityText: Story = {
  name: 'Карточки городов с описанием',
  render: () => <StartPage />,
};
export const CityFallback: Story = {
  name: 'Пустые заголовок и текст',
  render: () => <StartPage blank />,
};
export const FirstVisit: Story = {
  name: 'Первый визит, город и приглашение',
  render: () => (
    <Storefront showCookie showCityConfirmation showVk authenticated={false} />
  ),
  play: async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(body.queryByText(/Подпишитесь на/)).toBeNull();
    await userEvent.click(
      await body.findByRole('button', { name: 'Да, верно' })
    );
    await waitFor(
      () => expect(body.getByText(/Подпишитесь на/)).toBeVisible(),
      { timeout: 5000 }
    );
  },
};
function SwitchCity({ fail = false }: { fail?: boolean }) {
  return (
    <Storefront
      authenticated={false}
      showCityConfirmation
      initialCounts={{ '172': 1, '135': 1, '83': 1 }}
      citySwitch={fail ? 'error' : 'unavailable'}
    />
  );
}
export const Unavailable: Story = {
  name: 'Смена города с удалением блюд',
  render: () => <SwitchCity />,
};
export const Failure: Story = {
  name: 'Сбой при смене города',
  render: () => <SwitchCity fail />,
};
export const PreserveCart: Story = {
  name: 'Проверка корзины при сбое',
  render: () => <SwitchCity fail />,
  globals: responsiveStoryGlobals.Desktop,
  play: async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      await body.findByRole('button', { name: 'Нет, выберу город' })
    );
    await userEvent.click(
      await body.findByRole('menuitemradio', { name: 'Самара' })
    );
    await waitFor(
      () =>
        expect(body.getByText(/Не удалось переключить город/)).toBeVisible(),
      { timeout: 5000 }
    );
    await userEvent.click(
      body.getByRole('button', { name: 'Закрыть уведомление' })
    );
    await expect(
      await body.findByRole('button', { name: /сейчас Тольятти/ })
    ).toBeVisible();
    await expect(
      body.getByRole('button', { name: /Корзина, количество 3,/ })
    ).toBeVisible();
  },
};
export const Transfer: Story = {
  name: 'Проверка переноса корзины',
  render: () => <SwitchCity />,
  globals: responsiveStoryGlobals.Tablet,
  play: async ({ canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      await body.findByRole('button', { name: 'Нет, выберу город' })
    );
    await userEvent.click(
      await body.findByRole('menuitemradio', { name: 'Самара' })
    );
    await expect(
      await body.findByRole('progressbar', { name: 'Смена города' })
    ).toBeVisible();
    await expect(
      await body.findByText(/Эти товары удалены из корзины/)
    ).toHaveTextContent('Пепперони');
    await userEvent.click(
      body.getByRole('button', { name: 'Закрыть уведомление' })
    );
    await expect(
      await body.findByRole('button', { name: /сейчас Самара/ })
    ).toBeVisible();
    await expect(
      body.getByRole('button', { name: /Корзина, количество 1,/ })
    ).toBeVisible();
  },
};
