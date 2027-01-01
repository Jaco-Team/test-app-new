import type { ReactNode } from 'react';
import {
  Dialog,
  DialogContent,
  IconButton,
  SwipeableDrawer,
} from '@/storefront/shared/ui/PageMaterial';
import { IconClose } from '@/storefront/shared/ui/icons/navigation';

export function AddressSearchView({
  mobile,
  open = true,
  input,
  error,
  onClose,
}: {
  mobile: boolean;
  open?: boolean;
  input: ReactNode;
  error?: string;
  onClose: () => void;
}) {
  if (!mobile)
    return (
      <Dialog
        open={open}
        className="profile-dialog profile-address-dialog modalGetAddrPC"
        onClose={onClose}
        slotProps={{ paper: { 'aria-label': 'Адрес доставки' } }}
      >
        <DialogContent>
          <div className="container">
            <IconButton
              className="closeButton"
              onClick={onClose}
              aria-label="Закрыть поиск"
            >
              <IconClose />
            </IconButton>
            <span>Адрес доставки</span>
            <div className="street">{input}</div>
          </div>
        </DialogContent>
      </Dialog>
    );
  return (
    <SwipeableDrawer
      open={open}
      anchor="bottom"
      disableSwipeToOpen
      onClose={onClose}
      onOpen={() => {}}
      id="addressGetModalmodile"
      className="profile-dialog profile-address-dialog address-search"
      slotProps={{ paper: { role: 'dialog', 'aria-label': 'Адрес доставки' } }}
    >
      <div className="ContainerGetAddressModal">
        <button
          type="button"
          className="Line"
          aria-label="Закрыть поиск"
          onClick={onClose}
        />
        <span className="login">Адрес доставки</span>
        <div className="address">{input}</div>
        {error && (
          <div className="address-error" role="alert">
            {error}
          </div>
        )}
      </div>
    </SwipeableDrawer>
  );
}
