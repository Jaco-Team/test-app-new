import { locations, type MapScenario } from '@stories/entities/contacts/model/locations';
import { addressSuggestions } from '@stories/features/contacts/ui/map-search/addresses';

export function demoMap(city: string, scenario?: MapScenario) {
  return {
    suggest: (text: string) => addressSuggestions(city, text),
    locate: async () => {
      await new Promise(resolve => setTimeout(resolve, 750));
      if (scenario === 'denied') throw new Error('Нет доступа к геопозиции');
      const { center } = locations(city);
      return [center[0] + .009, center[1] - .015];
    },
  };
}
