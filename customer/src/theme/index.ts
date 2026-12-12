import { colors } from "./colors";
import { typography, fontFamily, fontSize } from "./typography";
import {
  spacing,
  radius,
  breakpoints,
  layout,
  zIndex,
  animation,
} from "./spacing";

export const shadows = {
  none: {
    shadowColor: "transparent",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },

  sm: {
    shadowColor: colors.brand.dark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },

  md: {
    shadowColor: colors.brand.dark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },

  lg: {
    shadowColor: colors.brand.dark,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 6,
  },

  xl: {
    shadowColor: colors.brand.dark,
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.16,
    shadowRadius: 40,
    elevation: 10,
  },
} as const;

export const gradients = {
  brand: ["#122339", "#176B60"],
  hero: ["#0B1829", "#122339", "#176B60"],
  accent: ["#C8F169", "#A8DB45"],
  recovery: ["#176B60", "#16845B"],
  surface: ["#FFFFFF", "#F7F8FA"],
} as const;

export const theme = {
  colors,
  typography,
  fontFamily,
  fontSize,
  spacing,
  radius,
  breakpoints,
  layout,
  zIndex,
  animation,
  shadows,
  gradients,
} as const;

export {
  colors,
  typography,
  fontFamily,
  fontSize,
  spacing,
  radius,
  breakpoints,
  layout,
  zIndex,
  animation,
};

export type Theme = typeof theme;

export type { ColorPalette } from "./colors";
export type { TypographyVariant } from "./typography";
export type {
  SpacingKey,
  RadiusKey,
  BreakpointKey,
} from "./spacing";

export default theme;