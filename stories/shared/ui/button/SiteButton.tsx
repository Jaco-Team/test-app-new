import type { ComponentPropsWithoutRef } from 'react';
import { Button, IconButton } from '@mui/material';
import { IconClose } from '@/ui/Icons';
import './SiteButton.scss';

interface SiteButtonProps extends Omit<ComponentPropsWithoutRef<'button'>, 'color'> {
  variant?: 'primary' | 'secondary' | 'checkout' | 'text';
}

export function SiteButton({ variant = 'primary', type = 'button', children, className = '', ...props }: SiteButtonProps) {
  const classes = `site-button site-button--${variant} ${className}`.trim();
  if (variant === 'text') return <button type={type} className={classes} {...props}>{children}</button>;
  return (
    <Button type={type} variant={variant === 'secondary' ? 'outlined' : 'contained'} className={classes} {...props}>
      <span>{children}</span>
    </Button>
  );
}

export function CloseButton({ label = 'Закрыть', onClick, className = 'closeButton' }: {
  label?: string;
  onClick: () => void;
  className?: string;
}) {
  return (
    <IconButton className={className} aria-label={label} onClick={onClick}>
      <IconClose />
    </IconButton>
  );
}
