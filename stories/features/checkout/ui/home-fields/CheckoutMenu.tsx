import {
  Button,
  List,
  ListItem,
  ListItemButton,
  Menu,
  MenuItem,
  SwipeableDrawer,
  Typography,
} from '@/site/shared/ui/PageMaterial';
import { HomeBasketModalPC, HomeCartMobile } from '@/site/shared/ui/Icons';

const titles = {
  city: 'Выберите город',
  cafe: 'Выберите кафе',
  address: 'Выберите адрес',
  time: 'Дата и время',
  payment: 'Способ оплаты',
  comment: 'Сообщение курьеру',
};
export type MenuField = keyof typeof titles;
export interface Option {
  name: string;
  label?: string;
  shortName?: string;
  info?: string;
  main?: boolean;
}

interface MenuProps {
  mobile: boolean;
  anchor?: HTMLButtonElement;
  className?: string;
  field: MenuField;
  options: Option[];
  selected: string;
  onClose: () => void;
  onSelect: (name: string) => void;
  loading?: boolean;
  onRetry?: () => void;
  onComment?: (comment: string) => void;
}

// Списки из site/widgets/cart/ui/formOrder.tsx и site/widgets/cart/ui/cartMenuMobile.tsx.
export function CheckoutMenu({
  mobile,
  anchor,
  field,
  options,
  selected,
  onSelect,
  onClose,
  onComment,
  loading,
  onRetry,
  className = 'home-checkout-menu',
}: MenuProps) {
  const title = titles[field];
  const address = field === 'address';
  const message = field === 'comment';
  const status = loading ? (
    <p role="status">Загружаем список кафе…</p>
  ) : onRetry ? (
    <div role="alert" style={{ padding: 16 }}>
      <p>Не удалось загрузить список кафе.</p>
      <Button onClick={onRetry}>Повторить</Button>
    </div>
  ) : null;
  function content(option: Option) {
    return (
      <div style={{ flexDirection: 'column' }}>
        <div style={{ flexDirection: 'row' }}>
          <span>
            {option.shortName && (
              <>
                <span style={{ textTransform: 'uppercase' }}>
                  {option.shortName}
                </span>
                ,{' '}
              </>
            )}
            {option.label ?? option.name}
          </span>
          {option.main && (
            <span className="circle" aria-label="Основной адрес">
              {mobile ? (
                <HomeCartMobile />
              ) : (
                <HomeBasketModalPC fill="#000" fillOpacity="0.6" />
              )}
            </span>
          )}
        </div>
        {option.info && <span className="dopAddrInfo">{option.info}</span>}
      </div>
    );
  }
  if (!mobile) {
    return (
      <Menu
        id="basketChooseModal"
        className={className}
        open
        anchorEl={anchor}
        onClose={onClose}
        slotProps={{ list: { 'aria-label': title } }}
      >
        {status ||
          options.map((option) => (
            <MenuItem
              key={option.name}
              selected={selected === option.name}
              onClick={() => onSelect(option.name)}
            >
              {content(option)}
            </MenuItem>
          ))}
      </Menu>
    );
  }
  return (
    <SwipeableDrawer
      anchor="bottom"
      open
      disableSwipeToOpen
      onClose={onClose}
      onOpen={() => {}}
      id="cartMenuMobile"
      className={className}
      slotProps={{ paper: { role: 'dialog', 'aria-label': title } }}
    >
      <div className="ContainerCartList">
        <button
          type="button"
          className="Line"
          style={{ border: 0, padding: 0 }}
          aria-label="Закрыть"
          onClick={onClose}
        />
        <div
          className="loginHeader"
          style={{ marginBottom: message ? '7.094017vw' : '2.222222vw' }}
        >
          <Typography component="span">{title}</Typography>
        </div>
        {status ||
          (message ? (
            <div className="CartMessage">
              <textarea
                autoFocus
                aria-label={title}
                value={selected}
                onChange={(event) => onComment?.(event.target.value)}
                maxLength={80}
                rows={2}
              />
            </div>
          ) : (
            <List
              aria-label={title}
              style={{ marginBottom: address ? '5.128205vw' : '19.82906vw' }}
            >
              {options.map((option) => (
                <ListItem
                  key={option.name}
                  onClick={() => onSelect(option.name)}
                >
                  <ListItemButton
                    className="containerDiv"
                    selected={selected === option.name}
                  >
                    {field === 'cafe' ? (
                      <div className="containerSpan">
                        <span>{option.label ?? option.name}</span>
                        {option.info && <span>{option.info}</span>}
                      </div>
                    ) : (
                      content(option)
                    )}
                  </ListItemButton>
                </ListItem>
              ))}
            </List>
          ))}
        {(address || message) && (
          <Button
            className="CartButton"
            variant="contained"
            onClick={() =>
              address ? onSelect('Добавить новый адрес') : onClose()
            }
          >
            <span>{address ? 'Добавить новый' : 'Готово'}</span>
          </Button>
        )}
      </div>
    </SwipeableDrawer>
  );
}
