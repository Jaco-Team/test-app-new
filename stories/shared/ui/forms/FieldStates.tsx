import { useId, useState, type ChangeEvent } from 'react';
import {
  Button,
  FormHelperText,
  Stack,
  ThemeProvider,
  useTheme,
} from '@mui/material';
import { FormattedInputs } from '@/storefront/shared/ui/text-input/MyTextInput';
import MyRadioGroup from '@/storefront/shared/ui/MyRadioGroup';
import {
  CatalogSection,
  Specimen,
  SpecimenGrid,
} from '../../lib/storybook/catalog/Catalog';
import { CommentField } from '@/storefront/shared/ui/text-input/CommentField';
import { Toggle } from '../switch/Toggle';
import { PasswordSample } from './InputSamples';

const number = '8 (000) 000-00-00';

function Phone({
  initial = '',
  invalid = false,
  focus,
  readOnly,
  disabled,
}: {
  initial?: string;
  invalid?: boolean;
  focus?: boolean;
  readOnly?: boolean;
  disabled?: boolean;
}) {
  const theme = useTheme();
  const [value, setValue] = useState(initial);
  const [checked, setChecked] = useState(invalid);
  const complete = value.replace(/\D/g, '').length === 11;
  const error = checked && !complete;
  // FormattedInputs принимает маску и обработчики, остальные параметры поля задаёт MUI.
  return (
    <ThemeProvider
      theme={{
        ...theme,
        components: {
          ...theme.components,
          MuiTextField: {
            defaultProps: {
              error,
              focused: focus || undefined,
              helperText: error
                ? 'Введите номер полностью. После восьмёрки должно быть ещё десять цифр.'
                : checked && complete
                  ? 'Номер указан верно'
                  : undefined,
              slotProps: { inputLabel: { shrink: focus || undefined } },
            },
          },
        },
      }}
    >
      <FormattedInputs
        type="tel"
        label="Телефон"
        mask
        placeholder={number}
        value={value}
        disabled={disabled}
        readOnly={readOnly}
        autoComplete="off"
        func={(event: ChangeEvent<HTMLInputElement>) =>
          setValue(event.target.value)
        }
        onBlur={() => setChecked(true)}
      />
    </ThemeProvider>
  );
}

function Comment({
  cancel = false,
  initial = '',
  limit = false,
}: {
  cancel?: boolean;
  initial?: string;
  limit?: boolean;
}) {
  const max = cancel ? 50 : 80;
  const [value, setValue] = useState(
    limit
      ? 'Позвоните, пожалуйста, когда будете на месте. Вход в подъезд со стороны парковки.'
          .padEnd(max, ' ')
          .slice(0, max)
      : initial
  );
  const [error, setError] = useState('');
  function change(next: string) {
    if (next.length > max || next.split(/\r\n?|\n/).length > 2) {
      setError('Допустимо две строки и до ' + max + ' символов');
      return;
    }
    setValue(next);
    setError('');
  }
  return (
    <Stack sx={{ width: '100%', gap: 1 }}>
      <CommentField
        label={cancel ? 'Опишите причину отмены' : 'Сообщение курьеру'}
        value={value}
        error={!!error}
        helperText={error || value.length + ' из ' + max}
        onChange={change}
      />
      <Stack direction="row" sx={{ flexWrap: 'wrap' }}>
        {cancel && (
          <Button
            onClick={() =>
              setError(value.trim() ? '' : 'Укажите причину отмены заказа')
            }
          >
            Проверить
          </Button>
        )}
        <Button onClick={() => change('')}>Очистить</Button>
      </Stack>
    </Stack>
  );
}

function RequiredChoice() {
  const [value, choose] = useState('');
  const [checked, check] = useState(true);
  return (
    <Stack sx={{ width: '100%' }}>
      <MyRadioGroup
        name={useId()}
        label="Как получить заказ?"
        value={value}
        options={[
          { value: 'delivery', label: 'Доставка' },
          { value: 'pickup', label: 'Самовывоз' },
          { value: 'cafe', label: 'В кафе', disabled: true },
        ]}
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          choose(event.target.value);
          check(true);
        }}
      />
      <FormHelperText error={!value && checked} role="status">
        {value
          ? 'Способ выбран'
          : checked
            ? 'Выберите способ получения'
            : 'Обязательное поле'}
      </FormHelperText>
      <Button
        onClick={() => {
          choose('');
          check(false);
        }}
      >
        Сбросить выбор
      </Button>
      {!value && !checked && (
        <Button onClick={() => check(true)}>Проверить</Button>
      )}
    </Stack>
  );
}

export function FieldStates() {
  return (
    <>
      <CatalogSection
        title="Состояния телефона"
        description="Для проверки заполните недостающие цифры и выйдите из поля. В образце фокуса подпись и маска остаются видны."
      >
        <SpecimenGrid>
          <Specimen title="Пустое">
            <Phone />
          </Specimen>
          <Specimen title="Фокус и маска">
            <Phone focus />
          </Specimen>
          <Specimen title="Неполный номер">
            <Phone initial="8 (000) 12" />
          </Specimen>
          <Specimen title="Проверка и исправление">
            <Phone initial="8 (000) 12" invalid />
          </Specimen>
          <Specimen title="Верный номер">
            <Phone initial={number} invalid />
          </Specimen>
          <Specimen title="Только чтение">
            <Phone initial={number} readOnly />
          </Specimen>
          <Specimen title="Ввод заблокирован">
            <Phone initial={number} disabled />
          </Specimen>
          <Specimen title="Пароль виден">
            <PasswordSample revealed />
          </Specimen>
        </SpecimenGrid>
      </CatalogSection>
      <CatalogSection
        title="Обязательный выбор и фокус"
        description="Используйте Tab для перехода, пробел и стрелки для выбора."
      >
        <SpecimenGrid>
          <Specimen title="Один ответ, ошибка и исправление">
            <RequiredChoice />
          </Specimen>
          {[false, true].map((checked) => (
            <Specimen
              key={String(checked)}
              title={checked ? 'Включено' : 'Выключено'}
            >
              <div className="forms-example forms-example--toggle">
                <Toggle type="address" checked={checked} />
              </div>
            </Specimen>
          ))}
        </SpecimenGrid>
      </CatalogSection>
      <CatalogSection
        title="Комментарии"
        description="В обоих полях можно ввести до двух строк. Попробуйте добавить третью строку или превысить лимит."
      >
        <SpecimenGrid>
          <Specimen title="Курьеру, до 80 символов">
            <Comment />
          </Specimen>
          <Specimen title="Несколько строк">
            <Comment initial={'Вход со двора\nДомофон не работает'} />
          </Specimen>
          <Specimen title="Достигнут лимит">
            <Comment limit />
          </Specimen>
          <Specimen title="Своя причина отмены, до 50 символов">
            <Comment cancel />
          </Specimen>
        </SpecimenGrid>
      </CatalogSection>
    </>
  );
}
