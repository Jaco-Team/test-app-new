import { useState } from 'react';
import { ThemeProvider, useTheme } from '@mui/material';
import MySelect from '@/ui/MySelect';

export const cities = [
  { id: 'togliatti', name: 'Тольятти' },
  { id: 'samara', name: 'Самара' },
];

type CityProps = { initialCity: string; disabled?: boolean };

// Поле города из modules/profile/profile/modalAddr.jsx. Имя для скринридера
// передаём через тему, поскольку MySelect не принимает SelectDisplayProps.
export function CityField({ initialCity, disabled }: CityProps) {
  const [city, setCity] = useState(initialCity);
  const theme = useTheme();
  return (
    <ThemeProvider theme={{ ...theme, components: { ...theme.components,
      MuiSelect: { defaultProps: { SelectDisplayProps: { 'aria-label': 'Город' } } },
    } }}>
      <div className="city" style={{ width: 'min(86vw, 320px)', maxWidth: '100%' }}>
        <MySelect variant="standard" className="city" data={cities} value={city} disabled={disabled}
          func={(event: { target: { value: string } }) => setCity(event.target.value)} />
      </div>
    </ThemeProvider>
  );
}
