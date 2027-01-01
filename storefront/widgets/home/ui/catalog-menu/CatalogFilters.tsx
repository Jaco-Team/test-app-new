import { badgeColors } from '@/storefront/shared/ui/palette/badges';
import { Close, FunnelOutline } from '@/storefront/shared/ui/icons/catalog';
import { SwipeableDrawer } from '@/storefront/shared/ui/PageMaterial';

export function FilterButton({
  selected,
  open,
  onClick,
}: {
  selected: boolean | number;
  open: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={open ? 'filterSVG activeFilter' : 'filterSVG'}
      aria-label={selected ? `Фильтры: выбрано ${Number(selected)}` : 'Фильтры'}
      aria-haspopup="dialog"
      aria-expanded={open}
      onClick={onClick}
    >
      <FunnelOutline />
      {!!selected && (
        <span className="filterCount">
          <span>{Number(selected)}</span>
        </span>
      )}
    </button>
  );
}

interface CatalogFiltersProps<T extends number | string> {
  filters: { id: T; name: string }[];
  value?: T;
  id?: string;
  mobile: boolean;
  open: boolean;
  showClear?: boolean;
  drawerClassName?: string;
  onOpen: () => void;
  onClose: () => void;
  onChange: (value?: T) => void;
  onReset?: () => void;
}

export function CatalogFilters<T extends number | string>({
  filters,
  value,
  mobile,
  open,
  onOpen,
  onClose,
  onChange: apply,
  onReset,
  showClear = value !== undefined,
  id,
  drawerClassName,
}: CatalogFiltersProps<T>) {
  const selected = filters.find((filter) => filter.id === value);
  const clear = showClear && (
    <button
      type="button"
      className={mobile ? 'search_clear tag' : 'tag'}
      aria-label={`Сбросить фильтр${selected ? ' ' + selected.name : ''}`}
      onClick={() => (onReset ? onReset() : apply())}
    >
      <span>Очистить</span>
    </button>
  );
  const tags = (
    <div className="filterTag filterTag--full">
      <div className={mobile ? 'tags' : 'filterTagItems'}>
        {filters.map(({ id, name }) => {
          const badge = id === 'new' || id === 'hit';
          const active = id === value;
          return (
            <button
              type="button"
              key={id}
              className={(badge ? 'tag_' : 'tag') + (active ? ' active' : '')}
              style={
                badge
                  ? {
                      backgroundColor:
                        id === 'new' ? badgeColors.new : badgeColors.hit,
                    }
                  : undefined
              }
              aria-pressed={active}
              onClick={() => apply(active ? undefined : id)}
            >
              <span>{name}</span>
              {active && !badge && <Close />}
            </button>
          );
        })}
        {mobile && clear}
      </div>
      {!mobile && <div className="search_clear">{clear}</div>}
    </div>
  );

  if (!mobile) {
    return filters.length || showClear ? (
      <nav id={id} className="filterPC" aria-label="Фильтры">
        {tags}
      </nav>
    ) : null;
  }

  return (
    <SwipeableDrawer
      id="modalFilterMobile"
      className={drawerClassName}
      open={open}
      anchor="bottom"
      disableSwipeToOpen
      onOpen={() => onOpen()}
      onClose={() => onClose()}
      slotProps={{ paper: { role: 'dialog', 'aria-label': 'Фильтры' } }}
    >
      <button
        type="button"
        className="containerLine"
        onClick={() => onClose()}
        aria-label="Закрыть фильтры"
      >
        <span className="lineModalCardMobile" />
      </button>
      <div className="filterMobile">{tags}</div>
    </SwipeableDrawer>
  );
}
