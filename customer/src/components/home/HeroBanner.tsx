import React from "react";
import {
  View,
  StyleSheet,
} from "react-native";

import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

import AppText from "../common/AppText";
import Button from "../common/Button";

import { useResponsive } from "../../hooks/useResponsive";

import {
  colors,
  spacing,
  radius,
} from "../../theme";

interface HeroBannerProps {
  onShopNow: () => void;
  onLearnMore: () => void;
}

export default function HeroBanner({
  onShopNow,
  onLearnMore,
}: HeroBannerProps) {
  const { isMobile, width } = useResponsive();

  const stacked = width < 900;

  return (
    <View
      style={[
        styles.container,
        stacked && styles.stacked,
      ]}
    >
      <LinearGradient
        colors={["#122339", "#153B40", "#176B60"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          styles.content,
          stacked && styles.stackedContent,
        ]}
      >
        <View style={styles.eyebrow}>
          <View style={styles.liveDot} />

          <AppText
            variant="overline"
            color="#C8F169"
          >
            A BETTER WAY TO SHOP
          </AppText>
        </View>

        <AppText
          variant="display"
          color="#FFFFFF"
          accessibilityRole="header"
          style={[
            styles.headline,
            isMobile && styles.mobileHeadline,
          ]}
        >
          Good things.
          {"\n"}
          <AppText
            variant="display"
            color="#C8F169"
            style={[
              styles.headline,
              isMobile && styles.mobileHeadline,
            ]}
          >
            Zero worries.
          </AppText>
        </AppText>

        <AppText
          variant="bodyLarge"
          color="#D5E4E1"
          style={styles.description}
        >
          Discover everyday essentials with intelligent
          recovery designed to keep your shopping journey
          moving, even when things go wrong.
        </AppText>

        <View style={styles.actions}>
          <Button
            title="Explore collection"
            variant="primary"
            size="lg"
            onPress={onShopNow}
            style={styles.shopButton}
            rightIcon={
              <Ionicons
                name="arrow-forward"
                size={20}
                color="#FFFFFF"
              />
            }
          />

          <Button
            title="How it works"
            variant="outline"
            size="lg"
            onPress={onLearnMore}
            style={styles.learnButton}
          />
        </View>

        <View style={styles.trustRow}>
          <Ionicons
            name="shield-checkmark-outline"
            size={20}
            color="#C8F169"
          />

          <AppText
            variant="bodySmall"
            color="#D5E4E1"
          >
            Designed for resilient shopping
          </AppText>
        </View>
      </LinearGradient>

      <View
        style={[
          styles.visual,
          stacked && styles.stackedVisual,
        ]}
      >
        <Image
          source={{
            uri: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1400&q=90",
          }}
          style={styles.heroImage}
          contentFit="cover"
          transition={300}
          accessibilityLabel="Premium wireless headphones"
        />

        <View style={styles.collectionLabel}>
          <AppText
            variant="overline"
            color="#122339"
          >
            THE EVERYDAY EDIT
          </AppText>

          <AppText
            variant="bodySmall"
            color="#526174"
          >
            Discover your next favourite
          </AppText>
        </View>

        <View style={styles.protectionCard}>
          <View style={styles.protectionIcon}>
            <Ionicons
              name="shield-checkmark"
              size={25}
              color="#176B60"
            />
          </View>

          <View style={styles.protectionText}>
            <AppText variant="label">
              AutoHeal Protection
            </AppText>

            <AppText variant="caption" muted>
              Intelligent workflow recovery
            </AppText>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    flexDirection: "row",
    minHeight: 490,
    borderRadius: radius["3xl"],
    overflow: "hidden",
    backgroundColor: "#122339",
  },

  stacked: {
    flexDirection: "column",
  },

  content: {
    flex: 1.1,
    padding: spacing["4xl"],
    justifyContent: "center",
    gap: spacing.xl,
  },

  stackedContent: {
    flex: 0,
    padding: spacing.xl,
    paddingVertical: spacing["3xl"],
  },

  eyebrow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },

  liveDot: {
    width: 9,
    height: 9,
    borderRadius: radius.full,
    backgroundColor: "#C8F169",
  },

  headline: {
    fontSize: 58,
    lineHeight: 66,
    letterSpacing: -2.5,
  },

  mobileHeadline: {
    fontSize: 40,
    lineHeight: 48,
    letterSpacing: -1.5,
  },

  description: {
    maxWidth: 460,
    lineHeight: 27,
  },

  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
    marginTop: spacing.sm,
  },

  shopButton: {
    backgroundColor: "#176B60",
    borderColor: "#C8F169",
    borderWidth: 1,
  },

  learnButton: {
    backgroundColor: "#FFFFFF",
    borderColor: "#FFFFFF",
  },

  trustRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    flexWrap: "wrap",
    marginTop: spacing.sm,
  },

  visual: {
    flex: 1,
    minHeight: 490,
    position: "relative",
    backgroundColor: "#EBCB55",
  },

  stackedVisual: {
    flex: 0,
    minHeight: 340,
  },

  heroImage: {
    position: "absolute",
    width: "100%",
    height: "100%",
  },

  collectionLabel: {
    position: "absolute",
    top: spacing.xl,
    left: spacing.xl,
    backgroundColor: "rgba(255,255,255,0.92)",
    padding: spacing.md,
    borderRadius: radius.md,
    gap: spacing.xs,
  },

  protectionCard: {
    position: "absolute",
    bottom: spacing.xl,
    left: spacing.xl,
    right: spacing.xl,
    maxWidth: 340,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.base,
    borderRadius: radius.xl,
    backgroundColor: colors.background.primary,
    borderWidth: 1,
    borderColor: colors.border.light,
  },

  protectionIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.lg,
    backgroundColor: "#EAF5EF",
    alignItems: "center",
    justifyContent: "center",
  },

  protectionText: {
    flex: 1,
    gap: spacing.xs,
  },
});

export { HeroBanner };
export type { HeroBannerProps };