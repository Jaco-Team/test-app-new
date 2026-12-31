import type {
  Address,
  City,
  LocationPoint,
  OrderTime,
} from '@/site/entities/session/model/contracts';
import type { MenuField } from '@stories/features/checkout/ui/home-fields/CheckoutMenu';

// В меню ключом служит индекс, адреса с одинаковыми названиями могут иметь разные квартиры.
export const checkoutFields: Readonly<Record<string, MenuField>> = {
  addr: 'address',
  city: 'city',
  point: 'cafe',
  time: 'time',
  pay: 'payment',
  message: 'comment',
} as const;

export type CheckoutChoice = Address &
  City &
  Omit<LocationPoint, 'xy'> &
  OrderTime & {
    raion?: string;
    dom_true?: number | string;
  };

// У сохранённого адреса координаты также могут приходить строкой JSON.
export function isPickupPoint(
  item: CheckoutChoice
): item is CheckoutChoice & LocationPoint {
  return item.xy == null || Array.isArray(item.xy);
}

export function checkoutOption(
  item: CheckoutChoice,
  index: number,
  field: string
) {
  const option = { name: String(index), label: item.name };
  if (field === 'point') return { ...option, info: item.raion };
  if (field !== 'addr' || item.name === 'Добавить новый адрес') return option;
  return {
    ...option,
    shortName: item.addr_name,
    main: Boolean(Number(item.is_main)),
    info: [
      Number(item.pd) > 0 && `Пд: ${item.pd}`,
      Number(item.et) > 0 && `Этаж: ${item.et}`,
      Number(item.dom_true) === 0
        ? 'Домофон: не работает'
        : 'Домофон: работает',
    ]
      .filter(Boolean)
      .join(', '),
  };
}
