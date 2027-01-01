import { useState } from 'react';
import { Stack, ThemeProvider, useTheme } from '@mui/material';
import {
  SwitchAuthMobile,
  SwitchAuthPC,
  SwitchBasketMobile,
  SwitchBasketPC,
  SwitchContactsMobile,
  SwitchIOS,
} from '@/storefront/shared/ui/MySwitch';
import AddressSwitch from '@/storefront/shared/ui/Switch';
import { useHomeMobileLayout } from '@/storefront/shared/lib/useHomeMobileLayout';

type ToggleProps = {
  type: 'auth' | 'cart' | 'subscription' | 'address';
  checked: boolean;
};

export function Toggle({ type, checked }: ToggleProps) {
  const [active, setActive] = useState(checked);
  const mobile = useHomeMobileLayout();
  const theme = useTheme();
  const variants = {
    auth: {
      Switch: mobile ? SwitchAuthMobile : SwitchAuthPC,
      label: 'Регистрация',
    },
    cart: {
      Switch: mobile ? SwitchBasketMobile : SwitchBasketPC,
      label: 'Самовывоз',
    },
    address: {
      Switch: mobile ? SwitchContactsMobile : AddressSwitch,
      label: 'Домофон работает',
    },
    subscription: {
      Switch: mobile ? SwitchContactsMobile : SwitchIOS,
      label: mobile
        ? 'Хочу получать рассылки с акциями, скидками и подарками'
        : 'Хочу получать рассылки с акциями и скидками',
    },
  };
  const { Switch, label } = variants[type];
  return (
    <ThemeProvider
      theme={{
        ...theme,
        components: {
          ...theme.components,
          MuiSwitch: {
            defaultProps: { slotProps: { input: { 'aria-label': label } } },
          },
        },
      }}
    >
      <Stack
        direction="row"
        sx={{ alignItems: 'center', gap: 2, maxWidth: '90vw' }}
      >
        {(type === 'subscription' || type === 'address') && (
          <span>{label}</span>
        )}
        <Switch
          checked={active}
          onClick={() => setActive((current) => !current)}
        />
      </Stack>
    </ThemeProvider>
  );
}
