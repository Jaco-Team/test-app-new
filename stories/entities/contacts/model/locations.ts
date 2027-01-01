import data from './locations.json';

// Публичные адреса и контуры из get_addr_zone_web страницы контактов.
export const cities = ['Тольятти', 'Самара'];
export const cityName = (city: string) =>
  ['samara', 'Самара'].includes(city) ? 'Самара' : 'Тольятти';
export const locations = (city: string) =>
  cityName(city) === 'Самара' ? data.samara : data.togliatti;
export type { Cafe } from '@/storefront/entities/contacts/model/contacts';

export type MapScenario =
  'default' | 'pending' | 'denied' | 'empty' | 'error' | 'long-list';
