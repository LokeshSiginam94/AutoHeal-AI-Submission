import React, { useState } from "react";
import {
  View,
  StyleSheet,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";

import AppText from "../common/AppText";

import { useResponsive } from "../../hooks/useResponsive";

import {
  colors,
  spacing,
  radius,
} from "../../theme";

type IconName = React.ComponentProps<
  typeof Ionicons
>["name"];

interface TrustFeature {
  id: string;
  icon: IconName;
  title: string;
  description: string;
}

const TRUST_FEATURES: TrustFeature[] = [
  {
    id: "recovery",
    icon: "pulse-outline",
    title: "Intelligent Recovery",
    description: "Designed to detect and resolve workflow failures.",
  },
  {
    id: "payment",
    icon: "shield-checkmark-outline",
    title: "Payment Protection",
    description: "Designed to prevent duplicate charges.",
  },
  {
    id: "tracking",
    icon: "location-outline",
    title: "Transparent Tracking",
    description: "Stay informed throughout your order journey.",
  },
  {
    id: "passport",
    icon: "document-text-outline",
    title: "Recovery Passport",
    description: "Understand what happened and how it was resolved.",
  },
];

export default function TrustBar() {
  const { width, isMobile } = useResponsive();

  const [containerWidth, setContainerWidth] =
    useState(0);

  const columns = width >= 1024 ? 4 : 2;

  const gap = isMobile
    ? spacing.md
    : spacing.xl;

  const itemWidth = Math.max(
    0,
    (
      containerWidth -
      gap * (columns - 1)
    ) / columns
  );

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.grid,
          { gap },
        ]}
        onLayout={(event) => {
          setContainerWidth(
            event.nativeEvent.layout.width
          );
        }}
      >
        {containerWidth > 0 &&
          TRUST_FEATURES.map((feature) => (
            <View
              key={feature.id}
              style={[
                styles.feature,
                { width: itemWidth },
                isMobile && styles.mobileFeature,
              ]}
            >
              <View style={styles.iconContainer}>
                <Ionicons
                  name={feature.icon}
                  size={25}
                  color={colors.brand.secondary}
                />
              </View>

              <View style={styles.content}>
                <AppText
                  variant="label"
                  style={styles.title}
                >
                  {feature.title}
                </AppText>

                <AppText
                  variant="bodySmall"
                  muted
                  style={styles.description}
                >
                  {feature.description}
                </AppText>
              </View>
            </View>
          ))}
      </View>

      <View style={styles.divider} />

      <View style={styles.footer}>
        <View style={styles.statusDot} />

        <AppText
          variant="caption"
          color={colors.brand.secondary}
        >
          POWERED BY AUTOHEAL AI
        </AppText>

        <View style={styles.footerSeparator} />

        <AppText variant="caption" muted>
          Reliability built into every journey
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    backgroundColor: "#F3F8F5",
    borderWidth: 1,
    borderColor: "#DCEAE2",
    borderRadius: radius["2xl"],
    padding: spacing.xl,
    gap: spacing.xl,
  },

  grid: {
    width: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "stretch",
  },

  feature: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
  },

  mobileFeature: {
    flexDirection: "column",
    gap: spacing.sm,
  },

  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: radius.lg,
    backgroundColor: "#E0EEE5",
    alignItems: "center",
    justifyContent: "center",
  },

  content: {
    flex: 1,
    gap: spacing.xs,
  },

  title: {
    fontSize: 14,
    lineHeight: 20,
  },

  description: {
    fontSize: 12,
    lineHeight: 19,
  },

  divider: {
    height: 1,
    backgroundColor: "#DCEAE2",
  },

  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: spacing.sm,
  },

  statusDot: {
    width: 7,
    height: 7,
    borderRadius: radius.full,
    backgroundColor: "#176B60",
  },

  footerSeparator: {
    width: 3,
    height: 3,
    borderRadius: radius.full,
    backgroundColor: colors.text.muted,
  },
});

export { TrustBar };