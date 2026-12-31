import { Stack, type StackProps } from '@mui/material';
import { unstable_extendSxProp as extendSxProp } from '@mui/system';

// В MUI 7 Stack переносил gap, mt и прочие системные свойства в sx сам.
export default function SiteStack(props: StackProps) {
  return <Stack {...extendSxProp(props)} />;
}
