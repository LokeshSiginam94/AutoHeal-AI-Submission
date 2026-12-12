export const fontFamily = {
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semibold: "Inter_600SemiBold",
  bold: "Inter_700Bold",
  extraBold: "Inter_800ExtraBold",
} as const;

export const fontSize = {
  xs: 11,
  sm: 12,
  base: 14,
  md: 16,
  lg: 18,
  xl: 20,
  "2xl": 24,
  "3xl": 30,
  "4xl": 36,
  "5xl": 48,
  "6xl": 60,
  "7xl": 72,
} as const;

export const typography = {
  display: {
    fontFamily: fontFamily.extraBold,
    fontSize: 60,
    lineHeight: 68,
    letterSpacing: -2.8,
  },

  hero: {
    fontFamily: fontFamily.extraBold,
    fontSize: 48,
    lineHeight: 56,
    letterSpacing: -2,
  },

  h1: {
    fontFamily: fontFamily.bold,
    fontSize: 36,
    lineHeight: 44,
    letterSpacing: -1.2,
  },

  h2: {
    fontFamily: fontFamily.bold,
    fontSize: 28,
    lineHeight: 36,
    letterSpacing: -0.8,
  },

  h3: {
    fontFamily: fontFamily.semibold,
    fontSize: 22,
    lineHeight: 30,
    letterSpacing: -0.4,
  },

  h4: {
    fontFamily: fontFamily.semibold,
    fontSize: 18,
    lineHeight: 26,
  },

  bodyLarge: {
    fontFamily: fontFamily.regular,
    fontSize: 18,
    lineHeight: 28,
  },

  body: {
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 22,
  },

  bodySmall: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
  },

  button: {
    fontFamily: fontFamily.semibold,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.1,
  },

  label: {
    fontFamily: fontFamily.medium,
    fontSize: 13,
    lineHeight: 18,
  },

  caption: {
    fontFamily: fontFamily.regular,
    fontSize: 11,
    lineHeight: 16,
  },

  price: {
    fontFamily: fontFamily.bold,
    fontSize: 24,
    lineHeight: 32,
    letterSpacing: -0.6,
  },

  overline: {
    fontFamily: fontFamily.semibold,
    fontSize: 11,
    lineHeight: 16,
    letterSpacing: 1.8,
    textTransform: "uppercase",
  },
} as const;

export type TypographyVariant = keyof typeof typography;

export default typography;