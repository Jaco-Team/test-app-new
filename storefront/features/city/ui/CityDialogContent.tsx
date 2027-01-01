import { CdnImage } from '@/storefront/shared/ui/CdnPicture';
import { useState } from 'react';
import {
  Button,
  Dialog,
  DialogContent,
  IconButton,
  Typography,
  useMediaQuery,
} from '@/storefront/shared/ui/PageMaterial';
import { IconClose } from '@/storefront/shared/ui/icons/navigation';
import { BREAKPOINTS } from '@/storefront/shared/lib/layout/breakpoints';
import { CityDropdown } from '@/storefront/entities/contacts/ui/CityDropdown';
import { CitySheet } from '@/storefront/entities/contacts/ui/CitySheet';

export interface CityDialogProps {
  cities: string[];
  city: string;
  onClose: () => void;
  onCityChange: (city: string) => void | Promise<boolean>;
  onOpenList?: () => void;
  startWithList?: boolean;
}

export function CityDialogContent({
  city,
  cities,
  onClose,
  onCityChange,
  startWithList,
  onOpenList,
}: CityDialogProps) {
  const mobile = useMediaQuery(`(max-width:${BREAKPOINTS.compactMax}px)`, {
    noSsr: true,
  });
  const [list, setList] = useState(false);
  const longName = city.length > 12;

  async function choose(name: string) {
    const changed = await onCityChange(name);
    if (changed !== false) onClose();
  }

  const confirmation = (
    <>
      <div className={longName ? 'loginIMG loginIMG--long' : 'loginIMG'}>
        <CdnImage
          alt=""
          src={mobile ? '/Favikon.png' : '/Favicon_city.png'}
          width={240}
          height={240}
          decoding="async"
          onError={(event) => {
            if (!event.currentTarget.src.endsWith('/jaco-logo-mobile.png'))
              event.currentTarget.src = '/jaco-logo-mobile.png';
          }}
        />
      </div>
      <div className="loginHeader">
        <Typography component="span">Вы в городе</Typography>
      </div>
      <div className={longName ? 'loginCity loginCity--long' : 'loginCity'}>
        <Typography component="span">{city}</Typography>
      </div>
      <Button className="buttons" onClick={() => choose(city)}>
        <Typography variant="h5" component="span">
          Да, верно
        </Typography>
      </Button>
      {mobile ? (
        <Button
          className="buttons choose"
          onClick={onOpenList ?? (() => setList(true))}
          aria-haspopup="dialog"
          style={{ backgroundColor: '#fff' }}
        >
          <Typography variant="h5" component="span">
            Нет, выберу город
          </Typography>
        </Button>
      ) : (
        <CityDropdown
          cities={cities}
          className="buttons choose"
          label="Нет, выберу город"
          city={city}
          onSelect={choose}
        />
      )}
    </>
  );

  if (mobile) {
    return (
      <CitySheet
        cities={cities}
        city={city}
        confirmation={startWithList || list ? undefined : confirmation}
        onSelect={choose}
        onClose={onClose}
      />
    );
  }

  return (
    <Dialog
      open
      className="home-city modalOpenCityPC"
      onClose={onClose}
      aria-label={`Вы в городе ${city}`}
    >
      <DialogContent>
        <div className="modalCityPC">
          <IconButton
            className="closeButton"
            aria-label="Закрыть выбор города"
            onClick={onClose}
          >
            <IconClose aria-hidden="true" />
          </IconButton>
          {confirmation}
        </div>
      </DialogContent>
    </Dialog>
  );
}
