const apiTimeout = Number(
  process.env.EXPO_PUBLIC_API_TIMEOUT ?? "15000"
);

export const env = Object.freeze({
  app: {
    name: process.env.EXPO_PUBLIC_APP_NAME || "AutoHeal Shop",
    version: process.env.EXPO_PUBLIC_APP_VERSION || "1.0.0",
    environment:
      process.env.EXPO_PUBLIC_APP_ENV || "development",
  },

  api: {
    baseUrl: (
      process.env.EXPO_PUBLIC_API_URL ||
      "http://localhost:8000/api/v1"
    ).replace(/\/+$/, ""),

    timeout:
      Number.isFinite(apiTimeout) && apiTimeout > 0
        ? apiTimeout
        : 15000,
  },

  supabase: {
    url: process.env.EXPO_PUBLIC_SUPABASE_URL || "",
    anonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || "",
  },

  settings: {
    currency: process.env.EXPO_PUBLIC_CURRENCY || "INR",
    locale: process.env.EXPO_PUBLIC_LOCALE || "en-IN",
  },

  features: {
    realtime:
      process.env.EXPO_PUBLIC_ENABLE_REALTIME === "true",

    recoveryTracking:
      process.env.EXPO_PUBLIC_ENABLE_RECOVERY_TRACKING !== "false",

    demoMode:
      process.env.EXPO_PUBLIC_ENABLE_DEMO_MODE === "true",
  },
});

export const isDevelopment =
  env.app.environment === "development";

export const isProduction =
  env.app.environment === "production";

export const isSupabaseConfigured = Boolean(
  env.supabase.url && env.supabase.anonKey
);

export type AppConfig = typeof env;