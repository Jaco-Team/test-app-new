import type { ReactNode } from 'react';
import {
  Button,
  Dialog,
  DialogContent,
  IconButton,
  MenuItem,
  SwipeableDrawer,
  TextField,
} from '@/storefront/shared/ui/PageMaterial';
import { HomeCartMobile } from '@/storefront/shared/ui/icons/cart';
import {
  IconClose,
  VectorRightMobile,
} from '@/storefront/shared/ui/icons/navigation';
import {
  EditPencilMobile,
  HomeModalAddrIcon,
  PencilModalAddrIcon,
} from '@/storefront/shared/ui/icons/profile';
import type { Address } from '@/storefront/entities/profile/model/profile';
import { ProfileSwitch } from './ProfileSwitch';

export type AddressLoadState = 'loading' | 'error' | 'ready';
type Props = {
  open?: boolean;
  mobile: boolean;
  draft: Address;
  update: (patch: Partial<Address>) => void;
  cities: string[];
  changeCity: (city: string) => void;
  openCity: () => void;
  openStreet: () => void;
  map: ReactNode;
  search: ReactNode;
  state?: AddressLoadState;
  error?: string;
  retry: () => void;
  onClose: () => void;
  onRemove: () => void;
  onSubmit: () => void;
  onVerify: () => void;
  onEntranceChange?: (
    event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => void;
};

export function AddressEditor({
  open = true,
  mobile,
  draft,
  update,
  cities,
  changeCity,
  openCity,
  openStreet,
  map,
  search,
  state = 'ready',
  error,
  retry,
  onClose,
  onRemove,
  onSubmit,
  onVerify,
  onEntranceChange,
}: Props) {
  const title = draft.id ? 'Изменить адрес' : 'Новый адрес';
  const variant = mobile ? 'outlined' : 'standard';
  function toggle(key: 'main' | 'intercom', label: string) {
    return (
      <div className={mobile ? 'address_main' : 'chooseMain'}>
        <div className={mobile ? 'divGroup' : undefined}>
          <span>{label}</span>
          {key === 'main' &&
            (mobile ? (
              <div className="circleDiv">
                <HomeCartMobile />
              </div>
            ) : (
              <div>
                <HomeModalAddrIcon />
              </div>
            ))}
        </div>
        <ProfileSwitch
          address
          label={label}
          mobile={mobile}
          checked={draft[key]}
          onClick={() => update({ [key]: !draft[key] })}
        />
      </div>
    );
  }

  const mapView = (
    <div className="map">
      {state === 'loading' ? (
        <p role="status">Загружаем адреса…</p>
      ) : state === 'error' ? (
        <div role="alert">
          <p>
            Не удалось загрузить адреса. Проверьте интернет и попробуйте ещё
            раз.
          </p>
          <button type="button" onClick={retry}>
            Повторить
          </button>
        </div>
      ) : (
        map
      )}
    </div>
  );
  const name = (
    <div className={mobile ? 'address_name' : 'nameAddr'}>
      <TextField
        fullWidth
        variant={variant}
        size="small"
        placeholder={mobile ? 'Дать короткое название' : 'Новый адрес'}
        autoComplete="off"
        value={draft.name}
        onChange={(event) => update({ name: event.target.value })}
        slotProps={{
          htmlInput: { 'aria-label': 'Название адреса' },
          input: { endAdornment: mobile ? undefined : <PencilModalAddrIcon /> },
        }}
      />
      {mobile && <EditPencilMobile />}
    </div>
  );
  const submit = (
    <Button
      type="submit"
      className={mobile ? 'address_button' : undefined}
      variant="contained"
      disabled={state !== 'ready'}
    >
      <span>Сохранить</span>
    </Button>
  );
  const form = (
    <form
      className={mobile ? 'addressForm' : 'form'}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (state === 'ready') onSubmit();
      }}
    >
      {mobile ? (
        <>
          <button
            type="button"
            className="address_city"
            aria-label={'Город, сейчас ' + draft.city}
            aria-haspopup="dialog"
            onClick={openCity}
          >
            <span>{draft.city}</span>
            <VectorRightMobile />
          </button>
          <button
            type="button"
            className="address_city"
            aria-haspopup="dialog"
            onClick={openStreet}
          >
            <span>{draft.street || 'Улица и номер дома'}</span>
            <VectorRightMobile />
          </button>
        </>
      ) : (
        <>
          {name}
          <div className="city">
            <TextField
              select
              size="small"
              fullWidth
              variant="standard"
              value={draft.city}
              slotProps={{
                select: {
                  SelectDisplayProps: { 'aria-label': 'Город' },
                  MenuProps: { className: 'city_menu' },
                },
              }}
              onChange={(event) => changeCity(event.target.value)}
            >
              {cities.map((city) => (
                <MenuItem key={city} value={city}>
                  {city}
                </MenuItem>
              ))}
            </TextField>
          </div>
          {search}
        </>
      )}
      {error && (
        <div className="address-error" role="alert">
          {error}
        </div>
      )}
      <div className={mobile ? 'address_dop' : 'street_dop_2'}>
        {(['entrance', 'floor', 'flat'] as const).map((key, index) => {
          const label = ['Подъезд', 'Этаж', 'Квартира'][index];
          return (
            <TextField
              key={key}
              type="number"
              variant={variant}
              size="small"
              placeholder={label}
              slotProps={{ htmlInput: { 'aria-label': label } }}
              value={draft[key]}
              onBlur={() => {
                if (key === 'entrance' && draft.street.trim()) onVerify();
              }}
              onChange={
                key === 'entrance' && onEntranceChange
                  ? onEntranceChange
                  : (event) => update({ [key]: event.target.value })
              }
            />
          );
        })}
      </div>
      <div className={mobile ? 'address_comment' : 'comment'}>
        <TextField
          fullWidth
          variant={variant}
          size="small"
          autoComplete="off"
          placeholder={mobile ? 'Комментарий' : 'Комментарий курьеру'}
          value={draft.comment}
          slotProps={{
            htmlInput: { 'aria-label': 'Комментарий курьеру', maxLength: 50 },
          }}
          onChange={(event) =>
            update({ comment: event.target.value.slice(0, 50) })
          }
        />
      </div>
      {toggle('intercom', 'Домофон работает')}
      {mobile && name}
      {toggle('main', 'Сделать главным')}
      {mobile ? submit : <div className="btnSave">{submit}</div>}
      {mobile && !!draft.id && (
        <Button
          className="address_delete"
          variant="outlined"
          aria-label="Удалить адрес"
          onClick={onRemove}
        >
          <span>Удалить</span>
        </Button>
      )}
    </form>
  );
  const close = (
    <IconButton className="closeButton" onClick={onClose} aria-label="Закрыть">
      <IconClose />
    </IconButton>
  );

  return (
    <>
      {mobile ? (
        <SwipeableDrawer
          open={open}
          anchor="bottom"
          disableSwipeToOpen
          onOpen={() => {}}
          onClose={onClose}
          id="AddressModalmodile"
          className="profile-dialog profile-address-dialog address-editor"
          slotProps={{ paper: { role: 'dialog', 'aria-label': title } }}
        >
          <div className="ContainerAddressModal">
            {close}
            {mapView}
            {form}
          </div>
        </SwipeableDrawer>
      ) : (
        <Dialog
          open={open}
          className="profile-dialog profile-address-dialog address-editor modalAddrPC"
          onClose={onClose}
          slotProps={{ paper: { 'aria-label': title } }}
        >
          <DialogContent>
            <div className="container">
              {close}
              <div className="mainGrid">
                {mapView}
                {form}
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
