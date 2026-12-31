export const titles = {
  account: 'Личный кабинет',
  profile: 'Личные данные',
  address: 'Мои адреса',
  zakazy: 'История заказов',
  promokody: 'Мои промокоды',
} as const;

export type ProfileSection = keyof typeof titles;
export const newAddress = (city: string) => ({
  id: 0,
  name: '',
  city,
  street: '',
  entrance: '',
  floor: '',
  flat: '',
  comment: '',
  intercom: true,
  main: false,
});
export type Address = ReturnType<typeof newAddress>;
export const addressLabel = (address: Address) =>
  'г. ' +
  address.city +
  ', ' +
  address.street +
  (address.flat ? ', кв. ' + address.flat : '');

export const statuses = {
  active: 'Принят',
  done: 'Доставлен',
  cancelled: 'Отменён',
};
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
