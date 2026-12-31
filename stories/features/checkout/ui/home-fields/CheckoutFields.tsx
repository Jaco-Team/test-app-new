import { useId, useState, type ComponentType, type ReactNode } from 'react';
import { Button, Stack, Typography } from '@mui/material';
import MoneyIcon from '@mui/icons-material/Money';
import { visuallyHidden } from '@mui/utils';
import { SwitchBasketMobile, SwitchBasketPC } from '@/ui/MySwitch';
import { CommentField } from '@stories/shared/ui/text-input/CommentField';
import MyTextInput from '@/ui/MyTextInput';
import {
  ArrowDownBasketModalPC, ArrowDownCartMobile, CardBasketModalPC, CityBasketModalPC,
  HomeBasketModalPC, MessageBasketModalPC, PointBasketModalPC, TimeBasketModalPC,
} from '@/ui/Icons';
import { ModalAlert } from '@stories/shared/ui/alert/ModalAlert';
import { cartPaymentOptions } from '@/utils/cartPaymentOptions';
import { addressLabel, newAddress as createAddress, type Address } from '@stories/entities/profile/model/demo';
import { locations } from '@stories/entities/contacts/model/locations';
import { PickupMap, type MapState } from './CheckoutMap';
import { CheckoutMenu, type MenuField, type Option } from './CheckoutMenu';
import { ScheduleDialog, type ScheduleState } from './ScheduleDialog';
import './CheckoutFields.scss';

export interface CheckoutValues {
  pickup: boolean;
  address: string;
  addressId?: number;
  cafe: string;
  time: string;
  payment: string;
  change: string;
  comment: string;
}

export const initialCheckout: CheckoutValues = {
  pickup: false, address: '', cafe: '', time: 'В ближайшее время', payment: '', change: '', comment: '',
};

export function checkoutPayments({ pickup, payment }: CheckoutValues) {
  const options = cartPaymentOptions({ typeOrder: pickup ? 'pic' : 'dev', userId: 0 });
  return { ...options, paymentType: options.paymentOptions.find((item) => item.name === payment) };
}

export type FieldPreview = { popup: 'new-address' } | { popup: 'schedule'; state?: ScheduleState }
  | { popup: 'pickup-map'; state?: MapState };

interface CheckoutFieldsProps {
  preview?: FieldPreview;
  AddressEditor: ComponentType<{
    onlineMap?: boolean;
    mobile: boolean; address: Address; addresses: Address[];
    onSave: (item: Address) => void; onClose: () => void; onRemove: () => void;
  }>;
  mobile: boolean;
  city: string;
  onCityChange: (city: string) => void;
  onRequestAuth?: () => void;
  addresses?: Address[];
  onAddressesChange?: (addresses: Address[]) => void;
  value: CheckoutValues;
  onChange: (next: CheckoutValues) => void;
}

type Popup = { field: MenuField; anchor: HTMLButtonElement } | 'schedule' | 'new-address' | 'pickup-map' | null;
type InputEvent = { target: { value: string } };

const plan = 'Запланировать дату и время';
const pickupMap = 'Выбрать на карте';
const newAddress = 'Добавить новый адрес';
const places: Record<string, { cafes: string[]; addresses: Option[] }> = {
  'Тольятти': {
    cafes: locations('Тольятти').points.map(point => point.addr),
    addresses: [
      { name: 'бульвар 50 лет Октября, 6, кв 45', info: 'Пд: 3, Этаж: 4, Домофон: работает', main: true },
      { name: 'улица Голосова, 87, кв 22', info: 'Пд: 2, Этаж: 1, Домофон: не работает' },
    ],
  },
  'Самара': {
    cafes: locations('Самара').points.map(point => point.addr),
    addresses: [
      { name: 'Зелёная улица, 5', info: 'Пд: 1, Домофон: работает', main: true },
    ],
  },
};

const named = (name: string): Option => ({ name });

function addressOption(address: Address): Option {
  const { id, name, entrance, floor, intercom, main } = address;
  return {
    name: String(id),
    label: addressLabel(address),
    shortName: name,
    main,
    info: [
      Number(entrance) > 0 && `Пд: ${entrance}`,
      Number(floor) > 0 && `Этаж: ${floor}`,
      intercom ? 'Домофон: работает' : 'Домофон: не работает',
    ].filter(Boolean).join(', '),
  };
}

