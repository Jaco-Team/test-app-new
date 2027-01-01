import { useId } from 'react';
import {
  Dialog,
  DialogContent,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  SwipeableDrawer,
  Typography,
  useMediaQuery,
} from '@/storefront/shared/ui/PageMaterial';
import { IconClose } from '@/storefront/shared/ui/icons/navigation';
import { BREAKPOINTS } from '@/storefront/shared/lib/layout/breakpoints';

interface AddressOption {
  id?: number | string;
  addressLine: string;
}

interface SelectAddressProps<T extends AddressOption> {
  list: T[];
  onSelect: (address: T) => void;
  onClose: () => void;
}

// Выбор одного из совпадений из site/widgets/header/ui/selectAddress.tsx.
export function SelectAddress<T extends AddressOption>({
  list,
  onSelect,
  onClose,
}: SelectAddressProps<T>) {
  const title = useId();
  const mobile = useMediaQuery(`(max-width: ${BREAKPOINTS.compactMax}px)`, {
    noSsr: true,
  });
  const options = (
    <List>
      {list.map((address, index) => (
        <ListItem disablePadding key={`${address.id ?? ''}-${index}`}>
          <ListItemButton
            component="button"
            type="button"
            onClick={() => onSelect(address)}
          >
            {mobile ? <span>{address.addressLine}</span> : address.addressLine}
          </ListItemButton>
        </ListItem>
      ))}
    </List>
  );

  if (mobile)
    return (
      <SwipeableDrawer
        open
        anchor="bottom"
        disableSwipeToOpen
        onClose={onClose}
        onOpen={() => {}}
        id="modalSelectMobile"
        className="story-select-address"
        slotProps={{
          paper: {
            role: 'dialog',
            'aria-modal': true,
            'aria-labelledby': title,
          },
        }}
      >
        <div className="ContainerList">
          <button
            type="button"
            className="Line"
            aria-label="Закрыть выбор адреса"
            onClick={onClose}
          />
          <div className="loginHeader">
            <Typography component="span" id={title}>
              Выбор адреса
            </Typography>
          </div>
          {options}
        </div>
      </SwipeableDrawer>
    );

  return (
    <Dialog
      open
      fullWidth
      onClose={onClose}
      className="story-select-address modalSelectPC"
      aria-labelledby={title}
    >
      <DialogContent>
        <IconButton
          className="iconBTN"
          aria-label="Закрыть выбор адреса"
          onClick={onClose}
        >
          <IconClose />
        </IconButton>
        <div className="container">
          <span id={title}>Выбор адреса</span>
          {options}
        </div>
      </DialogContent>
    </Dialog>
  );
}
