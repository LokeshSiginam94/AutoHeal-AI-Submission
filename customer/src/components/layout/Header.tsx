import React, {
  useState,
} from "react";

import {
  View,
  TextInput,
  Pressable,
  StyleSheet,
  useWindowDimensions,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";

import {
  useRouter,
  type Href,
} from "expo-router";

import Logo from "../common/Logo";

import AppText from "../common/AppText";


import {
  useAuth,
} from "../../context/AuthContext";

import {
  colors,
  spacing,
  radius,
} from "../../theme";

export type HeaderDestination =
  | "home"
  | "shop"
  | "categories"
  | "orders"
  | "recovery"
  | "wishlist"
  | "cart"
  | "profile";

export interface HeaderProps {
  activePage?: HeaderDestination;

  cartCount?: number;

  wishlistCount?: number;

  onNavigate: (
    destination: HeaderDestination
  ) => void;

  onSearch: (
    query: string
  ) => void;
}

type IconName =
  React.ComponentProps<
    typeof Ionicons
  >["name"];

const PALETTE = {
  navy: "#122339",

  dark: "#0B1829",

  teal: "#176B60",

  lime: "#C8F169",

  white: "#FFFFFF",

  muted: "#718096",

  border: "#E8ECF0",

  surface: "#F7F8FA",

  softGreen: "#EAF5EF",
};

const NAVIGATION: {
  destination: HeaderDestination;
  label: string;
  icon: IconName;
}[] = [
  {
    destination: "home",
    label: "Home",
    icon: "home-outline",
  },

  {
    destination: "shop",
    label: "Shop",
    icon: "storefront-outline",
  },

  {
    destination: "categories",
    label: "Categories",
    icon: "grid-outline",
  },

  {
    destination: "orders",
    label: "My Orders",
    icon: "cube-outline",
  },

  {
    destination: "recovery",
    label: "Recovery",
    icon: "pulse-outline",
  },
];

interface HeaderIconProps {
  icon: IconName;

  label: string;

  count?: number;

  active?: boolean;

  onPress: () => void;
}

function HeaderIcon({
  icon,
  label,
  count = 0,
  active = false,
  onPress,
}: HeaderIconProps) {
  const safeCount =
    Number.isFinite(count)
      ? Math.max(
          0,
          Math.floor(count)
        )
      : 0;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        safeCount > 0
          ? `${label}, ${safeCount} items`
          : label
      }
      onPress={onPress}
      hitSlop={5}
      style={({ pressed }) => [
        styles.iconButton,

        active &&
          styles.iconButtonActive,

        pressed &&
          styles.pressed,
      ]}
    >
      <Ionicons
        name={icon}
        size={23}
        color={
          active
            ? PALETTE.teal
            : PALETTE.navy
        }
      />

      {safeCount > 0 && (
        <View style={styles.countBadge}>
          <AppText
            variant="caption"
            color={PALETTE.white}
            style={styles.countText}
          >
            {safeCount > 99
              ? "99+"
              : safeCount}
          </AppText>
        </View>
      )}
    </Pressable>
  );
}

