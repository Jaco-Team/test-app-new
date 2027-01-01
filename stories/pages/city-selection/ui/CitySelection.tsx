import { useState } from 'react';
import { CitySelectionContent } from '@/storefront/pages/city-selection/ui/CitySelectionContent';
import './CitySelection.scss';

interface CityProps {
  page?: { page_h?: string; content?: string };
  showCookie?: boolean;
  onSelect: (name: string) => void;
  onPolicy: () => void;
}

// В витрине выбор города и согласие с cookie не меняют настройки сайта.
export function CitySelection({
  page,
  showCookie = true,
  onSelect,
  onPolicy,
}: CityProps) {
  const [showCookieNotice, setNotice] = useState(showCookie);
  return (
    <div className="story-city-selection">
      <CitySelectionContent
        page={page}
        showCookieNotice={showCookieNotice}
        onAccept={() => setNotice(false)}
        onSelect={(city, event) => {
          event.preventDefault();
          onSelect(city.name);
        }}
        onPolicy={(event) => {
          event.preventDefault();
          onPolicy();
        }}
      />
    </div>
  );
}
