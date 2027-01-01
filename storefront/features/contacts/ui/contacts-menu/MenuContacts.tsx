import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  Divider,
  List,
  ListItem,
  ListItemButton,
  Typography,
  useMediaQuery,
} from '@/storefront/shared/ui/PageMaterial';
import {
  LocationIconMobile,
  MapContactsMobile,
} from '@/storefront/shared/ui/icons/mobileMenu';
import {
  MapPointIcon,
  VectorRightMobile,
} from '@/storefront/shared/ui/icons/navigation';
import { BREAKPOINTS } from '@/storefront/shared/lib/layout/breakpoints';
import { CityDropdown } from '@/storefront/entities/contacts/ui/CityDropdown';
import { CitySheet } from '@/storefront/entities/contacts/ui/CitySheet';
import type { MenuContactsProps } from './model/types';

export function ContactCity({
  city,
  cities,
  mobile,
  onCityChange,
}: Pick<MenuContactsProps, 'city' | 'cities' | 'onCityChange'> & {
  mobile: boolean;
}) {
  const [citiesOpen, setCitiesOpen] = useState(false);
  function chooseCity(name: string) {
    setCitiesOpen(false);
    if (name !== city) onCityChange(name);
  }

  if (!mobile)
    return (
      <CityDropdown
        cities={cities}
        className="chooseCity"
        city={city}
        onSelect={chooseCity}
      />
    );
  return (
    <>
      <button
        type="button"
        className="ContactPoint"
        onClick={() => setCitiesOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={citiesOpen}
      >
        <span className="spanContainer">
          <Typography component="span">
            <MapContactsMobile />
          </Typography>
          <Typography component="span">{city}</Typography>
        </span>
        <span className="svgContainer">
          <VectorRightMobile />
        </span>
      </button>
      {citiesOpen && (
        <CitySheet
          cities={cities}
          city={city}
          onSelect={chooseCity}
          onClose={() => setCitiesOpen(false)}
        />
      )}
    </>
  );
}

export function MenuContacts({
  city,
  cities,
  title,
  cafes: points,
  onCall,
  selected,
  showZones,
  onSelect,
  onToggle,
  onCityChange,
}: MenuContactsProps) {
  const mobile = useMediaQuery(`(max-width: ${BREAKPOINTS.compactMax}px)`);
  const [choose, setChoose] = useState(false);
  const addr = selected?.addr ?? 'Выберите кафе';
  const phone = selected?.phone ?? points[0]?.phone ?? '';
  const heading = <h1 className="contactsPageTitle">{title}</h1>;
  const toggle = (
    <label className={mobile ? 'ContactsSwitch' : 'switch'}>
      <Typography variant={mobile ? 'body1' : 'h5'} component="span">
        Показать зону доставки
      </Typography>
      <input
        type="checkbox"
        className="zone-toggle"
        checked={showZones}
        onChange={onToggle}
      />
    </label>
  );

  if (mobile)
    return (
      <div className="ContactsMobileContainer">
        {heading}
        <ContactCity
          cities={cities}
          city={city}
          mobile
          onCityChange={onCityChange}
        />
        <button
          type="button"
          className="ContactPoint"
          style={{ marginBottom: '5.982905982906vw' }}
          aria-haspopup="dialog"
          onClick={() => setChoose(true)}
        >
          <span className="spanContainer">
            <Typography component="span">
              <LocationIconMobile />
            </Typography>
            <Typography component="span">{addr}</Typography>
          </span>
          <span className="svgContainer">
            <VectorRightMobile />
          </span>
        </button>
        <Dialog
          className="ContactsModalChoose"
          open={choose}
          onClose={() => setChoose(false)}
          fullWidth
          slotProps={{ paper: { 'aria-label': 'Выберите кафе' } }}
        >
          <DialogContent>
            <div className="ContainerContactsList">
              <div className="Line" />
              <List>
                {points.map((point) => (
                  <ListItem
                    key={point.addr}
                    style={{
                      background:
                        addr === point.addr ? 'rgba(0,0,0,.05)' : undefined,
                    }}
                  >
                    <button
                      type="button"
                      className="containerDiv"
                      onClick={() => {
                        setChoose(false);
                        onSelect(point);
                      }}
                    >
                      <span className="spanFirst">{point.addr}</span>
                      <span className="spanLast">{point.raion}</span>
                    </button>
                  </ListItem>
                ))}
              </List>
            </div>
          </DialogContent>
        </Dialog>
        <div className="ContactsInfo">
          <Typography component="span">
            Работаем ежедневно с 10:00 до 21:30
          </Typography>
        </div>
        <div
          className="ContactsInfo"
          style={{ marginBottom: '2.5641025641026vw' }}
        >
          <Typography component="span">Позвонить и заказать:</Typography>
        </div>
        {phone && (
          <a
            className="ContactsPhone"
            onClick={onCall}
            href={'tel:' + phone.replace(/\D/g, '')}
          >
            <span>{phone}</span>
          </a>
        )}
        <div className="ContactsLine" />
        {toggle}
      </div>
    );

  return (
    <div className="Contact">
      {heading}
      <ContactCity
        cities={cities}
        city={city}
        mobile={false}
        onCityChange={onCityChange}
      />
      <div className="listAddrPoint">
        <Typography variant="h5" component="h2">
          Адреса кафе:
        </Typography>
        <List>
          {points.map((point) => (
            <ListItem key={point.addr} disablePadding>
              <ListItemButton
                component="button"
                type="button"
                disableRipple
                onClick={() => onSelect(point)}
                aria-pressed={selected === point}
              >
                <MapPointIcon />
                <Typography component="span">{point.addr}</Typography>
              </ListItemButton>
            </ListItem>
          ))}
        </List>
        <Divider />
      </div>
      <div className="listInfo">
        <Typography variant="h5" component="span">
          Телефон для заказа
        </Typography>
        <Typography variant="h5" component="h2">
          {phone}
        </Typography>
        <Typography variant="h5" component="span">
          Работаем ежедневно
        </Typography>
        <Typography variant="h5" component="h2">
          10:00 - 21:30
        </Typography>
        <Divider />
      </div>
      {toggle}
    </div>
  );
}
