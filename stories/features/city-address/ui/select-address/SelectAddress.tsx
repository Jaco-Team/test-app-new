import { useId } from 'react';
import { Dialog, DialogContent, IconButton, List, ListItemButton, SwipeableDrawer, Typography, useMediaQuery } from '@mui/material';
import { IconClose } from '@/ui/Icons';
import { BREAKPOINTS } from '@stories/shared/lib/layout/breakpoints';
import './SelectAddress.scss';

interface AddressOption {
  addressLine: string;
}

interface SelectAddressProps {
  list: AddressOption[];
  onSelect: (address: AddressOption) => void;
  onClose: () => void;
}

// Выбор одного из совпадений из modules/header/selectAddress.js.
export function SelectAddress({ list, onSelect, onClose }: SelectAddressProps) {
  const title = useId();
  const mobile = useMediaQuery(`(max-width: ${BREAKPOINTS.compactMax}px)`, { noSsr: true });
  const options = (
    <List>
      {list.map((address) => (
        <ListItemButton component="li" key={address.addressLine} onClick={() => onSelect(address)}>
          {mobile ? <span>{address.addressLine}</span> : address.addressLine}
        </ListItemButton>
      ))}
    </List>
  );

  if (mobile) return (
    <SwipeableDrawer open anchor="bottom" disableSwipeToOpen onClose={onClose} onOpen={() => {}}
      id="modalSelectMobile" className="story-select-address"
      slotProps={{ paper: { role: 'dialog', 'aria-labelledby': title } }}>
      <div className="ContainerList">
        <button type="button" className="Line" aria-label="Закрыть выбор адреса" onClick={onClose} />
        <div className="loginHeader"><Typography component="span" id={title}>Выбор адреса</Typography></div>
        {options}
      </div>
    </SwipeableDrawer>
  );

  return (
    <Dialog open fullWidth onClose={onClose} className="story-select-address modalSelectPC" aria-labelledby={title}>
      <DialogContent>
        <IconButton className="iconBTN" aria-label="Закрыть выбор адреса" onClick={onClose}><IconClose /></IconButton>
        <div className="container">
          <span id={title}>Выбор адреса</span>
          {options}
        </div>
      </DialogContent>
    </Dialog>
  );
}
