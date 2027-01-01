import { BREAKPOINTS as bounds } from '../breakpoints';

export const breakpointValues = {
  xs: 0,
  sm: bounds.tabletMin,
  md: bounds.desktopMin,
  lg: 1200,
  xl: 1536,
} as const;

export const viewportRanges = {
  compact: { min: bounds.mobileMin, max: breakpointValues.sm - 1 },
  regular: { min: breakpointValues.sm, max: breakpointValues.md - 1 },
  expanded: { min: breakpointValues.md },
} as const;

export const BREAKPOINTS = {
  compactMin: viewportRanges.compact.min,
  compactMax: viewportRanges.compact.max,
  regularMin: viewportRanges.regular.min,
  regularMax: viewportRanges.regular.max,
  expandedMin: viewportRanges.expanded.min,
} as const;

export type ViewportMode = keyof typeof viewportRanges;

export function getViewportMode(width: number): ViewportMode {
  const safeWidth = Number(width) || 0;

  if (safeWidth >= BREAKPOINTS.expandedMin) {
    return 'expanded';
  }

  if (safeWidth >= BREAKPOINTS.regularMin) {
    return 'regular';
  }

  return 'compact';
}
