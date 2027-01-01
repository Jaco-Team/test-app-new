import type { ReactNode } from 'react';
import { SwipeableDrawer, Button } from '@/storefront/shared/ui/PageMaterial';
import { LocationCartMobile } from '@/storefront/shared/ui/icons/cart';

interface Props {
  city: string;
  selected?: string;
  ready: boolean;
  children: ReactNode;
  className?: string;
  onClose: () => void;
  onSelect: () => void;
}

export function PickupMapView({
  city,
  selected,
  ready,
  children,
  className,
  onClose,
  onSelect,
}: Props) {
  const title = 'Кафе в городе ' + city;
  return (
    <SwipeableDrawer
      open
      anchor="bottom"
      id="CartMapPoints"
      onClose={onClose}
      className={className}
      disableSwipeToOpen
      onOpen={() => {}}
      slotProps={{ paper: { role: 'dialog', 'aria-label': title } }}
    >
      <div className="ContainerCartMap">
        <button
          className="Line"
          type="button"
          aria-label="Закрыть"
          onClick={onClose}
        />
        <div className="loginHeader">
          <span>{title}</span>
        </div>
        {children}
        <div className="CartPoint">
          <span>
            <LocationCartMobile />
          </span>
          <span aria-live="polite">{selected || 'Выберите кафе'}</span>
        </div>
        <Button
          variant="contained"
          className="CartButton"
          disabled={!selected || !ready}
          onClick={onSelect}
        >
          <span>Заберу здесь</span>
        </Button>
      </div>
    </SwipeableDrawer>
  );
}
