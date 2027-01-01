import type { Preview } from '@storybook/nextjs-vite';
import '@/storefront/shared/ui/button/SiteButton.scss';
import { ThemeProvider, CssBaseline, createTheme } from '@mui/material';
import { withThemeFromJSXProvider } from '@storybook/addon-themes';

import '@fontsource/roboto/100.css';
import '@fontsource/roboto/300.css';
import '@fontsource/roboto/400.css';
import '@fontsource/roboto/500.css';
import '@fontsource/roboto/700.css';
import '@fontsource/roboto/900.css';
import 'swiper/css';
import '../widgets/footer/ui/HomeFooter.scss';
import '../features/city/ui/CityDialog.scss';
import '../widgets/home/ui/vk-modal/VkModal.scss';
import '@/storefront/entities/contacts/ui/SelectAddress.scss';
import '@/storefront/shared/ui/alert/ModalAlert.scss';
import '../pages/about/ui/AboutPagePC.scss';
import '../entities/contacts/ui/CityDropdown.scss';
import '../entities/contacts/ui/CitySheet.scss';
import '../features/contacts/ui/contacts-menu/MenuContacts.scss';
import '@/storefront/widgets/contacts/ui/map/MapRender.scss';

const viewports = {
  mobileMin: {
    name: 'Mobile min (320)',
    styles: {
      width: '320px',
      height: '667px',
    },
    type: 'mobile',
  },
  mobileMax: {
    name: 'Mobile max (667)',
    styles: {
      width: '667px',
      height: '900px',
    },
    type: 'mobile',
  },
  tabletMin: {
    name: 'Tablet min (668)',
    styles: {
      width: '668px',
      height: '900px',
    },
    type: 'tablet',
  },
  tabletMax: {
    name: 'Tablet max (990)',
    styles: {
      width: '990px',
      height: '900px',
    },
    type: 'tablet',
  },
  desktopMin: {
    name: 'Desktop min (991+)',
    styles: {
      width: '991px',
      height: '900px',
    },
    type: 'desktop',
  },
};

const theme = createTheme({
  palette: {
    primary: {
      main: '#CC0033',
    },
  },
  components: {
    MuiButtonBase: {
      defaultProps: {
        disableRipple: true,
      },
    },
  },
});

const preview: Preview = {
  parameters: {
    controls: {
      expanded: true,
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/,
      },
    },
    docs: {
      story: {
        inline: false,
        height: '75vh',
        iframeHeight: '75vh',
      },
    },
    viewport: {
      options: viewports,
    },
    options: {
      storySort: {
        order: [
          'Витрина',
          ['Сайт', ['Главная', '*'], 'Личный кабинет', 'Вход и оформление'],
          'Дизайн-система',
          [
            'Обзор',
            'Типографика',
            'Цвета',
            'Иконки',
            'Кнопки',
            'Формы',
            'Элементы',
            'Окна и панели',
            'Навигация',
            'Сборка карточки',
            'Каталог',
            'Рекомендации',
            'Акции',
            'Корзина',
            'Оформление',
            'Оплата',
            'Авторизация',
            'Личный кабинет',
            'Отзыв о заказе',
            'Контакты',
            'Контент',
            'Служебные экраны',
          ],
          'Страницы',
          ['Главная', '*'],
          'Виджеты',
          'Фичи',
          'Сущности',
          'Общие элементы',
        ],
      },
    },
  },

  initialGlobals: {
    viewport: {
      value: 'desktopMin',
      isRotated: false,
    },
  },

  decorators: [
    (Story) => (
      <div>
        <Story />
      </div>
    ),
    withThemeFromJSXProvider({
      GlobalStyles: CssBaseline,
      Provider: ThemeProvider,
      themes: {
        theme,
      },
    }),
  ],

  tags: ['autodocs'],
};

export default preview;
