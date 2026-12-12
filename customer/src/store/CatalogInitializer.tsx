import { useEffect } from "react";

import { AppState } from "react-native";

import { useCatalogCache } from "./catalogCache";


// ==================================================
// AUTOHEAL AI - GLOBAL LIVE CATALOG INITIALIZER V2
// ==================================================

const REFRESH_INTERVAL_MS = 60_000;

const RETRY_INTERVAL_MS = 15_000;


export function CatalogInitializer() {

  useEffect(() => {

    let mounted = true;

    let lastAttemptAt = 0;


    function synchronize(): void {

      if (!mounted) {
        return;
      }

      const state = useCatalogCache.getState();

      if (state.status === "loading") {
        return;
      }

      const now = Date.now();

      // Prevent rapid repeated requests following
      // foreground events or temporary API failures.

      if (
        lastAttemptAt > 0 &&
        now - lastAttemptAt < RETRY_INTERVAL_MS
      ) {
        return;
      }

      lastAttemptAt = now;

      // Reuse the shared complete-catalog freshness
      // check and existing concurrent request protection.

      void state
        .ensureCatalog(REFRESH_INTERVAL_MS)
        .catch(() => {

          // Existing products remain available.
          // The shared store records the failure.
          // Never silently substitute demo products.

        });

    }


    // Initialize only when the shared catalog
    // requires synchronization.

    synchronize();


    // Periodically check catalog freshness.

    const interval = setInterval(() => {

      if (
        AppState.currentState === "active" ||
        AppState.currentState === null
      ) {

        synchronize();

      }

    }, RETRY_INTERVAL_MS);


    // Returning to the foreground no longer
    // forces an unnecessary catalog download.

    const subscription = AppState.addEventListener(
      "change",
      (nextState) => {

        if (nextState === "active") {

          synchronize();

        }

      }
    );


    return () => {

      mounted = false;

      clearInterval(interval);

      subscription.remove();

    };

  }, []);


  // Background initializer.
  // No visible UI or layout changes.

  return null;

}


export default CatalogInitializer;