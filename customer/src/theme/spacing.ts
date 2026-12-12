export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  "2xl": 32,
  "3xl": 40,
  "4xl": 48,
  "5xl": 64,
  "6xl": 80,
  "7xl": 96,
  "8xl": 128,
} as const;

export const radius = {
  none: 0,
  xs: 4,
  sm: 6,
  md: 8,
  lg: 12,
  xl: 16,
  "2xl": 20,
  "3xl": 24,
  "4xl": 32,
  full: 9999,
} as const;

export const breakpoints = {
  mobile: 480,
  tablet: 768,
  laptop: 1024,
  desktop: 1280,
  wide: 1536,
} as const;

export const layout = {
  maxContentWidth: 1440,
  maxFormWidth: 480,
  maxCheckoutWidth: 1200,

  mobilePadding: 16,
  tabletPadding: 24,
  desktopPadding: 48,

  headerHeight: 80,
  mobileHeaderHeight: 64,
  announcementHeight: 36,
  bottomNavigationHeight: 68,

  minimumTouchTarget: 44,

  productGridGap: 24,
  mobileProductGridGap: 12,

  sectionGap: 80,
  mobileSectionGap: 40,
} as const;

export const zIndex = {
  base: 0,
  elevated: 10,
  sticky: 100,
  header: 200,
  dropdown: 300,
  overlay: 400,
  modal: 500,
  toast: 600,
} as const;

export const animation = {
  fast: 150,
  normal: 250,
  slow: 400,
  pageTransition: 300,
  recoveryPulse: 1200,
} as const;

export type SpacingKey = keyof typeof spacing;
export type RadiusKey = keyof typeof radius;
export type BreakpointKey = keyof typeof breakpoints;