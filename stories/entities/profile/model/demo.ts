export const titles = {
  account: 'Личный кабинет',
  profile: 'Личные данные',
  address: 'Мои адреса',
  zakazy: 'История заказов',
  promokody: 'Мои промокоды',
} as const;

export type ProfileSection = keyof typeof titles;
export type ProfileScenario = 'default' | 'birthday' | 'security-notice' | 'promo-error'
  | 'address-verify' | 'address-house' | 'address-save' | 'last-address'
  | 'pickup-cooking' | 'pickup-late' | 'paid-delivery' | 'promos' | 'review-single' | 'reviewed' | 'review-pending' | 'review-success'
  | 'addresses-loading' | 'addresses-error' | 'orders-loading' | 'orders-error'
  | 'pickup' | 'late' | 'preorder' | 'unavailable' | 'cancel-error'
  | 'review-error' | 'review-empty' | 'review-loading' | 'review-submit-error';
export type ProfileContentProps = {
  section: ProfileSection;
  city: string;
  onNavigate: (section: ProfileSection | 'home') => void;
  onRepeatOrder: (order: ProfileOrder) => boolean;
  onApplyPromo: (code: string) => boolean;
  onSignOut: () => void;
};

export const customer = {
  name: 'Анна',
  phone: '8 (000) 000-00-00',
  email: 'anna@example.com',
  subscribed: true,
  birthday: null as Date | null,
};

// В редакторе и поиске на схеме используются одни и те же тестовые дома.
export const houses: Record<string, { addr: string; coord: number[] }[]> = {
  Самара: [
    { addr: 'ул. Ленинградская, 27', coord: [53.1897, 50.0937] },
    { addr: 'ул. Ново-Садовая, 44', coord: [53.2243, 50.1522] },
    { addr: 'ул. Советской Армии, 88', coord: [53.2016, 50.2250] },
    { addr: 'ул. Молодогвардейская, 68', coord: [53.1892, 50.1023] },
  ],
  Тольятти: [
    { addr: 'ул. Юбилейная, 40', coord: [53.5207, 49.3079] },
    { addr: 'ул. Революционная, 52', coord: [53.5298, 49.2792] },
    { addr: 'ул. Мира, 61', coord: [53.5075, 49.4211] },
    { addr: 'ул. Ленина, 90', coord: [53.5163, 49.4242] },
  ],
};
export const streets = Object.fromEntries(
  Object.entries(houses).map(([city, list]) => [city, list.map(item => item.addr)])
);

export const newAddress = (city: string) => ({
  id: 0, name: '', city, street: '', entrance: '', floor: '', flat: '', comment: '', intercom: true, main: false,
});
export type Address = ReturnType<typeof newAddress>;
export function demoAddresses(city: string) {
  const options = streets[city] ?? streets.Тольятти;
  return [
    { ...newAddress(city), id: 1, name: 'Дом', street: options[0], entrance: '1', floor: '4', flat: '15', main: true },
    { ...newAddress(city), id: 2, name: 'Работа', street: options[1], floor: '2' },
  ];
}
export const addressLabel = (address: Address) =>
  'г. ' + address.city + ', ' + address.street + (address.flat ? ', кв. ' + address.flat : '');

export const statuses = { active: 'Принят', done: 'Доставлен', cancelled: 'Отменён' };
export type ProfileOrder = {
  id: number;
  pointId: number;
  date: Date;
  time: string;
  status: keyof typeof statuses;
  address: string;
  cafe?: string;
  stage?: 'cooking' | 'courier' | 'ready';
  deadline?: string;
  delayed?: boolean;
  preorder?: boolean;
  closedAt?: string;
  comment?: string;
  change?: string;
  promo?: string;
  canReview?: boolean;
  deliveryFee?: number;
  items: { id: string; name: string; count: number; price: number }[];
  reviewed?: boolean;
  reason?: string;
};
export function demoOrders(city: string, scenario: ProfileScenario = 'default'): ProfileOrder[] {
  const [home, office] = demoAddresses(city).map(addressLabel);
  const samara = city === 'Самара';
  const pointId = samara ? 8 : 7;
  const pizza = { id: '135', name: 'Пепперони', count: 1, price: samara ? 679 : 659 };
  const roll = { id: '33', name: 'Закат', count: 2, price: samara ? 399 : 389 };
  const set = { id: '172', name: 'Атлантида сет', count: 1, price: samara ? 1539 : 1499 };
  const year = new Date().getFullYear();
  const active: ProfileOrder = {
    id: 44128, pointId, date: new Date(), time: '18:30', deadline: '19:30', status: 'active', address: home, items: [pizza, roll],
  };
  const delivered: ProfileOrder = {
    id: 44127, pointId, date: new Date(year, 0, 1), time: '12:15', closedAt: '12:53', status: 'done', canReview: true,
    address: office, items: [pizza, set], comment: 'Позвонить у входа', change: '3000',
  };
  if (scenario === 'paid-delivery') active.deliveryFee = 149;
  if (scenario === 'reviewed' || scenario === 'review-success') delivered.reviewed = true;
  if (scenario === 'pickup' || scenario === 'pickup-cooking' || scenario === 'pickup-late') {
    const cafe = samara ? 'Молодёжная 2' : 'Ленинградская 47';
    active.stage = scenario === 'pickup' ? 'ready' : 'cooking';
    active.delayed = scenario === 'pickup-late';
    if (scenario === 'pickup') active.deadline = '21:15';
    active.cafe = delivered.cafe = cafe;
    delivered.comment = delivered.change = undefined;
  }
  if (scenario === 'late') {
    active.stage = 'courier';
    active.delayed = true;
  }
  if (scenario === 'preorder') {
    active.stage = 'cooking';
    active.preorder = true;
  }
  if (scenario === 'unavailable') {
    delivered.items = [pizza, { ...set, id: 'archived' }];
    delivered.canReview = false;
  }
  return [
    active, delivered,
    { id: 44025, pointId, date: new Date(year, 0, 1), time: '11:20', closedAt: '11:23', status: 'cancelled', address: office, items: [set], reason: 'Изменились планы' },
    { id: 41761, pointId, date: new Date(year - 1, 10, 25), time: '20:00', status: 'done', address: home, items: [roll], canReview: true, reviewed: true },
  ];
}
export const orderTotal = (order: ProfileOrder) =>
  order.items.reduce((sum, item) => sum + item.count * item.price, order.cafe ? 0 : order.deliveryFee ?? 0);
