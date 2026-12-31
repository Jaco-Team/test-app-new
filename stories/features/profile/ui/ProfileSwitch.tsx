import { ThemeProvider, useTheme } from '@/site/shared/ui/PageMaterial';
import { SwitchIOS, SwitchContactsMobile } from '@/site/shared/ui/MySwitch';
import AddressSwitch from '@/site/shared/ui/Switch';

// Задаём доступное имя вложенному MuiSwitch через тему.
export function ProfileSwitch({
  mobile,
  address,
  label,
  checked,
  onClick,
}: {
  mobile: boolean;
  address?: boolean;
  label: string;
  checked: boolean;
  onClick: () => void;
}) {
  const theme = useTheme();
  const Toggle = mobile
    ? SwitchContactsMobile
    : address
      ? AddressSwitch
      : SwitchIOS;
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
      <Toggle checked={checked} onClick={onClick} />
    </ThemeProvider>
  );
}
