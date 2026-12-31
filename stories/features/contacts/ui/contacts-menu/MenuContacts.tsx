import { useState } from 'react';
import { Dialog, DialogContent, Divider, List, ListItem, ListItemButton, ListItemText, Typography, useMediaQuery } from '@mui/material';
import { LocationIconMobile, MapContactsMobile, MapPointIcon, VectorRightMobile } from '@/ui/Icons';
import { BREAKPOINTS } from '@stories/shared/lib/layout/breakpoints';
import { cityName, locations } from '@stories/entities/contacts/model/locations';
import { CityDropdown } from '@stories/entities/contacts/ui/CityDropdown';
import { CitySheet } from '@stories/entities/contacts/ui/CitySheet';
import type { MenuContactsProps } from './model/types';
import './MenuContacts.scss';

export function ContactCity({ city, mobile, onCityChange }: Pick<MenuContactsProps, 'city' | 'onCityChange'> & { mobile: boolean }) {
  const [citiesOpen, setCitiesOpen] = useState(false);
  const currentCity = cityName(city);
  function chooseCity(name: string) {
    setCitiesOpen(false);
    if (name !== currentCity) onCityChange(name);
  }

  if (!mobile) return <CityDropdown className="chooseCity" city={currentCity} onSelect={chooseCity} />;
  return (
    <>
      <button type="button" className="ContactPoint" onClick={() => setCitiesOpen(true)}
        aria-haspopup="dialog" aria-expanded={citiesOpen}>
        <span className="spanContainer">
          <Typography component="span"><MapContactsMobile /></Typography>
          <Typography component="span">{currentCity}</Typography>
        </span>
        <span className="svgContainer"><VectorRightMobile /></span>
      </button>
      {citiesOpen && <CitySheet city={currentCity} onSelect={chooseCity} onClose={() => setCitiesOpen(false)} />}
    </>
  );
}

export function MenuContacts({ city, cafes, selected, showZones, onSelect, onToggle, onCityChange }: MenuContactsProps) {
  const mobile = useMediaQuery(`(max-width: ${BREAKPOINTS.compactMax}px)`, { noSsr: true });
  const [choose, setChoose] = useState(false);
  const { points: defaults, title } = locations(city);
  const points = cafes ?? defaults;
  const addr = selected?.addr ?? 'Выберите кафе';
  const phone = selected?.phone ?? points[0]?.phone ?? '';
  const heading = <h1 className="contactsPageTitle">{title}</h1>;
  const toggle = (
    <label className={mobile ? 'ContactsSwitch' : 'switch'}>
      <Typography variant={mobile ? 'body1' : 'h5'} component="span">Показать зону доставки</Typography>
      <input type="checkbox" className="zone-toggle" checked={showZones} onChange={onToggle} />
    </label>
  );

  if (mobile) return (
    <div className="ContactsMobileContainer">
      {heading}
      <ContactCity city={city} mobile onCityChange={onCityChange} />
      <button type="button" className="ContactPoint" style={{ marginBottom: '5.982905982906vw' }}
        aria-haspopup="dialog" onClick={() => setChoose(true)}>
        <span className="spanContainer">
          <Typography component="span"><LocationIconMobile /></Typography>
          <Typography component="span">{addr}</Typography>
        </span>
        <span className="svgContainer"><VectorRightMobile /></span>
      </button>
      <Dialog className="ContactsModalChoose" open={choose} onClose={() => setChoose(false)} fullWidth
        slotProps={{ paper: { 'aria-label': 'Выберите кафе' } }}>
        <DialogContent>
          <div className="ContainerContactsList">
            <div className="Line" />
            <List>
              {points.map((point) => (
                <ListItem key={point.addr} style={{ background: addr === point.addr ? 'rgba(0,0,0,.05)' : undefined }}>
                  <button type="button" className="containerDiv" onClick={() => { setChoose(false); onSelect(point); }}>
                    <span className="spanFirst">{point.addr}</span>
                    <span className="spanLast">{point.raion}</span>
                  </button>
                </ListItem>
              ))}
            </List>
          </div>
        </DialogContent>
      </Dialog>
      <div className="ContactsInfo"><Typography component="span">Работаем ежедневно с 10:00 до 21:30</Typography></div>
      <div className="ContactsInfo" style={{ marginBottom: '2.5641025641026vw' }}>
        <Typography component="span">Позвонить и заказать:</Typography>
      </div>
      <a className="ContactsPhone" href={'tel:' + phone.replace(/\D/g, '')}><span>{phone}</span></a>
      <div className="ContactsLine" />
      {toggle}
    </div>
  );

  return (
    <div className="Contact">
      {heading}
      <ContactCity city={city} mobile={false} onCityChange={onCityChange} />
      <div className="listAddrPoint">
        <Typography variant="h5" component="h2">Адреса кафе:</Typography>
        <List>
          {points.map((point) => (
            <ListItemButton key={point.addr} disableRipple onClick={() => onSelect(point)} aria-pressed={selected === point}>
              <MapPointIcon />
              <ListItemText disableTypography primary={<Typography style={{ color: selected === point ? '#DD1A32' : undefined }}>{point.addr}</Typography>} />
            </ListItemButton>
          ))}
        </List>
        <Divider />
      </div>
      <div className="listInfo">
        <Typography variant="h5" component="span">Телефон для заказа</Typography>
        <Typography variant="h5" component="h2">{phone}</Typography>
        <Typography variant="h5" component="span">Работаем ежедневно</Typography>
        <Typography variant="h5" component="h2">10:00 - 21:30</Typography>
        <Divider />
      </div>
      {toggle}
    </div>
  );
}
