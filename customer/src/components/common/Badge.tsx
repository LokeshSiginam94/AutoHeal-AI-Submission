import React from "react";
import {
  View,
  StyleSheet,
  type ViewStyle,
  type StyleProp,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import AppText from "./AppText";
import { colors, radius, spacing } from "../../theme";

type BadgeVariant =
  | "success"
  | "warning"
  | "error"
  | "info"
  | "neutral"
  | "brand"
  | "accent";

interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
  size?: "sm" | "md";
  dot?: boolean;
  icon?: React.ComponentProps<typeof Ionicons>["name"];
  style?: StyleProp<ViewStyle>;
}

const variants = {
  success: {
    background: colors.status.successLight,
    foreground: colors.status.success,
  },

  warning: {
    background: colors.status.warningLight,
    foreground: colors.status.warning,
  },

  error: {
    background: colors.status.errorLight,
    foreground: colors.status.error,
  },

  info: {
    background: colors.status.infoLight,
    foreground: colors.status.info,
  },

  neutral: {
    background: colors.background.tertiary,
    foreground: colors.text.secondary,
  },

  brand: {
    background: colors.brand.light,
    foreground: colors.brand.secondary,
  },

  accent: {
    background: colors.brand.accent,
    foreground: colors.brand.primary,
  },
} as const;

export default function Badge({
  label,
  variant = "neutral",
  size = "sm",
  dot = false,
  icon,
  style,
}: BadgeProps) {
  const palette = variants[variant];
  const isSmall = size === "sm";

  return (
    <View
      accessible
      accessibilityLabel={label}
      style={[
        styles.container,
        {
          backgroundColor: palette.background,
          paddingHorizontal: isSmall ? 8 : 12,
          paddingVertical: isSmall ? 4 : 6,
        },
        style,
      ]}
    >
      {dot && (
        <View
          style={[
            styles.dot,
            {
              backgroundColor: palette.foreground,
            },
          ]}
        />
      )}

      {icon && (
        <Ionicons
          name={icon}
          size={isSmall ? 12 : 15}
          color={palette.foreground}
        />
      )}

      <AppText
        variant="label"
        color={palette.foreground}
        style={{
          fontSize: isSmall ? 11 : 13,
          lineHeight: isSmall ? 16 : 18,
        }}
      >
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-start",
    borderRadius: radius.full,
    gap: spacing.xs,
  },

  dot: {
    width: 7,
    height: 7,
    borderRadius: radius.full,
  },
});

export { Badge };
export type { BadgeProps, BadgeVariant };