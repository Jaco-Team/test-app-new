import {
  CatalogPage,
  CatalogSection,
  Specimen,
  SpecimenGrid,
} from '@stories/shared/lib/storybook/catalog/Catalog';
import { useHomeMobileLayout } from '@/storefront/shared/lib/useHomeMobileLayout';
import { Field } from '../text-input/Field';
import { CityField } from '../select/CityField';
import { Toggle } from '../switch/Toggle';
import {
  BirthdaySample,
  CodeSample,
  EmailSample,
  PasswordSample,
  StreetSample,
} from './InputSamples';
import {
  CheckboxSample,
  PaymentSample,
  RatingSample,
  TagsSample,
} from './ChoiceSamples';
import { FieldStates } from './FieldStates';
import './FormsCatalog.scss';

export function FormsCatalog() {
  const mobile = useHomeMobileLayout();
  return (
    <CatalogPage
      title="Формы"
      description="Примеры из личного кабинета, входа и оформления заказа. Можно менять значения и проверять состояния полей. Используйте только тестовые данные."
    >
      <CatalogSection title="Поля ввода">
        <SpecimenGrid>
          <Specimen title="Пустое поле" code="MyTextInput">
            <Field field="name" initialValue="" />
          </Specimen>
          <Specimen title="Заполненное поле" code="MyTextInput">
            <Field field="name" initialValue="Анна" />
          </Specimen>
          <Specimen title="Недоступное поле" code="MyTextInput · disabled">
            <Field field="name" initialValue="Анна" disabled />
          </Specimen>
          <Specimen title="Телефон с маской" code="FormattedInputs · mask">
            <Field field="phone" initialValue="" />
          </Specimen>
          <Specimen title="Только для чтения" code="FormattedInputs · readOnly">
            <Field field="phone" initialValue="8 (000) 000-00-00" readOnly />
          </Specimen>
          <Specimen title="Многострочный текст" code="CommentField">
            <Field
              field="comment"
              initialValue="Вход со двора, позвоните у подъезда"
            />
          </Specimen>
        </SpecimenGrid>
      </CatalogSection>

      <CatalogSection title="Пароль, код и проверка почты">
        <SpecimenGrid>
          <Specimen
            title="Показать или скрыть пароль"
            code="MyTextInput · inputAdornment"
          >
            <PasswordSample />
          </Specimen>
          <Specimen title="Проверочный код" code="AuthCode">
            <CodeSample />
          </Specimen>
          <Specimen title="Ошибка в адресе почты" code="TextField · error">
            <EmailSample />
          </Specimen>
        </SpecimenGrid>
      </CatalogSection>

      <CatalogSection title="Адрес доставки">
        <SpecimenGrid>
          <Specimen title="Город доставки" code="MySelect">
            <CityField initialCity="togliatti" />
          </Specimen>
          <Specimen title="Выбор города недоступен" code="MySelect · disabled">
            <CityField initialCity="samara" disabled />
          </Specimen>
          <Specimen
            title="Поиск улицы"
            code="MyAutocomplete"
            description="Введите «Юб», чтобы увидеть подсказку."
          >
            <div className="forms-example">
              <StreetSample />
            </div>
          </Specimen>
        </SpecimenGrid>
      </CatalogSection>

      <CatalogSection title="Переключатели">
        <SpecimenGrid>
          <Specimen
            title="Вход и регистрация"
            code={mobile ? 'SwitchAuthMobile' : 'SwitchAuthPC'}
          >
            <div className="forms-example forms-example--segments">
              <Toggle type="auth" checked={false} />
            </div>
          </Specimen>
          <Specimen
            title="Способ получения"
            code={mobile ? 'SwitchBasketMobile' : 'SwitchBasketPC'}
          >
            <div className="forms-example forms-example--segments">
              <Toggle type="cart" checked={false} />
            </div>
          </Specimen>
          <Specimen
            title="Подписка на рассылку"
            code={mobile ? 'SwitchContactsMobile' : 'SwitchIOS'}
          >
            <div className="forms-example forms-example--toggle">
              <Toggle type="subscription" checked />
            </div>
          </Specimen>
          <Specimen
            title="Домофон в адресе доставки"
            code={mobile ? 'SwitchContactsMobile' : 'MySwitch'}
          >
            <div className="forms-example forms-example--toggle">
              <Toggle type="address" checked={false} />
            </div>
          </Specimen>
          <Specimen title="Независимые флажки" code="MyCheckBox">
            <CheckboxSample />
          </Specimen>
          <Specimen title="Один вариант из списка" code="MyRadioGroup">
            <PaymentSample />
          </Specimen>
        </SpecimenGrid>
      </CatalogSection>

      <CatalogSection title="Дата и отзыв о заказе">
        <SpecimenGrid>
          <Specimen title="Календарь в профиле" code="MobileDatePicker">
            <div className="forms-example">
              <BirthdaySample />
            </div>
          </Specimen>
          <Specimen title="Оценка заказа" code="Rating">
            <div className="forms-example forms-example--rating">
              <RatingSample />
            </div>
          </Specimen>
          <Specimen title="Несколько вариантов ответа" code="Chip · clickable">
            <TagsSample />
          </Specimen>
        </SpecimenGrid>
      </CatalogSection>
      <FieldStates />
    </CatalogPage>
  );
}
