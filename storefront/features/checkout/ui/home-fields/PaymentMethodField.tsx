import type { MouseEventHandler } from 'react';
import {
  Button,
  MoneyIcon,
  TextField,
  Typography,
} from '@/storefront/shared/ui/PageMaterial';
import {
  ArrowDownBasketModalPC,
  ArrowDownCartMobile,
  CardBasketModalPC,
} from '@/storefront/shared/ui/icons/cart';

interface PaymentMethodProps {
  mobile: boolean;
  pickup: boolean;
  cash: boolean;
  expanded: boolean;
  value?: string;
  change?: string;
  onOpen: MouseEventHandler<HTMLButtonElement>;
  onChange: (value: string) => void;
}

export function PaymentMethodField({
  mobile,
  pickup,
  cash,
  expanded,
  value,
  change,
  onOpen,
  onChange,
}: PaymentMethodProps) {
  const Arrow = mobile ? ArrowDownCartMobile : ArrowDownBasketModalPC;
  const className = mobile ? 'CartChoose' : 'basketChoose';
  const marginBottom = mobile
    ? pickup
      ? '6.837607vw'
      : '3.418803vw'
    : pickup
      ? '2.888087vw'
      : '1.444043vw';
  return (
    <>
      <Button
        className={className}
        style={{ marginBottom }}
        aria-haspopup={mobile ? 'dialog' : 'menu'}
        aria-expanded={expanded}
        onClick={onOpen}
        endIcon={
          <Arrow
            aria-hidden="true"
            style={{ transform: expanded ? 'rotate(180deg)' : undefined }}
          />
        }
      >
        <div>
          <Typography component="span" aria-hidden="true">
            <CardBasketModalPC />
          </Typography>
          <Typography
            component="span"
            style={{ color: value ? undefined : 'rgba(0, 0, 0, .6)' }}
          >
            {value || 'Способ оплаты'}
          </Typography>
        </div>
      </Button>
      {!pickup && cash && (
        <div className={className}>
          <div>
            <Typography component="span" aria-hidden="true">
              <MoneyIcon />
            </Typography>
            <TextField
              className="sdacha"
              size="small"
              fullWidth
              value={change || ''}
              placeholder="Без сдачи"
              slotProps={{
                htmlInput: {
                  inputMode: 'numeric',
                  'aria-label': 'Сдача с суммы',
                },
              }}
              onChange={(event) =>
                onChange(
                  event.target.value.replace(/\D/g, '').replace(/^0+/, '')
                )
              }
            />
          </div>
        </div>
      )}
    </>
  );
}
