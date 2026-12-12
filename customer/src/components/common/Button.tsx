import React from "react";
import {
  Pressable,
  ActivityIndicator,
  StyleSheet,
  View,
  type PressableProps,
} from "react-native";

import AppText from "./AppText";
import { colors, radius, spacing } from "../../theme";

interface ButtonProps extends Omit<PressableProps, "children"> {
  title: string;
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const variants = {
  primary: {
    background: colors.brand.primary,
    text: colors.neutral.white,
    border: colors.brand.primary,
  },
  secondary: {
    background: colors.brand.accent,
    text: colors.brand.primary,
    border: colors.brand.accent,
  },
  outline: {
    background: "transparent",
    text: colors.brand.primary,
    border: colors.border.default,
  },
  ghost: {
    background: "transparent",
    text: colors.brand.secondary,
    border: "transparent",
  },
  danger: {
    background: colors.status.error,
    text: colors.neutral.white,
    border: colors.status.error,
  },
} as const;

const sizes = {
  sm: {
    minHeight: 44,
    paddingHorizontal: 14,
    fontSize: 12,
  },
  md: {
    minHeight: 48,
    paddingHorizontal: 20,
    fontSize: 14,
  },
  lg: {
    minHeight: 56,
    paddingHorizontal: 28,
    fontSize: 16,
  },
} as const;

export default function Button({
  title,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  fullWidth = false,
  leftIcon,
  rightIcon,
  style,
  ...props
}: ButtonProps) {
  const palette = variants[variant];
  const dimensions = sizes[size];
  const isDisabled = disabled || loading;

  return (
    <Pressable
      {...props}
      accessibilityRole="button"
      accessibilityLabel={props.accessibilityLabel ?? title}
      accessibilityState={{
        disabled: isDisabled,
        busy: loading,
      }}
      disabled={isDisabled}
      style={(state) => [
        styles.button,
        {
          backgroundColor: palette.background,
          borderColor: palette.border,
          minHeight: dimensions.minHeight,
          paddingHorizontal: dimensions.paddingHorizontal,
          alignSelf: fullWidth ? "stretch" : "flex-start",
        },
        state.pressed && styles.pressed,
        isDisabled && styles.disabled,
        typeof style === "function" ? style(state) : style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={palette.text}
        />
      ) : (
        <View style={styles.content}>
          {leftIcon}

          <AppText
            variant="button"
            color={palette.text}
            align="center"
            style={{ fontSize: dimensions.fontSize }}
          >
            {title}
          </AppText>

          {rightIcon}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    borderWidth: 1,
    borderRadius: radius.lg,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: spacing.md,
  },

  content: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },

  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },

  disabled: {
    opacity: 0.5,
  },
});

export { Button };
export type { ButtonProps };