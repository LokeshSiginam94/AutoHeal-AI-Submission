import React, {
  useEffect,
} from "react";

import {
  View,
  ActivityIndicator,
  StyleSheet,
  LogBox,
  Platform,
  Pressable,
} from "react-native";

import {
  Stack,
  useRouter,
  usePathname,
} from "expo-router";

import {
  Ionicons,
} from "@expo/vector-icons";

import {
  StatusBar,
} from "expo-status-bar";

import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
} from "@expo-google-fonts/inter";

import {
  AuthProvider,
} from "../src/context/AuthContext";

import CatalogInitializer from
  "../src/store/CatalogInitializer";

import {
  setAccessTokenProvider,
  setUnauthorizedHandler,
  clearApiAuthentication,
} from "../src/services/api/client";

import {
  authService,
} from "../src/services/auth/authService";

import {
  useAuthStore,
} from "../src/store/authStore";

import {
  useRecoveryStore,
} from "../src/store/recoveryStore";

import {
  stopAllRecoveryPolling,
} from "../src/services/api/recoveryService";

import {
  disconnectRealtime,
} from "../src/lib/supabase";

import {
  colors,
  spacing,
  radius,
} from "../src/theme";

import Logo from
  "../src/components/common/Logo";

import AppText from
  "../src/components/common/AppText";

// Application runtime configuration

export const APP_RUNTIME_CONFIG = {
  name: "AutoHeal Shop",

  version: "1.0.0",

  authenticationEnabled: true,

  guestShoppingEnabled: true,

  recoveryMonitoringEnabled: true,
} as const;

// Global application initialization

function ApplicationRuntime({
  children,
}: {
  children: React.ReactNode;
}) {
  useEffect(() => {
    setAccessTokenProvider(
      authService.getAuthToken
    );

    setUnauthorizedHandler(
      async () => {
        const state =
          useAuthStore.getState();

        if (
          state.isLoading ||
          !state.isAuthenticated
        ) {
          return;
        }

        await state.refreshSession();
      }
    );

    let previousUserId =
      useAuthStore.getState()
        .user?.id ?? null;

    const unsubscribe =
      useAuthStore.subscribe(
        (state) => {
          const currentUserId =
            state.user?.id ?? null;

          if (
            currentUserId ===
            previousUserId
          ) {
            return;
          }

          previousUserId =
            currentUserId;

          stopAllRecoveryPolling();

          useRecoveryStore
            .getState()
            .clearRecoveryData();

          void disconnectRealtime()
            .catch(() => {});
        }
      );

    return () => {
      unsubscribe();

      stopAllRecoveryPolling();

      clearApiAuthentication();
    };
  }, []);

  return <>{children}</>;
}

// Global website scrollbar styling

function GlobalScrollbar() {
  useEffect(() => {
    if (
      Platform.OS !== "web" ||
      typeof document === "undefined"
    ) {
      return;
    }

    const styleId =
      "autoheal-global-scrollbar";

    const existingStyle =
      document.getElementById(styleId);

    if (existingStyle) {
      return;
    }

    const style =
      document.createElement("style");

    style.id = styleId;

    style.textContent = `
      * {
        scrollbar-width: thin;
        scrollbar-color: #A9B5C3 #F7F8FA;
      }

      *::-webkit-scrollbar {
        width: 10px;
        height: 8px;
        display: block;
      }

      *::-webkit-scrollbar-track {
        background: #F7F8FA;
        border-radius: 10px;
      }

      *::-webkit-scrollbar-thumb {
        background: #A9B5C3;
        border-radius: 10px;
        border: 2px solid #F7F8FA;
      }

      *::-webkit-scrollbar-thumb:hover {
        background: #176B60;
      }

      *::-webkit-scrollbar-thumb:active {
        background: #122339;
      }

      *::-webkit-scrollbar-corner {
        background: transparent;
      }

      @media (prefers-reduced-motion: reduce) {
        * {
          scroll-behavior: auto !important;
        }
      }
    `;

    document.head.appendChild(style);

    return () => {
      style.remove();
    };
  }, []);

  return null;
}

// Global back navigation

