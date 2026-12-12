import React from "react";
import {
  Text,
  StyleSheet,
  type TextProps,
} from "react-native";

import {
  colors,
  typography,
  type TypographyVariant,
} from "../../theme";

interface AppTextProps extends TextProps {
  variant?: TypographyVariant;
  color?: string;
  align?: "left" | "center" | "right" | "justify";
  muted?: boolean;
  inverse?: boolean;
  selectable?: boolean;
}

export default function AppText({
  variant = "body",
  color,
  align = "left",
  muted = false,
  inverse = false,
  selectable = false,
  style,
  children,
  ...props
}: AppTextProps) {
  const textColor =
    color ??
    (inverse
      ? colors.text.inverse
      : muted
        ? colors.text.secondary
        : colors.text.primary);

  return (
    <Text
      {...props}
      selectable={selectable}
      style={[
        styles.base,
        typography[variant],
        {
          color: textColor,
          textAlign: align,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  base: {
    includeFontPadding: false,
    flexShrink: 1,
  },
});

export { AppText };
export type { AppTextProps };