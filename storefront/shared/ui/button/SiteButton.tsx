import type { ComponentPropsWithoutRef } from 'react';
import { Button } from '@/storefront/shared/ui/PageMaterial';

interface SiteButtonProps extends Omit<
  ComponentPropsWithoutRef<'button'>,
  'color'
> {
  variant?: 'primary' | 'secondary' | 'checkout' | 'text';
}

export function SiteButton({
  variant = 'primary',
  type = 'button',
  children,
  className = '',
  ...props
}: SiteButtonProps) {
  const classes = `site-button site-button--${variant} ${className}`.trim();
  if (variant === 'text')
    return (
      <button type={type} className={classes} {...props}>
        {children}
      </button>
    );
  return (
    <Button
      type={type}
      variant={variant === 'secondary' ? 'outlined' : 'contained'}
      className={classes}
      {...props}
    >
      <span>{children}</span>
    </Button>
  );
}

export { CloseButton } from './CloseButton';
