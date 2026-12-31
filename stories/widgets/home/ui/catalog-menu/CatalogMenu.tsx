import { useEffect, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { Close, FunnelOutline } from '@/ui/Icons';
import { useHomeMobileLayout } from '@/utils/useHomeMobileLayout';
import { SwipeableDrawer } from '@mui/material';
import './CatalogMenu.scss';

interface Category {
  id: string;
  label: string;
  wide: boolean;
  parent: string;
  parentId: string;
  target: string;
}

interface CatalogMenuProps<T extends number | string> {
  categories: Category[];
  routeCategory?: string;
  onCategory?: (id: string) => void;
  filters: { id: T; name: string }[];
  value?: T;
  onChange: (value?: T) => void;
}

export function FilterButton({ selected, open, onClick }: { selected: boolean; open: boolean; onClick: () => void }) {
  return <button type="button" className={open ? 'filterSVG activeFilter' : 'filterSVG'}
    aria-label={selected ? 'Фильтры: выбрано 1' : 'Фильтры'}
    aria-haspopup="dialog" aria-expanded={open} onClick={onClick}>
    <FunnelOutline />
    {selected && <span className="filterCount"><span>1</span></span>}
  </button>;
}

function CategoryRow({ items, current, onChoose, label, children }: {
  items: Category[];
  current?: string;
  onChoose: (category: Category) => void;
  label: string;
  children?: ReactNode;
}) {
  const row = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = row.current;
    const active = container?.querySelector<HTMLButtonElement>('[aria-current]');
    if (!active || !container) return;
    const x = active.getBoundingClientRect().left - container.getBoundingClientRect().left;
    if (label === 'Подкатегории') container.scrollLeft += x + active.offsetWidth - 150;
  }, [current, label]);

  return (
    <div className={label === 'Меню' ? 'menuCat' : 'menuCatDop'} role="group" aria-label={label} ref={row}>
      {items.map((category) => (
        <button
          key={category.id}
          type="button"
          className={(label === 'Меню' ? 'Cat' : 'CatDop') + (current === category.id ? ' active' : '')}
          data-wide={category.wide}
          aria-current={current === category.id ? 'location' : undefined}
          onClick={() => onChoose(category)}
        >
          <span>{category.label}</span>
        </button>
      ))}
      {children}
    </div>
  );
}

export function CatalogMenu<T extends number | string>({
  categories, filters, value, onChange, routeCategory, onCategory,
}: CatalogMenuProps<T>) {
  const mobile = useHomeMobileLayout();
  const nav = useRef<HTMLElement>(null);
  const [active, setActive] = useState<string>();
  const [open, setOpen] = useState(false);
  const route = categories.find((item) => item.id === routeCategory || item.parentId === routeCategory);
  const current = categories.find((item) => item.id === active && (!route || route.parent === item.parent)) ?? route ?? categories[0];
  const parents = Array.from(new Set(categories.map((item) => item.parent)));
  const primary = parents.map((parent) => {
    const first = categories.find((item) => item.parent === parent)!;
    return { ...first, label: parent, id: parent };
  });
  const children = categories.filter((item) => item.parent === current?.parent);
  const selected = filters.find((filter) => filter.id === value);

  useEffect(() => {
    const menu = nav.current;
    if (!menu || !mobile) return;
    const sections = categories.map(({ id, target }) => ({ id, node: document.getElementById(target) }));
    let frame = 0;
    function update() {
      frame = 0;
      // На сайте панель остаётся под шапкой и при прокрутке до подвала.
      const start = menu.previousElementSibling?.getBoundingClientRect().bottom ?? menu.parentElement!.getBoundingClientRect().top;
      const pinned = start <= parseFloat(getComputedStyle(menu).top);
      if (pinned !== menu.classList.contains('menuCatMobile--fixed')) {
        menu.classList.toggle('menuCatMobile--fixed', pinned);
      }
      if (route && routeCategory === route.id) return;
      const first = sections[0]?.node;
      const inset = first ? parseFloat(getComputedStyle(first).scrollMarginTop) : 0;
      const marker = Math.max(menu.offsetHeight, inset) + 12;
      const passed = sections.filter(({ node }) => node && node.getBoundingClientRect().top <= marker);
      setActive(passed.at(-1)?.id);
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [categories, mobile, route, routeCategory]);

  function choose(category: Category) {
    if (onCategory) {
      onCategory(category.id === category.parent ? category.parentId : category.id);
      return;
    }
    const section = document.getElementById(category.target);
    if (!section) return;
    // У пиццы нет подкатегорий. До прокрутки нужно учесть новую высоту меню.
    flushSync(() => setActive(section.dataset.categoryId));
    section.focus({ preventScroll: true });
    section.scrollIntoView({ block: 'start' });
  }

  function apply(next?: T) {
    setOpen(false);
    onChange(next);
    if (open) nav.current?.scrollIntoView({ block: 'start' });
  }

  // Разметка filter.js общая для обеих раскладок. Вместо стора передаём выбор странице.
  const clear = selected && (
    <button type="button" className={mobile ? 'search_clear tag' : 'tag'}
      aria-label={`Сбросить фильтр ${selected.name}`} onClick={() => apply()}>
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
            <button type="button" key={id}
              className={(badge ? 'tag_' : 'tag') + (active ? ' active' : '')}
              style={badge ? { backgroundColor: id === 'new' ? '#F68D02' : '#A63DD3' } : undefined}
              aria-pressed={active} onClick={() => apply(active ? undefined : id)}>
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
    return filters.length ? <nav className="filterPC" aria-label="Фильтры">{tags}</nav> : null;
  }

  return (
    <nav ref={nav} className="menuCatMobile" aria-label="Категории меню">
      <CategoryRow items={primary} current={route || active ? current?.parent : undefined}
        onChoose={choose} label="Меню">
        {!!filters.length && (
          <FilterButton selected={!!selected} open={open} onClick={() => setOpen(true)} />
        )}
      </CategoryRow>
      {children.length > 1 && (
        <div className="menuCatDopContainer">
          <CategoryRow items={children} current={route ? current.id : active} onChoose={choose} label="Подкатегории" />
        </div>
      )}
      <SwipeableDrawer id="modalFilterMobile" className="story-catalog-filter" open={open}
        anchor="bottom" disableSwipeToOpen onOpen={() => setOpen(true)} onClose={() => setOpen(false)}
        slotProps={{ paper: { role: 'dialog', 'aria-label': 'Фильтры' } }}>
        <button type="button" className="containerLine" onClick={() => setOpen(false)} aria-label="Закрыть фильтры">
          <span className="lineModalCardMobile" />
        </button>
        <div className="filterMobile">{tags}</div>
      </SwipeableDrawer>
    </nav>
  );
}
