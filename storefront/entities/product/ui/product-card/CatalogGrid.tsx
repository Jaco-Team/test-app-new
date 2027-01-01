import type { CSSProperties, ReactNode } from 'react';
import { Grid } from '@/storefront/shared/ui/PageMaterial';

interface CatalogGridProps {
  mobile: boolean;
  children: ReactNode;
  className?: string;
  title?: string;
  id?: string;
  name?: string;
  first?: boolean;
  last?: boolean;
  style?: CSSProperties;
}

export function CatalogGrid({
  mobile,
  children,
  title,
  first,
  last,
  className = '',
  ...anchor
}: CatalogGridProps) {
  const classes = mobile
    ? ['ContainerCardItemMobile']
    : [
        'ContainerCardItemPC',
        first && 'ContainerCardItemPC--first',
        last && 'ContainerCardItemPC--last',
      ];
  return (
    <Grid
      container
      {...anchor}
      className={[...classes, className].filter(Boolean).join(' ')}
    >
      {title && (
        <h2
          className={`HomeCategoryTitle HomeCategoryTitle--${mobile ? 'mobile' : 'desktop'}`}
        >
          {title}
        </h2>
      )}
      {children}
    </Grid>
  );
}
