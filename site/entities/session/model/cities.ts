import type { StateCreator } from 'zustand';
import type { City } from './contracts';

export interface CitiesState {
  thisCity: string | null;
  thisCityRu: string;
  thisCityList: City[];
  setThisCity(city: string): void;
  setThisCityRu(city: string): void;
  setThisCityList(cityList: City[]): void;
}

export function createCitiesModel(): StateCreator<CitiesState> {
  return (set) => ({
    thisCity: null,
    thisCityRu: '',
    thisCityList: [],
    setThisCity: (city) => {
      set({
        thisCity: city,
      });
    },
    setThisCityRu: (city) => {
      set({
        thisCityRu: city,
      });
    },
    setThisCityList: (cityList) => {
      set({
        thisCityList: cityList,
      });
    },
  });
}
