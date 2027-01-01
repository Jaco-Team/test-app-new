import { useId, type ReactNode } from 'react';
import {
  MenuItem,
  MenuList,
  SwipeableDrawer,
  Typography,
} from '@/storefront/shared/ui/PageMaterial';

interface CitySheetProps {
  city: string;
  cities: string[];
  confirmation?: ReactNode;
  onSelect: (name: string) => void;
  onClose: () => void;
}

// При первом визите в этой же панели сначала показывается подтверждение города.
export function CitySheet({
  city,
  cities,
  confirmation,
  onSelect,
  onClose,
}: CitySheetProps) {
  const title = useId();
  return (
    <SwipeableDrawer
      anchor="bottom"
      open
      disableSwipeToOpen
      onClose={onClose}
      onOpen={() => {}}
      className="home-city"
      id={confirmation ? 'modalCityMobileMain' : 'modalCityMobileList'}
      slotProps={{
        paper: {
          role: 'dialog',
          'aria-label': confirmation ? `Вы в городе ${city}` : 'Выберите город',
        },
      }}
    >
      {confirmation ? (
        <div className="ContainerMain">{confirmation}</div>
      ) : (
        <div className="ContainerList">
          <button
            type="button"
            className="Line"
            aria-label="Закрыть список городов"
            onClick={onClose}
          />
          <div className="loginHeader">
            <Typography component="span" id={title}>
              Выберите город
            </Typography>
          </div>
          <MenuList aria-labelledby={title}>
            {cities.map((name) => (
              <MenuItem
                key={name}
                role="menuitemradio"
                aria-checked={city === name}
                onClick={() => onSelect(name)}
              >
                <span>{name}</span>
              </MenuItem>
            ))}
          </MenuList>
        </div>
      )}
    </SwipeableDrawer>
  );
}