export function Header({
  activePage = "home",

  cartCount = 0,

  wishlistCount = 0,

  onNavigate,

  onSearch,
}: HeaderProps) {
  const router = useRouter();

  const auth = useAuth();

  const { width } =
    useWindowDimensions();

  const desktop =
    width >= 1024;

  const wide =
    width >= 1280;

  const [query, setQuery] =
    useState("");

  const [menuOpen, setMenuOpen] =
    useState(false);

  const [searchFocused, setSearchFocused] =
    useState(false);

  const authenticated =
    auth.isInitialized &&
    auth.isAuthenticated;

  const firstName =
    auth.user?.fullName
      ?.trim()
      .split(/\s+/)[0] ||
    "Account";

  const initials =
    auth.user?.fullName
      ?.trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(
        (part) =>
          part.charAt(0).toUpperCase()
      )
      .join("") ||
    "A";

  function navigate(
    destination: HeaderDestination
  ): void {
    setMenuOpen(false);

    if (
      destination === "orders" ||
      destination === "recovery" ||
      destination === "profile"
    ) {
      if (!auth.isInitialized) {
        return;
      }

      if (!authenticated) {
        router.push(
          "/(auth)/login" as Href
        );

        return;
      }

      if (destination === "orders") {
        router.push("/orders" as Href);

        return;
      }

      if (destination === "recovery") {
        router.push("/recovery" as Href);

        return;
      }

      router.push("/profile" as Href);

      return;
    }

    onNavigate(destination);
  }

  function submitSearch(): void {
    const value =
      query.trim().slice(0, 120);

    setMenuOpen(false);

    onSearch(value);
  }

  function clearSearch(): void {
    setQuery("");

    onSearch("");
  }

  function renderSearch() {
    return (
      <View
        style={[
          styles.searchContainer,

          searchFocused &&
            styles.searchFocused,
        ]}
      >
        <Ionicons
          name="search-outline"
          size={21}
          color={PALETTE.muted}
        />

        <TextInput
          accessibilityLabel="Search products"
          placeholder="Find something great..."
          placeholderTextColor={
            PALETTE.muted
          }
          value={query}
          onChangeText={setQuery}
          onFocus={() => {
            setSearchFocused(true);
          }}
          onBlur={() => {
            setSearchFocused(false);
          }}
          onSubmitEditing={submitSearch}
          returnKeyType="search"
          autoCorrect={false}
          maxLength={120}
          style={styles.searchInput}
        />

        {query.length > 0 && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            onPress={clearSearch}
            hitSlop={6}
          >
            <Ionicons
              name="close-circle"
              size={19}
              color={PALETTE.muted}
            />
          </Pressable>
        )}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Submit search"
          onPress={submitSearch}
          style={({ pressed }) => [
            styles.searchButton,

            pressed &&
              styles.pressed,
          ]}
        >
          <Ionicons
            name="arrow-forward"
            size={19}
            color={PALETTE.white}
          />
        </Pressable>
      </View>
    );
  }

  function renderAccount() {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          authenticated
            ? "Open my account"
            : "Sign in"
        }
        onPress={() => {
          navigate("profile");
        }}
        style={({ pressed }) => [
          styles.accountButton,

          pressed &&
            styles.pressed,
        ]}
      >
        <View
          style={[
            styles.avatar,

            authenticated &&
              styles.authenticatedAvatar,
          ]}
        >
          {authenticated ? (
            <AppText
              variant="label"
              color={PALETTE.navy}
            >
              {initials}
            </AppText>
          ) : (
            <Ionicons
              name="person-outline"
              size={21}
              color={PALETTE.navy}
            />
          )}
        </View>

        {wide && (
          <View style={styles.accountText}>
            <AppText
              variant="caption"
              muted
            >
              {authenticated
                ? "Welcome back"
                : "Welcome"}
            </AppText>

            <AppText
              variant="label"
              numberOfLines={1}
            >
              {authenticated
                ? firstName
                : "Sign in"}
            </AppText>
          </View>
        )}

        {wide && (
          <Ionicons
            name="chevron-down"
            size={14}
            color={PALETTE.muted}
          />
        )}
      </Pressable>
    );
  }

  function renderDesktopNavigation() {
    return (
      <View style={styles.navigationBar}>
        <View style={styles.navigationInner}>
          <View style={styles.navigationLinks}>
            {NAVIGATION.map((item) => {
              const active =
                activePage ===
                item.destination;

              return (
                <Pressable
                  key={item.destination}
                  accessibilityRole="button"
                  accessibilityState={{
                    selected: active,
                  }}
                  onPress={() => {
                    navigate(
                      item.destination
                    );
                  }}
                  style={({ pressed }) => [
                    styles.navigationItem,

                    active &&
                      styles.navigationItemActive,

                    pressed &&
                      styles.pressed,
                  ]}
                >
                  <Ionicons
                    name={item.icon}
                    size={18}
                    color={
                      active
                        ? PALETTE.teal
                        : PALETTE.muted
                    }
                  />

                  <AppText
                    variant="label"
                    color={
                      active
                        ? PALETTE.teal
                        : PALETTE.navy
                    }
                  >
                    {item.label}
                  </AppText>

                  {item.destination ===
                    "recovery" && (
                      <View
                        style={
                          styles.recoveryDot
                        }
                      />
                    )}
                </Pressable>
              );
            })}
          </View>

          <View style={styles.protectionLabel}>
            <Ionicons
              name="shield-checkmark-outline"
              size={18}
              color={PALETTE.teal}
            />

            <AppText
              variant="caption"
              color={PALETTE.teal}
            >
              AutoHeal Protection
            </AppText>
          </View>
        </View>
      </View>
    );
  }

  function renderMobileMenu() {
    if (!menuOpen || desktop) {
      return null;
    }

    return (
      <View style={styles.mobileMenu}>
        <View style={styles.mobileMenuHeading}>
          <View style={styles.flex}>
            <AppText
              variant="overline"
              color={PALETTE.teal}
            >
              EXPLORE AUTOHEAL
            </AppText>

            <AppText variant="h3">
              Shop with confidence.
            </AppText>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close menu"
            onPress={() => {
              setMenuOpen(false);
            }}
            style={styles.iconButton}
          >
            <Ionicons
              name="close"
              size={25}
              color={PALETTE.navy}
            />
          </Pressable>
        </View>

        {NAVIGATION.map((item) => (
          <Pressable
            key={item.destination}
            accessibilityRole="button"
            onPress={() => {
              navigate(
                item.destination
              );
            }}
            style={[
              styles.mobileNavigationItem,

              activePage ===
                item.destination &&
                styles.mobileNavigationActive,
            ]}
          >
            <View style={styles.mobileNavIcon}>
              <Ionicons
                name={item.icon}
                size={22}
                color={PALETTE.teal}
              />
            </View>

            <AppText
              variant="label"
              style={styles.flex}
            >
              {item.label}
            </AppText>

            <Ionicons
              name="chevron-forward"
              size={18}
              color={PALETTE.muted}
            />
          </Pressable>
        ))}

        <Pressable
          accessibilityRole="button"
          onPress={() => {
            navigate("wishlist");
          }}
          style={styles.mobileNavigationItem}
        >
          <View style={styles.mobileNavIcon}>
            <Ionicons
              name="heart-outline"
              size={22}
              color={PALETTE.teal}
            />
          </View>

          <AppText
            variant="label"
            style={styles.flex}
          >
            My Wishlist
          </AppText>

          <AppText
            variant="caption"
            muted
          >
            {wishlistCount}
          </AppText>
        </Pressable>


        <View style={styles.mobileProtection}>
          <Ionicons
            name="shield-checkmark-outline"
            size={28}
            color={PALETTE.lime}
          />

          <View style={styles.flex}>
            <AppText
              variant="label"
              color={PALETTE.white}
            >
              Built for reliability.
            </AppText>

            <AppText
              variant="caption"
              color="#CBD5E1"
            >
              Intelligent commerce.
              Transparent recovery.
            </AppText>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.header}>
      <View style={styles.announcementBar}>
        <View style={styles.announcementInner}>
          <View style={styles.announcementLeft}>
            <Ionicons
              name="pulse"
              size={17}
              color={PALETTE.lime}
            />

            <AppText
              variant="caption"
              color={PALETTE.white}
              numberOfLines={1}
            >
              Shopping, reimagined for reliability.
            </AppText>
          </View>

          {desktop && (
            <View style={styles.announcementRight}>
              <Ionicons
                name="shield-checkmark-outline"
                size={15}
                color={PALETTE.lime}
              />

              <AppText
                variant="caption"
                color="#CBD5E1"
              >
                Transparent transaction recovery
              </AppText>

              <View style={styles.announcementDivider} />

              <AppText
                variant="caption"
                color="#CBD5E1"
              >
                Free shipping above ₹999
              </AppText>
            </View>
          )}
        </View>
      </View>

      <View
        style={[
          styles.mainHeader,

          !desktop &&
            styles.mobileMainHeader,
        ]}
      >
        <View style={styles.brandGroup}>
          {!desktop && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                menuOpen
                  ? "Close navigation"
                  : "Open navigation"
              }
              accessibilityState={{
                expanded: menuOpen,
              }}
              onPress={() => {
                setMenuOpen(
                  (current) => !current
                );
              }}
              style={styles.menuButton}
            >
              <Ionicons
                name={
                  menuOpen
                    ? "close"
                    : "menu-outline"
                }
                size={27}
                color={PALETTE.navy}
              />
            </Pressable>
          )}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="AutoHeal home"
            onPress={() => {
              navigate("home");
            }}
          >
            <Logo
              size={
                desktop ? 36 : 27
              }
              showTagline={wide}
            />
          </Pressable>
        </View>

        {desktop && (
          <View style={styles.desktopSearch}>
            {renderSearch()}
          </View>
        )}

        <View
          style={[
            styles.actions,

            !desktop &&
              styles.mobileActions,
          ]}
        >
          {desktop && (
            <HeaderIcon
              icon="heart-outline"
              label="Wishlist"
              count={wishlistCount}
              active={
                activePage === "wishlist"
              }
              onPress={() => {
                navigate("wishlist");
              }}
            />
          )}


          <HeaderIcon
            icon="bag-handle-outline"
            label="Shopping cart"
            count={cartCount}
            active={
              activePage === "cart"
            }
            onPress={() => {
              navigate("cart");
            }}
          />

          {desktop && (
            <View style={styles.actionDivider} />
          )}

          {renderAccount()}
        </View>
      </View>

      {!desktop && (
        <View style={styles.mobileSearch}>
          {renderSearch()}
        </View>
      )}

      {desktop &&
        renderDesktopNavigation()}

      {renderMobileMenu()}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: PALETTE.white,

    borderBottomWidth: 1,

    borderBottomColor: PALETTE.border,

    zIndex: 20,
  },

  announcementBar: {
    backgroundColor: PALETTE.dark,
  },

  announcementInner: {
    width: "100%",

    maxWidth: 1440,

    alignSelf: "center",

    minHeight: 35,

    paddingHorizontal: spacing.base,

    paddingVertical: spacing.sm,

    flexDirection: "row",

    alignItems: "center",

    justifyContent: "space-between",

    gap: spacing.md,
  },

  announcementLeft: {
    flex: 1,

    minWidth: 0,

    flexDirection: "row",

    alignItems: "center",

    gap: spacing.sm,
  },

  announcementRight: {
    flexDirection: "row",

    alignItems: "center",

    gap: spacing.sm,
  },

  announcementDivider: {
    width: 1,

    height: 13,

    marginHorizontal: spacing.sm,

    backgroundColor:
      "rgba(255,255,255,0.20)",
  },

  mainHeader: {
    width: "100%",

    maxWidth: 1440,

    alignSelf: "center",

    minHeight: 88,

    flexDirection: "row",

    alignItems: "center",

    justifyContent: "space-between",

    paddingHorizontal: spacing.xl,

    paddingVertical: spacing.base,

    gap: spacing.xl,
  },

  mobileMainHeader: {
    minHeight: 66,

    paddingHorizontal: spacing.md,

    paddingVertical: spacing.sm,

    gap: spacing.xs,
  },

  brandGroup: {
    flexDirection: "row",

    alignItems: "center",

    flexShrink: 1,

    gap: spacing.xs,
  },

  desktopSearch: {
    flex: 1,

    maxWidth: 540,

    minWidth: 180,
  },

  searchContainer: {
    minHeight: 49,

    flexDirection: "row",

    alignItems: "center",

    paddingLeft: spacing.md,

    paddingRight: spacing.xs,

    gap: spacing.sm,

    borderRadius: radius.xl,

    borderWidth: 1,

    borderColor: PALETTE.border,

    backgroundColor: PALETTE.surface,
  },

  searchFocused: {
    borderColor: PALETTE.teal,

    backgroundColor: PALETTE.white,
  },

  searchInput: {
    flex: 1,

    minWidth: 0,

    fontSize: 14,

    fontFamily: "Inter_400Regular",

    color: PALETTE.navy,

    paddingVertical: spacing.sm,
  },

  searchButton: {
    width: 38,

    height: 38,

    borderRadius: radius.lg,

    backgroundColor: PALETTE.teal,

    alignItems: "center",

    justifyContent: "center",
  },

  mobileSearch: {
    paddingHorizontal: spacing.base,

    paddingBottom: spacing.md,
  },

  actions: {
    flexDirection: "row",

    alignItems: "center",

    gap: spacing.sm,
  },

  mobileActions: {
    gap: spacing.xxs,
  },

  iconButton: {
    width: 42,

    height: 42,

    borderRadius: radius.lg,

    alignItems: "center",

    justifyContent: "center",

    position: "relative",
  },

  iconButtonActive: {
    backgroundColor: PALETTE.softGreen,
  },

  countBadge: {
    position: "absolute",

    top: 0,

    right: 0,

    minWidth: 18,

    height: 18,

    paddingHorizontal: 3,

    borderRadius: radius.full,

    backgroundColor: PALETTE.teal,

    borderWidth: 1.5,

    borderColor: PALETTE.white,

    alignItems: "center",

    justifyContent: "center",
  },

  countText: {
    fontSize: 9,

    lineHeight: 12,

    fontWeight: "700",
  },

  actionDivider: {
    width: 1,

    height: 30,

    marginHorizontal: spacing.xs,

    backgroundColor: PALETTE.border,
  },

  accountButton: {
    flexDirection: "row",

    alignItems: "center",

    gap: spacing.sm,
  },

  avatar: {
    width: 36,

    height: 36,

    borderRadius: 18,

    alignItems: "center",

    justifyContent: "center",

    backgroundColor: PALETTE.surface,

    borderWidth: 1,

    borderColor: PALETTE.border,
  },

  authenticatedAvatar: {
    backgroundColor: PALETTE.lime,

    borderColor: "#B6DB5D",
  },

  accountText: {
    maxWidth: 100,

    gap: spacing.xxs,
  },

  navigationBar: {
    borderTopWidth: 1,

    borderTopColor: PALETTE.border,
  },

  navigationInner: {
    width: "100%",

    maxWidth: 1440,

    alignSelf: "center",

    paddingHorizontal: spacing.xl,

    flexDirection: "row",

    alignItems: "center",

    justifyContent: "space-between",

    gap: spacing.lg,
  },

  navigationLinks: {
    flexDirection: "row",

    alignItems: "center",

    gap: spacing.lg,
  },

  navigationItem: {
    flexDirection: "row",

    alignItems: "center",

    gap: spacing.sm,

    paddingHorizontal: spacing.xs,

    paddingVertical: spacing.base,

    borderBottomWidth: 3,

    borderBottomColor: "transparent",
  },

  navigationItemActive: {
    borderBottomColor: PALETTE.teal,
  },

  recoveryDot: {
    width: 7,

    height: 7,

    borderRadius: 4,

    backgroundColor: PALETTE.lime,
  },

  protectionLabel: {
    flexDirection: "row",

    alignItems: "center",

    gap: spacing.sm,

    paddingHorizontal: spacing.md,

    paddingVertical: spacing.sm,

    borderRadius: radius.full,

    backgroundColor: PALETTE.softGreen,
  },

  menuButton: {
    width: 32,

    height: 42,

    alignItems: "center",

    justifyContent: "center",
  },

  mobileMenu: {
    padding: spacing.base,

    gap: spacing.sm,

    backgroundColor: PALETTE.white,

    borderTopWidth: 1,

    borderTopColor: PALETTE.border,
  },

  mobileMenuHeading: {
    flexDirection: "row",

    alignItems: "center",

    justifyContent: "space-between",

    gap: spacing.md,

    marginBottom: spacing.sm,
  },

  mobileNavigationItem: {
    flexDirection: "row",

    alignItems: "center",

    gap: spacing.md,

    padding: spacing.md,

    borderRadius: radius.lg,

    backgroundColor: PALETTE.surface,
  },

  mobileNavigationActive: {
    backgroundColor: PALETTE.softGreen,
  },

  mobileNavIcon: {
    width: 38,

    height: 38,

    borderRadius: radius.md,

    backgroundColor: PALETTE.white,

    alignItems: "center",

    justifyContent: "center",
  },

  mobileProtection: {
    flexDirection: "row",

    alignItems: "center",

    gap: spacing.md,

    padding: spacing.lg,

    marginTop: spacing.sm,

    borderRadius: radius.xl,

    backgroundColor: PALETTE.navy,
  },

  flex: {
    flex: 1,

    minWidth: 0,

    gap: spacing.xs,
  },

  pressed: {
    opacity: 0.7,
  },
});

export default Header;