function GlobalBackNavigation() {
  const router = useRouter();

  const pathname = usePathname();

  const insets = useSafeAreaInsets();

  const isHome =
    pathname === "/" ||
    pathname === "";

  const hasOwnNavigation =
    pathname === "/cart" ||
    pathname === "/checkout" ||
    pathname.startsWith("/checkout/") ||
    pathname.startsWith("/order/") ||
    pathname.startsWith("/recovery/");

  const isAuthCallback =
    pathname === "/callback" ||
    pathname.endsWith("/callback");

  if (
    isHome ||
    isAuthCallback ||
    hasOwnNavigation
  ) {
    return null;
  }

  function handleBack() {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace("/");
  }

  return (
    <View
      style={[
        styles.navigationBar,
        {
          paddingTop:
            Platform.OS === "web"
              ? spacing.sm
              : insets.top + spacing.sm,
        },
      ]}
    >
      <View style={styles.navigationContent}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          accessibilityHint="Return to the previous page or homepage"
          onPress={handleBack}
          hitSlop={8}
          style={({ pressed, hovered }) => [
            styles.backButton,

            hovered &&
              styles.backButtonHovered,

            pressed &&
              styles.backButtonPressed,
          ]}
        >
          <Ionicons
            name="arrow-back"
            size={20}
            color={colors.brand.primary}
          />

          <AppText
            variant="label"
            color={colors.brand.primary}
          >
            Back
          </AppText>
        </Pressable>

        <View style={styles.navigationSpacer} />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go to homepage"
          onPress={() => router.replace("/")}
          hitSlop={8}
          style={({ pressed, hovered }) => [
            styles.homeButton,

            hovered &&
              styles.backButtonHovered,

            pressed &&
              styles.backButtonPressed,
          ]}
        >
          <Ionicons
            name="home-outline"
            size={18}
            color={colors.text.secondary}
          />

          <AppText
            variant="caption"
            color={colors.text.secondary}
          >
            Home
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}

// Branded application loading screen

function ApplicationLoading() {
  return (
    <View style={{flex: 1, backgroundColor: "#07162C", alignItems: "center", justifyContent: "center"}}>
      <Logo size={96} iconOnly />
      <View style={{marginTop: 24}}><AppText variant="h2" color="#FFFFFF" align="center">AutoHeal.ai</AppText></View>
      <View style={{marginTop: 10}}><AppText variant="body" color="#A9BACB" align="center">Shop with confidence.</AppText></View>
      <View style={{marginTop: 36}}><ActivityIndicator size="small" color="#00D8A0" /></View>
      <View style={{marginTop: 14}}><AppText variant="caption" color="#A9BACB" align="center">Preparing your experience</AppText></View>
    </View>
  );
}


import { useCartStore } from "../src/store/cartStore";
import { useCheckoutStore } from "../src/store/checkoutStore";
import { useOrderStore } from "../src/store/orderStore";

function FloatingCartBar() {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();

  const items = useCartStore(s => s.items);
  const hydrated = useCartStore(s => s.hasHydrated);
  const status = useCheckoutStore(s => s.status);
  const transactions = useOrderStore(s => s.transactions);

  const count = items.reduce(
    (total, item) => total + item.quantity, 0
  );

  const shopping =
    pathname === "/" ||
    pathname.startsWith("/product/");

  const protectedTransaction = transactions.some(
    t => t.status === "pending" ||
         t.status === "processing" ||
         t.status === "recovering" ||
         t.status === "reconciliation_required"
  );

  if (
    !shopping ||
    !hydrated ||
    count === 0 ||
    protectedTransaction ||
    status === "processing" ||
    status === "recovering"
  ) return null;

  return (
    <View style={{
      paddingHorizontal: 16,
      paddingTop: 10,
      paddingBottom: Math.max(insets.bottom, 12),
      backgroundColor: "#FFFFFF",
      borderTopWidth: 1,
      borderTopColor: "#E2E8F0",
    }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="View shopping cart"
        onPress={() => router.push("/cart")}
        style={{
          width: "100%",
          maxWidth: 760,
          alignSelf: "center",
          backgroundColor: "#122339",
          borderRadius: 18,
          padding: 16,
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
        }}
      >
        <Ionicons
          name="bag-check-outline"
          size={32}
          color="#C8F169"
        />

        <View style={{flex: 1}}>
          <AppText variant="h4" color="#FFFFFF">
            {count} {count === 1 ? "item" : "items"} in your cart
          </AppText>
          <AppText variant="caption" color="#CBD5E1">
            Ready when you are
          </AppText>
        </View>

        <View style={{
          backgroundColor: "#C8F169",
          borderRadius: 12,
          padding: 12,
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
        }}>
          <AppText variant="label" color="#122339">
            View cart
          </AppText>
          <Ionicons
            name="arrow-forward"
            size={20}
            color="#122339"
          />
        </View>
      </Pressable>
    </View>
  );
}

// Global application navigation


function RootNavigation() {
  return (
    <View style={styles.applicationContainer}>
      <GlobalScrollbar />

      <GlobalBackNavigation />

      <View style={styles.navigationStack}>
        <Stack
          screenOptions={{
            headerShown: false,

            animation: "fade",

            contentStyle: {
              backgroundColor:
                colors.background.primary,
            },
          }}
        />
      </View>

      <FloatingCartBar />
    </View>
  );
}

// Root application layout

export default function RootLayout() {
  const [
    fontsLoaded,
    fontError,
  ] = useFonts({
    Inter_400Regular,

    Inter_500Medium,

    Inter_600SemiBold,

    Inter_700Bold,

    Inter_800ExtraBold,
  });

  useEffect(() => {
    if (fontError) {
      console.warn(
        "AutoHeal font loading failed:",
        fontError.message
      );
    }
  }, [fontError]);

  useEffect(() => {
    if (__DEV__) {
      LogBox.ignoreAllLogs(false);
    }
  }, []);

  if (
    !fontsLoaded &&
    !fontError
  ) {
    return (
      <SafeAreaProvider>
        <StatusBar style="dark" />

        <ApplicationLoading />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <ApplicationRuntime>
          <CatalogInitializer />

          <StatusBar style="dark" />

          <RootNavigation />
        </ApplicationRuntime>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

// Global application styles

const styles = StyleSheet.create({
  applicationContainer: {
    flex: 1,

    width: "100%",

    backgroundColor:
      colors.background.primary,
  },

  navigationStack: {
    flex: 1,

    minHeight: 0,

    width: "100%",
  },

  navigationBar: {
    width: "100%",

    backgroundColor:
      colors.background.primary,

    borderBottomWidth: 1,

    borderBottomColor:
      colors.border.light,

    paddingHorizontal:
      spacing.base,

    paddingBottom:
      spacing.sm,

    zIndex: 10,
  },

  navigationContent: {
    width: "100%",

    maxWidth: 1440,

    alignSelf: "center",

    flexDirection: "row",

    alignItems: "center",

    justifyContent: "space-between",
  },

  navigationSpacer: {
    flex: 1,
  },

  backButton: {
    minHeight: 40,

    flexDirection: "row",

    alignItems: "center",

    justifyContent: "center",

    gap: spacing.sm,

    paddingHorizontal:
      spacing.md,

    paddingVertical:
      spacing.sm,

    borderRadius:
      radius.md,

    borderWidth: 1,

    borderColor:
      colors.border.light,

    backgroundColor:
      colors.background.primary,
  },

  backButtonHovered: {
    backgroundColor:
      colors.brand.light,

    borderColor:
      colors.brand.secondary,
  },

  backButtonPressed: {
    opacity: 0.7,

    transform: [
      {
        scale: 0.97,
      },
    ],
  },

  homeButton: {
    minHeight: 40,

    flexDirection: "row",

    alignItems: "center",

    justifyContent: "center",

    gap: spacing.sm,

    paddingHorizontal:
      spacing.md,

    paddingVertical:
      spacing.sm,

    borderRadius:
      radius.md,

    borderWidth: 1,

    borderColor:
      "transparent",
  },

  loadingScreen: {
    flex: 1,

    width: "100%",

    alignItems: "center",

    justifyContent: "center",

    backgroundColor:
      colors.background.secondary,

    padding:
      spacing.xl,
  },

  loadingContent: {
    width: "100%",

    maxWidth: 420,

    alignItems: "center",

    gap:
      spacing.lg,

    padding:
      spacing["3xl"],

    backgroundColor:
      colors.neutral.white,

    borderRadius:
      radius["4xl"],

    borderWidth: 1,

    borderColor:
      colors.border.light,
  },

  logoContainer: {
    width: 112,

    height: 112,

    borderRadius:
      radius["3xl"],

    backgroundColor:
      colors.brand.light,

    alignItems: "center",

    justifyContent: "center",

    marginBottom:
      spacing.sm,
  },

  loadingIndicator: {
    flexDirection: "row",

    alignItems: "center",

    justifyContent: "center",

    gap:
      spacing.md,

    marginTop:
      spacing.md,
  },

  divider: {
    width: "100%",

    height: 1,

    backgroundColor:
      colors.border.light,

    marginVertical:
      spacing.sm,
  },

  statusContainer: {
    flexDirection: "row",

    alignItems: "center",

    justifyContent: "center",

    gap:
      spacing.sm,

    backgroundColor:
      colors.brand.light,

    paddingHorizontal:
      spacing.base,

    paddingVertical:
      spacing.md,

    borderRadius:
      radius.full,
  },

  statusDot: {
    width: 8,

    height: 8,

    borderRadius: 4,

    backgroundColor:
      colors.status.success,
  },
});