// Поля modules/cartForm/formOrder.js. Вместо стора и запросов используются значения родителя.
export function CheckoutFields({
  AddressEditor, preview, mobile, city, onCityChange, value, onChange, onRequestAuth, addresses, onAddressesChange,
}: CheckoutFieldsProps) {
  const [popup, setPopup] = useState<Popup>(preview?.popup ?? null);
  const [additional, setAdditional] = useState<Record<string, string[]>>({});
  const [error, setError] = useState('');
  const inputId = useId();
  const menu = popup && typeof popup === 'object' ? popup : null;
  const { pickup, address, cafe, change, comment, time } = value;
  const { paymentOptions, paymentLabel, paymentType } = checkoutPayments(value);
  const saved = addresses?.filter((item) => item.city === city);
  const selectedAddress = saved?.find((item) => item.id === value.addressId);
  const options: Record<MenuField, Option[]> = {
    city: Object.keys(places).map(named),
    cafe: [...(places[city]?.cafes ?? []).map(named), ...(mobile ? [named(pickupMap)] : [])],
    address: [
      ...(saved?.map(addressOption) ?? places[city]?.addresses ?? []), ...(additional[city] ?? []).map(named),
      ...(!mobile ? [named(newAddress)] : []),
    ],
    time: [named(initialCheckout.time), named(plan)],
    payment: paymentOptions.map((item) => ({ name: item.name, label: paymentLabel(item) })),
    comment: [],
  };
  if (address && value.addressId == null && !options.address.some((item) => item.name === address)) {
    options.address.unshift(named(address));
  }

  const className = mobile ? 'CartChoose' : 'basketChoose';
  const Switch: ComponentType<{checked: boolean; onClick: () => void}> = mobile ? SwitchBasketMobile : SwitchBasketPC;
  const Arrow = mobile ? ArrowDownCartMobile : ArrowDownBasketModalPC;
  const close = () => setPopup(null);
  function patch(changes: Partial<CheckoutValues>) {
    setError('');
    onChange({ ...value, ...changes });
  }

  function openMenu(field: MenuField, anchor: HTMLButtonElement) {
    if (onRequestAuth && field !== 'city' && field !== 'time') {
      setError('');
      onRequestAuth();
      return;
    }
    if (field === 'time' && !(pickup ? cafe : address)) {
      setError(pickup ? 'Необходимо выбрать Кафе' : 'Необходимо выбрать Адрес доставки');
      return;
    }
    setError('');
    setPopup({ field, anchor });
  }

  function selectAddress(item: Address) {
    patch({
      addressId: item.id, address: addressLabel(item),
      comment: item.comment ? limitComment(item.comment) : comment,
      time: value.addressId === item.id ? time : initialCheckout.time,
    });
    close();
  }

  function addAddress(draft: Address) {
    if (draft.city !== city) {
      setError('Выберите город доставки в оформлении заказа.');
      return;
    }
    const { street, flat } = draft;
    if (saved && onAddressesChange) {
      const existing = saved.find((item) => item.street === street && item.flat === flat);
      if (existing) return selectAddress(existing);
      const item = {
        ...draft, main: draft.main || !saved.length,
        id: Math.max(0, ...saved.map(({ id }) => id)) + 1,
      };
      onAddressesChange([
        ...(addresses ?? []).map(prev => prev.city === city && item.main ? { ...prev, main: false } : prev),
        item,
      ]);
      return selectAddress(item);
    }
    const next = [street, flat && 'кв ' + flat].filter(Boolean).join(', ');
    if (!options.address.some((item) => item.name === next)) {
      setAdditional((prev) => ({ ...prev, [city]: [...(prev[city] || []), next] }));
    }
    choose('address', next);
  }

  function changeComment(next: string) {
    if (onRequestAuth) return onRequestAuth();
    if (next.length > 80 || next.split(/\r\n?|\n/).length > 2) return;
    patch({ comment: next });
  }

  function choose(field: MenuField, name: string) {
    if (field === 'cafe' && name === pickupMap) return setPopup('pickup-map');
    if (field === 'time' && name === plan) return setPopup('schedule');
    if (field === 'address' && name === newAddress) return setPopup('new-address');
    if (field === 'city') {
      if (city !== name) {
        onCityChange(name);
        onChange({ ...initialCheckout, pickup, payment: pickup ? 'В кафе' : '' });
      }
    } else if (field === 'address') {
      const item = saved?.find((entry) => String(entry.id) === name);
      if (item) return selectAddress(item);
      if (address !== name) patch({ address: name, addressId: undefined, time: initialCheckout.time });
    } else if (field === 'cafe') {
      if (cafe !== name) patch({ cafe: name, time: initialCheckout.time });
    } else if (field === 'payment') {
      patch({ payment: name, change: '' });
    } else {
      patch({ [field]: name });
    }
    close();
  }

  function choice(field: MenuField, icon: ReactNode, placeholder?: string) {
    const shortName = field === 'address' && selectedAddress?.name;
    const text = field === 'city' ? city : shortName || value[field];
    const expanded = menu?.field === field;
    const arrow = <Arrow aria-hidden="true" style={{ transform: expanded ? 'rotate(180deg)' : undefined }} />;
    const longComment = field === 'comment' && comment.length > 20;
    const inlineArrow = !mobile && field === 'address';
    const style = field === 'payment'
      ? { marginBottom: mobile ? (pickup ? '6.837607vw' : '3.418803vw') : (pickup ? '2.888087vw' : '1.444043vw') }
      : field === 'comment' ? { marginBottom: '6.837607vw', height: longComment ? '23.931624vw' : '10.25641vw' } : undefined;
    return (
      <Button className={className} style={style} aria-haspopup={mobile || (onRequestAuth && field !== 'city') ? 'dialog' : 'menu'}
        aria-expanded={expanded} onClick={(event) => openMenu(field, event.currentTarget)}
        endIcon={inlineArrow ? undefined : arrow}>
        <div>
          <Typography component="span" aria-hidden="true">{icon}</Typography>
          <Typography component="span" className={longComment ? 'comment' : undefined}
            style={{ color: text ? undefined : 'rgba(0, 0, 0, .4)', height: longComment ? '13.675214vw' : undefined,
              textTransform: shortName ? 'uppercase' : undefined }}>
            {text || placeholder}
          </Typography>
          {inlineArrow && <Typography component="span" className="svg_addr">{arrow}</Typography>}
        </div>
      </Button>
    );
  }

  return (
    <>
      <Stack component="label" direction="row" alignItems="center" className="home-checkout-switch">
        <span style={visuallyHidden}>Самовывоз</span>
        <Switch checked={pickup} onClick={() => patch({
          pickup: !pickup, payment: pickup ? '' : 'В кафе', change: '', time: initialCheckout.time,
        })} />
      </Stack>
      {choice('city', <CityBasketModalPC />)}
      {pickup ? choice('cafe', <PointBasketModalPC />, 'Выберите кафе')
        : choice('address', <HomeBasketModalPC fill="#DD1A32" />, 'Выберите адрес')}
      {error && <ModalAlert message={error} onClose={() => setError('')} />}
      {choice('time', <TimeBasketModalPC />)}
      {choice('payment', <CardBasketModalPC />, 'Способ оплаты')}
      {!pickup && paymentType?.id === 'cash' && (
        <div className={className}>
          <div>
            <Typography component="span"><MoneyIcon /></Typography>
            <label style={visuallyHidden} htmlFor={inputId + '-change'}>Сдача с суммы</label>
            <MyTextInput id={inputId + '-change'} type="text" inputMode="numeric" value={change}
              func={(event: InputEvent) => patch({ change: event.target.value.replace(/\D/g, '').replace(/^0+/, '') })}
              variant="outlined" className="sdacha" placeholder="Без сдачи" />
          </div>
        </div>
      )}
      {!pickup && (mobile ? choice('comment', <MessageBasketModalPC />, 'Сообщение курьеру') : (
        <div className="basketMessage">
          <Typography component="span"><MessageBasketModalPC /></Typography>
          <label style={visuallyHidden} htmlFor={inputId + '-comment'}>Сообщение курьеру</label>
          <CommentField id={inputId + '-comment'} value={comment} onChange={changeComment}
            className="message" placeholder="Сообщение курьеру" />
        </div>
      ))}
      {menu && (
        <CheckoutMenu
          mobile={mobile} field={menu.field} anchor={menu.anchor} options={options[menu.field]}
          selected={menu.field === 'city' ? city : menu.field === 'address' && selectedAddress
            ? String(selectedAddress.id) : value[menu.field]}
          onSelect={(name) => choose(menu.field, name)} onClose={close}
          onComment={changeComment} />
      )}
      {popup === 'schedule' && (
        <ScheduleDialog mobile={mobile} selected={time} onClose={close} onSelect={(next) => choose('time', next)}
          state={preview?.popup === 'schedule' ? preview.state : undefined} />
      )}
      {popup === 'new-address' && (
        <AddressEditor mobile={mobile} onlineMap={false} address={createAddress(city)} addresses={saved ?? []}
          onClose={close} onSave={addAddress} onRemove={close} />
      )}
      {popup === 'pickup-map' && (
        <PickupMap city={city} cafe={cafe} onClose={close} onSelect={(name) => choose('cafe', name)}
          status={preview?.popup === 'pickup-map' ? preview.state : undefined} />
      )}
    </>
  );
}

function limitComment(text: string) {
  return text.split(/\r?\n/, 2).join('\n').slice(0, 80);
}
