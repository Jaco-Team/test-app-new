import { useState } from 'react';
import { PromoField } from '@/storefront/widgets/cart/ui/basket/PromoField';
import { productPrice } from '@/storefront/entities/product';
import { promoIssue, type Cart } from '../../model/summary';

export type PromoPreview =
  | 'checking'
  | 'offline'
  | 'invalid'
  | 'weekday'
  | 'minimum'
  | 'pickup'
  | 'typing';
const demoCode: Record<PromoPreview, string> = {
  checking: 'МАМБО',
  offline: 'МАМБО',
  invalid: 'ТЕСТ',
  weekday: 'ВЫХОДНОЙ',
  minimum: 'ДОСТАВКА',
  pickup: 'ДОСТАВКА',
  typing: 'МАМ',
};

interface PromoProps {
  mobile: boolean;
  cart: Cart;
  pickup?: boolean;
  preview?: PromoPreview;
  delivery?: number;
  onApply: (code: string) => boolean;
}

export function BasketPromo({
  mobile,
  cart,
  onApply,
  pickup,
  preview,
  delivery = 0,
}: PromoProps) {
  const [code, setCode] = useState(
    preview ? demoCode[preview] : cart.savedPromo
  );
  const [checking, setChecking] = useState(preview === 'checking');
  const [offline, setOffline] = useState(preview === 'offline');
  const [error, setError] = useState(() => {
    if (preview === 'invalid') return 'Промокод недействителен';
    return preview && preview !== 'typing'
      ? promoIssue(code, cart.lines, pickup)
      : '';
  });
  const invalid = offline || error || cart.promoError;
  const apply = () => {
    setChecking(false);
    const value = code.trim().toUpperCase();
    setOffline(false);
    setError(
      promoIssue(value, cart.lines, pickup) ||
        (!onApply(value) ? 'Промокод недействителен' : '')
    );
    setCode(value);
  };
  return (
    <PromoField
      mobile={mobile}
      code={code}
      invalid={Boolean(invalid)}
      offline={offline}
      applied={Boolean(cart.promo)}
      amount={cart.promo ? cart.total + delivery : undefined}
      message={
        checking
          ? 'Проверяем промокод…'
          : offline
            ? 'Не удалось проверить промокод. Проверьте подключение к интернету.'
            : error ||
              cart.promoError ||
              (cart.promo &&
                `Скидка по промокоду ${cart.promo} — ${productPrice(String(cart.discount))}. ${cart.promoDescription ?? ''}`)
      }
      onApply={apply}
      onChange={(value) => {
        setError('');
        setOffline(false);
        setChecking(false);
        setCode(value);
      }}
      onRemove={
        cart.savedPromo
          ? () => {
              setCode('');
              setError('');
              onApply('');
            }
          : undefined
      }
    />
  );
}
