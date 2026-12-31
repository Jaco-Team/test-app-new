import { useState } from 'react';
import { Button, Dialog, DialogContent, IconButton, Typography, useMediaQuery } from '@mui/material';
import { IconClose } from '@/ui/Icons';
import { BREAKPOINTS } from '@stories/shared/lib/layout/breakpoints';
import { CityDropdown } from '@stories/entities/contacts/ui/CityDropdown';
import { CitySheet } from '@stories/entities/contacts/ui/CitySheet';
import './CityDialog.scss';

interface CityDialogProps {
  city: string;
  onClose: () => void;
  onCityChange: (city: string) => void;
  startWithList?: boolean;
}

// modules/header/modalCity/modalCityPC.js и modalCityMobile.js без cookies и смены маршрута.
export function CityDialog({ city, onClose, onCityChange, startWithList }: CityDialogProps) {
  const mobile = useMediaQuery(`(max-width:${BREAKPOINTS.compactMax}px)`, { noSsr: true });
  const [list, setList] = useState(Boolean(startWithList));

  function choose(name: string) {
    onCityChange(name);
    onClose();
  }

  const confirmation = (
    <>
      <div className="loginIMG">
        <img alt="" src={mobile ? '/Favikon.png' : '/Favicon_city.png'} width={240} height={240} decoding="async" />
      </div>
      <div className="loginHeader"><Typography component="span">Вы в городе</Typography></div>
      <div className="loginCity"><Typography component="span">{city}</Typography></div>
      <Button className="buttons" onClick={() => choose(city)}>
        <Typography variant="h5" component="span">Да, верно</Typography>
      </Button>
      {mobile ? (
        <Button className="buttons choose" onClick={() => setList(true)} aria-haspopup="dialog"
          style={{ backgroundColor: '#fff' }}>
          <Typography variant="h5" component="span">Нет, выберу город</Typography>
        </Button>
      ) : (
        <CityDropdown className="buttons choose" label="Нет, выберу город" city={city} onSelect={choose} />
      )}
    </>
  );

  if (mobile) {
    return <CitySheet city={city} confirmation={list ? undefined : confirmation} onSelect={choose} onClose={onClose} />;
  }

  return (
    <Dialog open className="home-city modalOpenCityPC" onClose={onClose} aria-label={`Вы в городе ${city}`}>
      <DialogContent>
        <div className="modalCityPC">
          <IconButton className="closeButton" aria-label="Закрыть выбор города" onClick={onClose}>
            <IconClose aria-hidden="true" />
          </IconButton>
          {confirmation}
        </div>
      </DialogContent>
    </Dialog>
  );
}
