import { useEffect, useRef, type ReactNode } from 'react';

interface Category {
  id: string;
  label: string;
  wide: boolean;
}

interface CategoryRowProps<T extends Category> {
  items: T[];
  current?: string;
  label: 'Меню' | 'Подкатегории';
  id?: string;
  children?: ReactNode;
  renderLink?: (
    item: T,
    props: { className: string; 'data-wide': boolean; children: ReactNode }
  ) => ReactNode;
  onChoose?: (category: T) => void;
}

export function CategoryRow<T extends Category>({
  items,
  current,
  onChoose,
  renderLink,
  label,
  children,
  id,
}: CategoryRowProps<T>) {
  const row = useRef<HTMLDivElement>(null);
  const primary = label === 'Меню';

  useEffect(() => {
    const container = row.current;
    const active = container?.querySelector<HTMLElement>('.active');
    if (primary || !active || !container) return;
    const x =
      active.getBoundingClientRect().left -
      container.getBoundingClientRect().left;
    container.scrollLeft += x + active.offsetWidth - 150;
  }, [current, primary, items.length]);

  return (
    <div
      id={id}
      className={primary ? 'menuCat' : 'menuCatDop'}
      role="group"
      aria-label={label}
      ref={row}
    >
      {items.map((category) => {
        const active = current === category.id;
        const props = {
          className: (primary ? 'Cat' : 'CatDop') + (active ? ' active' : ''),
          'data-wide': category.wide,
          children: <span>{category.label}</span>,
        };
        return renderLink ? (
          renderLink(category, props)
        ) : (
          <button
            key={category.id}
            type="button"
            {...props}
            aria-current={active ? 'location' : undefined}
            onClick={() => onChoose?.(category)}
          />
        );
      })}
      {children}
    </div>
  );
}
