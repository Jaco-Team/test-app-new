import type { HTMLAttributes, ReactNode } from 'react';
import './SiteText.scss';

export const siteTextVariants = [
  'fontH1', 'fontH2_custom',
  'font15_300', 'font18_400', 'font20_400', 'font21_400', 'font22_400', 'font22_400_',
  'font25_400', 'font26_400', 'font30_400', 'font30_500', 'font30_700', 'font32_400',
  'font35_400', 'font35_700', 'font40_400', 'font40_500', 'font44_400', 'font44_500',
  'font50_300', 'font50_400', 'font50_500', 'font55_400',
  'font60_300', 'font60_400', 'font60_500', 'font60_600', 'font70_400', 'font70_500',
  'font75_300', 'font75_400', 'font75_700', 'font100_300', 'font110_400',
  'font120_500', 'font120_700',
] as const;

export type SiteTextVariant = typeof siteTextVariants[number];

type SiteTextProps = HTMLAttributes<HTMLElement> & {
  as?: 'span' | 'p' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'strong' | 'small' | 's' | 'em';
  variant: SiteTextVariant;
  children: ReactNode;
};

export function SiteText({ as: Tag = 'span', variant, className = '', children, ...props }: SiteTextProps) {
  return (
    <Tag {...props} className={('site-text site-text--' + variant + ' ' + className).trim()}>
      {children}
    </Tag>
  );
}
