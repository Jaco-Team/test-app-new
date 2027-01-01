import { useId, useState, type ChangeEvent } from 'react';
import {
  Chip,
  FormControl,
  FormHelperText,
  FormLabel,
  Rating,
  Stack,
} from '@mui/material';
import MyCheckBox from '@/storefront/shared/ui/MyCheckBox';
import MyRadioGroup from '@/storefront/shared/ui/MyRadioGroup';
import { cartPaymentOptions } from '@/storefront/shared/lib/cartPaymentOptions';

export function CheckboxSample() {
  const [consent, setConsent] = useState(false);
  const [subscribed, setSubscribed] = useState(true);
  return (
    <Stack>
      <MyCheckBox
        label="Принимаю условия"
        value={consent}
        func={(event: ChangeEvent<HTMLInputElement>) =>
          setConsent(event.target.checked)
        }
      />
      <MyCheckBox
        label="Получать новости"
        value={subscribed}
        func={(event: ChangeEvent<HTMLInputElement>) =>
          setSubscribed(event.target.checked)
        }
      />
      <MyCheckBox label="Недоступно" value={false} disabled />
    </Stack>
  );
}

export function PaymentSample() {
  const [value, setValue] = useState('cash');
  const { paymentOptions } = cartPaymentOptions({
    typeOrder: 'dev',
    userId: 0,
  });
  return (
    <MyRadioGroup
      name={useId()}
      label="Способ оплаты"
      value={value}
      options={paymentOptions.map(({ id, name }) => ({
        value: id,
        label: name,
      }))}
      onChange={(event: ChangeEvent<HTMLInputElement>) =>
        setValue(event.target.value)
      }
    />
  );
}

// Оценка и теги повторяют элементы storefront/features/order-review/ui/OrderReviewForm.tsx.
const ratingLabels = ['Ужасно', 'Плохо', 'Можно лучше', 'Хорошо', 'Отлично'];

export function RatingSample() {
  const [rating, setRating] = useState<number | null>(4);
  return (
    <FormControl>
      <FormLabel>Как вам заказ?</FormLabel>
      <Rating
        name={useId()}
        aria-label="Как вам заказ?"
        value={rating}
        size="large"
        emptyLabelText="Без оценки"
        getLabelText={(value) => `${value} из 5, ${ratingLabels[value - 1]}`}
        onChange={(_, value) => setRating(value)}
        sx={{ color: 'primary.main', fontSize: 'min(3rem, 19cqi)' }}
      />
      <FormHelperText aria-live="polite">
        {rating ? ratingLabels[rating - 1] : 'Поставьте оценку'}
      </FormHelperText>
    </FormControl>
  );
}

export function TagsSample() {
  const [selected, setSelected] = useState(['Вкус', 'Упаковка']);
  return (
    <FormControl component="fieldset">
      <FormLabel component="legend">Что особенно понравилось?</FormLabel>
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1, mt: 1 }}>
        {['Вкус', 'Температура', 'Упаковка', 'Комплектация'].map((tag) => {
          const active = selected.includes(tag);
          return (
            <Chip
              key={tag}
              clickable
              label={tag}
              aria-pressed={active}
              variant={active ? 'filled' : 'outlined'}
              color={active ? 'primary' : 'default'}
              onClick={() =>
                setSelected(
                  active
                    ? selected.filter((value) => value !== tag)
                    : [...selected, tag]
                )
              }
            />
          );
        })}
      </Stack>
    </FormControl>
  );
}
