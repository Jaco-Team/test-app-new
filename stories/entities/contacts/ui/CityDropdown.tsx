import { useId, useLayoutEffect, useState } from 'react';
import { Button, Menu, MenuItem, Typography } from '@mui/material';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import { cities } from '../model/locations';
import './CityDropdown.scss';

interface CityDropdownProps {
  city: string;
  label?: string;
  className: string;
  onSelect: (name: string) => void;
}

export function CityDropdown({ city, label = city, className, onSelect }: CityDropdownProps) {
  const listId = useId();
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const [width, setWidth] = useState<number>();
  const open = Boolean(anchor);

  // Меню находится в портале. У кнопки в контактах и в модалке разная ширина.
  useLayoutEffect(() => {
    if (!anchor) return;
    const measure = () => setWidth(anchor.getBoundingClientRect().width);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(anchor);
    return () => observer.disconnect();
  }, [anchor]);

  function choose(name: string) {
    setAnchor(null);
    onSelect(name);
  }

  return (
    <>
      <Button
        className={className}
        onClick={(event) => setAnchor(event.currentTarget)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        endIcon={open ? <KeyboardArrowUpIcon /> : <KeyboardArrowDownIcon />}
        style={{ backgroundColor: open ? 'rgba(0, 0, 0, 0.05)' : '#fff' }}
      >
        <Typography variant="h5" component="span">{label}</Typography>
      </Button>
      <Menu
        id="chooseCityModal" className="home-city" anchorEl={anchor} open={open}
        slotProps={{
          list: { id: listId, 'aria-label': 'Выберите город' },
          paper: { style: { width } },
        }}
        onClose={() => setAnchor(null)}
      >
        {cities.map((name) => (
          <MenuItem key={name} role="menuitemradio" aria-checked={city === name} onClick={() => choose(name)}>
            {name}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
