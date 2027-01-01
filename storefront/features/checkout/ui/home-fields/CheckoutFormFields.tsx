import {
  useId,
  type ComponentType,
  type ReactNode,
  type MouseEvent,
} from 'react';
import { Button, Stack, Typography } from '@/storefront/shared/ui/PageMaterial';
import type { MenuField } from './CheckoutMenu';
import { PaymentMethodField } from './PaymentMethodField';
import { visuallyHidden } from '@mui/utils';
import {
  SwitchBasketMobile,
  SwitchBasketPC,
} from '@/storefront/shared/ui/MySwitch';
import { CommentField } from '@/storefront/shared/ui/text-input/CommentField';
import {
  ArrowDownBasketModalPC,
  ArrowDownCartMobile,
  CityBasketModalPC,
  HomeBasketModalPC,
  MessageBasketModalPC,
  PointBasketModalPC,
  TimeBasketModalPC,
} from '@/storefront/shared/ui/icons/cart';

interface FieldsProps {
  mobile: boolean;
  guest: boolean;
  pickup: boolean;
  city: string;
  address?: string;
  addressName?: string;
  cafe?: string;
  time: string;
  timeError?: string;
  comment: string;
  payment?: string;
  cash: boolean;
  change: string;
  active?: MenuField;
  onPickup: (pickup: boolean) => void;
  onOpen: (field: MenuField, event: MouseEvent<HTMLButtonElement>) => void;
  onComment: (value: string) => void;
  onChange: (value: string) => void;
}

export function CheckoutFormFields({
  mobile,
  guest,
  pickup,
  city,
  address,
  addressName,
  cafe,
  time,
  timeError,
  comment,
  payment,
  cash,
  change,
  active,
  onPickup,
  onOpen,
  onComment,
  onChange,
}: FieldsProps) {
  const inputId = useId();
  const value = { city, address, cafe, comment, time, payment };
  const className = mobile ? 'CartChoose' : 'basketChoose';
  const Switch: ComponentType<{ checked: boolean; onClick: () => void }> =
    mobile ? SwitchBasketMobile : SwitchBasketPC;
  const Arrow = mobile ? ArrowDownCartMobile : ArrowDownBasketModalPC;
  function choice(field: MenuField, icon: ReactNode, placeholder?: string) {
    const shortName = field === 'address' && addressName;
    const text = field === 'city' ? city : shortName || value[field];
    const expanded = active === field;
    const invalid = field === 'time' && Boolean(timeError);
    const arrow = (
      <Arrow
        aria-hidden="true"
        style={{ transform: expanded ? 'rotate(180deg)' : undefined }}
      />
    );
    const longAddress =
      field === 'address' &&
      text &&
      text.length > (shortName ? (mobile ? 15 : 19) : mobile ? 29 : 31);
    const longComment = field === 'comment' && comment.length > 20;
    const inlineArrow = !mobile && field === 'address';
    const style =
      field === 'comment'
        ? {
            marginBottom: '6.837607vw',
            height: longComment ? '23.931624vw' : '10.25641vw',
          }
        : undefined;
    return (
      <Button
        className={className}
        style={style}
        aria-haspopup={
          mobile || (guest && field !== 'city') ? 'dialog' : 'menu'
        }
        aria-expanded={expanded}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? inputId + '-time-error' : undefined}
        onClick={(event) => onOpen(field, event)}
        endIcon={inlineArrow ? undefined : arrow}
      >
        <div>
          <Typography component="span" aria-hidden="true">
            {icon}
          </Typography>
          <Typography
            component="span"
            className={
              longComment ? 'comment' : longAddress ? 'shadowSpan' : undefined
            }
            style={{
              color: text ? undefined : 'rgba(0, 0, 0, .6)',
              height: longComment ? '13.675214vw' : undefined,
              maxWidth: shortName && mobile ? '63.247863vw' : undefined,
              textTransform: shortName ? 'uppercase' : undefined,
            }}
          >
            {text || placeholder}
          </Typography>
          {inlineArrow && (
            <Typography component="span" className="svg_addr">
              {arrow}
            </Typography>
          )}
        </div>
      </Button>
    );
  }

  return (
    <>
      <Stack
        component="label"
        direction="row"
        sx={{ alignItems: 'center' }}
        className="home-checkout-switch"
      >
        <span style={visuallyHidden}>Самовывоз</span>
        <Switch checked={pickup} onClick={() => onPickup(!pickup)} />
      </Stack>
      {choice('city', <CityBasketModalPC />)}
      {pickup
        ? choice('cafe', <PointBasketModalPC />, 'Выберите кафе')
        : choice(
            'address',
            <HomeBasketModalPC fill="#DD1A32" />,
            'Выберите адрес'
          )}
      {choice('time', <TimeBasketModalPC />)}
      {timeError && (
        <Typography
          id={inputId + '-time-error'}
          role="alert"
          sx={{ color: '#b31b32', fontSize: 14, lineHeight: 1.4, mb: 1 }}
        >
          {timeError}
        </Typography>
      )}
      <PaymentMethodField
        mobile={mobile}
        pickup={pickup}
        cash={cash}
        expanded={active === 'payment'}
        value={value.payment}
        change={change}
        onOpen={(event) => onOpen('payment', event)}
        onChange={onChange}
      />
      {!pickup &&
        (mobile ? (
          choice('comment', <MessageBasketModalPC />, 'Сообщение курьеру')
        ) : (
          <div className="basketMessage">
            <Typography component="span">
              <MessageBasketModalPC />
            </Typography>
            <label style={visuallyHidden} htmlFor={inputId + '-comment'}>
              Сообщение курьеру
            </label>
            <CommentField
              id={inputId + '-comment'}
              value={comment}
              onChange={onComment}
              className="message"
              placeholder="Сообщение курьеру"
            />
          </div>
        ))}
    </>
  );
}
