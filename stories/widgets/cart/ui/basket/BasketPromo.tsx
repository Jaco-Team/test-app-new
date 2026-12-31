import { useState, type KeyboardEvent } from 'react';
import { InputAdornment } from '@mui/material';
import MyTextInput from '@stories/shared/ui/text-input/MyTextInput';
import { productPrice } from '@stories/entities/product/model/productInfo';
import { promoIssue, type Cart } from '../../model/summary';

export type PromoPreview = 'checking' | 'offline' | 'invalid' | 'weekday' | 'minimum' | 'pickup' | 'typing';
const demoCode: Record<PromoPreview, string> = {
  checking: 'МАМБО', offline: 'МАМБО', invalid: 'ТЕСТ', weekday: 'ВЫХОДНОЙ',
  minimum: 'ДОСТАВКА', pickup: 'ДОСТАВКА', typing: 'МАМ',
};

interface PromoProps {
  mobile: boolean;
  cart: Cart;
  pickup?: boolean;
  preview?: PromoPreview;
  delivery?: number;
  onApply: (code: string) => boolean;
}

export function BasketPromo({ mobile, cart, onApply, pickup, preview, delivery = 0 }: PromoProps) {
  const [code, setCode] = useState(preview ? demoCode[preview] : cart.savedPromo);
  const [checking, setChecking] = useState(preview === 'checking');
  const [offline, setOffline] = useState(preview === 'offline');
  const [error, setError] = useState(() => {
    if (preview === 'invalid') return 'Промокод недействителен';
    return preview && preview !== 'typing' ? promoIssue(code, cart.lines, pickup) : '';
  });
  const invalid = offline || error || cart.promoError;
  const apply = () => {
    setChecking(false);
    const value = code.trim().toUpperCase();
    setOffline(false);
    setError(promoIssue(value, cart.lines, pickup) || (!onApply(value) ? 'Промокод недействителен' : ''));
    setCode(value);
  };
  return (
    <>
      <div className={mobile ? 'CartPromo' : 'SpacePromoRoot'}>
        <MyTextInput placeholder="Есть промокод" value={code} label="" name="coupon_token" id="coupon-token"
          onKeyDown={(event: KeyboardEvent) => { if (event.key === 'Enter') apply(); }}
          onBlur={apply}
          func={(event: { target: { value: string } }) => {
            setError('');
            setOffline(false);
            setChecking(false);
            setCode(event.target.value);
          }}
          autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false}
          inputMode="text" enterKeyHint="done" disableAutofill suppressAutofill
          inputAdornment={
            <InputAdornment position="end">
              {(invalid || cart.promo) && <div className="circleInput" style={invalid ? { background: '#DD1A32' } : undefined} />}
            </InputAdornment>
          }
        />
        {cart.promo && <div aria-label="Сумма заказа">{productPrice(String(cart.total + delivery))}</div>}
      </div>
      <div className={mobile ? 'CartItemDescPromo' : 'DescPromo'} aria-live="polite">
        <span style={{ color: invalid ? '#DD1A32' : 'rgba(0,0,0,0.8)' }}>
          {checking ? 'Проверяем промокод…' : offline ? 'Не удалось проверить промокод. Проверьте подключение к интернету.'
            : error || cart.promoError || (cart.promo && `Скидка по промокоду ${cart.promo} — ${productPrice(String(cart.discount))}. ${cart.promoDescription ?? ''}`)}
        </span>
        {offline && <button type="button" onClick={apply}>Повторить</button>}
        {cart.savedPromo && <button type="button" onClick={() => { setCode(''); setError(''); onApply(''); }}>Убрать промокод</button>}
      </div>
    </>
  );
}
