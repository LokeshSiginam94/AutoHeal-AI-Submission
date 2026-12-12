import React from "react";
import {
  View,
  StyleSheet,
  type ViewProps,
} from "react-native";

import { useResponsive } from "../../hooks/useResponsive";
import { layout } from "../../theme";

interface ContainerProps extends ViewProps {
  fluid?: boolean;
  padded?: boolean;
  maxWidth?: number;
  children: React.ReactNode;
}

export default function Container({
  fluid = false,
  padded = true,
  maxWidth = layout.maxContentWidth,
  children,
  style,
  ...props
}: ContainerProps) {
  const { horizontalPadding } = useResponsive();

  return (
    <View
      {...props}
      style={[
        styles.container,
        {
          maxWidth: fluid ? undefined : maxWidth,
          paddingHorizontal: padded
            ? horizontalPadding
            : 0,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    alignSelf: "center",
  },
});

export { Container };
export type { ContainerProps };