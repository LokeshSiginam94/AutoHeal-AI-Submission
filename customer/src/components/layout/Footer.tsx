import React from "react";
import {
  View,
  Pressable,
  StyleSheet,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";

import Logo from "../common/Logo";
import AppText from "../common/AppText";
import Container from "./Container";

import { useResponsive } from "../../hooks/useResponsive";

import {
  spacing,
  radius,
} from "../../theme";

import type { HeaderDestination } from "./Header";

export type FooterDestination =
  | HeaderDestination
  | "about"
  | "contact"
  | "privacy"
  | "terms"
  | "shipping"
  | "returns"
  | "help";

interface FooterProps {
  onNavigate: (destination: FooterDestination) => void;
}

interface FooterLink {
  label: string;
  destination: FooterDestination;
}

interface FooterGroup {
  title: string;
  links: FooterLink[];
}

const FOOTER_GROUPS: FooterGroup[] = [
  {
    title: "Explore",
    links: [
      { label: "Shop all products", destination: "shop" },
      { label: "Categories", destination: "categories" },
      { label: "My wishlist", destination: "wishlist" },
      { label: "My account", destination: "profile" },
    ],
  },
  {
    title: "Customer care",
    links: [
      { label: "Track my order", destination: "orders" },
      { label: "Help centre", destination: "help" },
      { label: "Shipping information", destination: "shipping" },
      { label: "Returns & refunds", destination: "returns" },
    ],
  },
  {
    title: "Discover AutoHeal",
    links: [
      { label: "About us", destination: "about" },
      { label: "AutoHeal Protection", destination: "recovery" },
      { label: "Recovery Passport", destination: "recovery" },
      { label: "Contact us", destination: "contact" },
    ],
  },
];

export default function Footer({
  onNavigate,
}: FooterProps) {
  const { isMobile, width } = useResponsive();

  const stacked = width < 1024;

  return (
    <View style={styles.footer}>
      <Container>
        <View
          style={[
            styles.mainContent,
            stacked && styles.stackedContent,
          ]}
        >
          <View
            style={[
              styles.brandSection,
              stacked && styles.stackedBrand,
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="AutoHeal Shop home"
              onPress={() => onNavigate("home")}
            >
              <Logo variant="dark" />
            </Pressable>

            <AppText
              variant="body"
              color="#B8C7D6"
              style={styles.brandDescription}
            >
              Thoughtfully selected products.
              Intelligent workflow recovery.
              A shopping experience designed
              around your peace of mind.
            </AppText>

            <View style={styles.protectionBadge}>
              <Ionicons
                name="shield-checkmark"
                size={20}
                color="#C8F169"
              />

              <AppText
                variant="label"
                color="#C8F169"
              >
                Powered by AutoHeal AI
              </AppText>
            </View>
          </View>

          <View
            style={[
              styles.linkGroups,
              stacked && styles.stackedGroups,
            ]}
          >
            {FOOTER_GROUPS.map((group) => (
              <View
                key={group.title}
                style={[
                  styles.linkGroup,
                  isMobile && styles.mobileLinkGroup,
                ]}
              >
                <AppText
                  variant="h4"
                  color="#FFFFFF"
                >
                  {group.title}
                </AppText>

                <View style={styles.links}>
                  {group.links.map((link) => (
                    <Pressable
                      key={link.label}
                      accessibilityRole="button"
                      onPress={() =>
                        onNavigate(link.destination)
                      }
                      style={({ pressed }) => [
                        styles.link,
                        pressed && styles.pressed,
                      ]}
                    >
                      <AppText
                        variant="bodySmall"
                        color="#B8C7D6"
                      >
                        {link.label}
                      </AppText>
                    </Pressable>
                  ))}
                </View>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.divider} />

        <View
          style={[
            styles.reliabilityRow,
            isMobile && styles.mobileReliabilityRow,
          ]}
        >
          <View style={styles.reliabilityItem}>
            <Ionicons
              name="lock-closed-outline"
              size={21}
              color="#C8F169"
            />

            <AppText
              variant="bodySmall"
              color="#D5E4E1"
            >
              Secure checkout design
            </AppText>
          </View>

          <View style={styles.reliabilityItem}>
            <Ionicons
              name="pulse-outline"
              size={21}
              color="#C8F169"
            />

            <AppText
              variant="bodySmall"
              color="#D5E4E1"
            >
              Intelligent recovery
            </AppText>
          </View>

          <View style={styles.reliabilityItem}>
            <Ionicons
              name="document-text-outline"
              size={21}
              color="#C8F169"
            />

            <AppText
              variant="bodySmall"
              color="#D5E4E1"
            >
              Transparent recovery records
            </AppText>
          </View>
        </View>

        <View style={styles.divider} />

        <View
          style={[
            styles.bottomRow,
            isMobile && styles.mobileBottomRow,
          ]}
        >
          <AppText
            variant="caption"
            color="#A9B8C9"
          >
            © {new Date().getFullYear()} AutoHeal Shop.
            All rights reserved.
          </AppText>

          <View style={styles.legalLinks}>
            <Pressable
              accessibilityRole="button"
              onPress={() => onNavigate("privacy")}
            >
              <AppText
                variant="caption"
                color="#B8C7D6"
              >
                Privacy Policy
              </AppText>
            </Pressable>

            <View style={styles.separator} />

            <Pressable
              accessibilityRole="button"
              onPress={() => onNavigate("terms")}
            >
              <AppText
                variant="caption"
                color="#B8C7D6"
              >
                Terms of Service
              </AppText>
            </Pressable>
          </View>

          <View style={styles.demoBadge}>
            <View style={styles.demoDot} />

            <AppText
              variant="caption"
              color="#C8F169"
            >
              Hackathon Prototype
            </AppText>
          </View>
        </View>
      </Container>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    width: "100%",
    backgroundColor: "#0B1829",
    paddingTop: spacing["4xl"],
    paddingBottom: spacing.xl,
  },

  mainContent: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing["4xl"],
    paddingBottom: spacing["3xl"],
  },

  stackedContent: {
    flexDirection: "column",
    gap: spacing["3xl"],
  },

  brandSection: {
    width: 280,
    gap: spacing.lg,
  },

  stackedBrand: {
    width: "100%",
    maxWidth: 480,
  },

  brandDescription: {
    lineHeight: 24,
  },

  protectionBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: "rgba(200,241,105,0.08)",
    borderWidth: 1,
    borderColor: "rgba(200,241,105,0.18)",
    borderRadius: radius.lg,
  },

  linkGroups: {
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: spacing.xl,
  },

  stackedGroups: {
    width: "100%",
    flex: 0,
  },

  linkGroup: {
    flex: 1,
    minWidth: 145,
    gap: spacing.lg,
  },

  mobileLinkGroup: {
    flexBasis: "42%",
    flexGrow: 1,
  },

  links: {
    gap: spacing.md,
  },

  link: {
    alignSelf: "flex-start",
    paddingVertical: 3,
  },

  pressed: {
    opacity: 0.6,
  },

  divider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.10)",
  },

  reliabilityRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: spacing.xl,
    paddingVertical: spacing.xl,
  },

  mobileReliabilityRow: {
    flexDirection: "column",
    alignItems: "flex-start",
    gap: spacing.base,
  },

  reliabilityItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },

  bottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: spacing.base,
    paddingTop: spacing.xl,
  },

  mobileBottomRow: {
    flexDirection: "column",
    alignItems: "flex-start",
  },

  legalLinks: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },

  separator: {
    width: 3,
    height: 3,
    borderRadius: radius.full,
    backgroundColor: "#718096",
  },

  demoBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    backgroundColor: "rgba(200,241,105,0.08)",
  },

  demoDot: {
    width: 7,
    height: 7,
    borderRadius: radius.full,
    backgroundColor: "#C8F169",
  },
});

export { Footer };
export type { FooterProps };