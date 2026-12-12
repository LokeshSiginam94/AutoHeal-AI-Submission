export const colors = {
  brand: {
    primary: "#122339",
    secondary: "#176B60",
    accent: "#C8F169",
    dark: "#0B1829",
    light: "#EAF5EF",
  },

  background: {
    primary: "#FFFFFF",
    secondary: "#F7F8FA",
    tertiary: "#EDF1F5",
    dark: "#122339",
    cream: "#F8F6F0",
  },

  text: {
    primary: "#122339",
    secondary: "#526174",
    muted: "#718096",
    inverse: "#FFFFFF",
    disabled: "#A0AEC0",
    link: "#176B60",
  },

  border: {
    light: "#E8ECF0",
    default: "#D8DFE7",
    dark: "#A9B5C3",
    focus: "#176B60",
  },

  status: {
    success: "#16845B",
    successLight: "#E8F7EF",

    warning: "#B7791F",
    warningLight: "#FFF5DB",

    error: "#C53030",
    errorLight: "#FDECEC",

    info: "#2563EB",
    infoLight: "#EAF1FF",
  },

  recovery: {
    healthy: "#16845B",
    detecting: "#D97706",
    diagnosing: "#7C3AED",
    planning: "#6366F1",
    healing: "#2563EB",
    verifying: "#0891B2",
    recovered: "#059669",
    failed: "#DC2626",
    paused: "#64748B",
  },

  commerce: {
    price: "#122339",
    originalPrice: "#718096",
    discount: "#C2410C",
    rating: "#D97706",
    wishlist: "#E11D48",
    available: "#16845B",
    unavailable: "#C53030",
  },

  interactive: {
    hover: "#F0F4F7",
    pressed: "#E2E8F0",
    selected: "#EAF5EF",
    disabled: "#E5E7EB",
  },

  neutral: {
    white: "#FFFFFF",
    black: "#000000",
    transparent: "transparent",
    overlay: "rgba(11, 24, 41, 0.55)",
    shadow: "rgba(18, 35, 57, 0.10)",
  },
} as const;

export type ColorPalette = typeof colors;

export default colors;