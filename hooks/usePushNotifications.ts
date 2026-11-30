import { router, useSegments } from "expo-router";
import { useContext, useEffect, useRef } from "react";
import { AppState, type AppStateStatus } from "react-native";
import { AuthContext } from "../src/context/authContext";
import {
  configureForegroundNotifications,
  PUSH_NOTIFICATIONS_ENABLED,
  registerForPushNotifications,
  subscribeNotificationResponses,
} from "../src/services/pushNotifications";

/** Mount push hooks only after the user is on a role screen for a while. */
const PUSH_SETUP_DELAY_MS = 2500;

const ROLE_ROUTE_GROUPS = new Set([
  "(students)",
  "(teachers)",
  "(parent)",
  "(admin)",
]);

function isOnRoleRoute(segments: string[]): boolean {
  const first = segments[0];
  return Boolean(first && ROLE_ROUTE_GROUPS.has(first));
}

export function usePushNotifications() {
  const auth = useContext(AuthContext);
  const user = auth?.user;
  const role = auth?.role;
  const loading = auth?.loading ?? true;
  const segments = useSegments();
  const registeredUserIdRef = useRef<string | null>(null);
  const onRoleRoute = isOnRoleRoute(segments as string[]);

  useEffect(() => {
    if (!PUSH_NOTIFICATIONS_ENABLED) return;
    configureForegroundNotifications();
  }, []);

  useEffect(() => {
    if (!PUSH_NOTIFICATIONS_ENABLED) return;
    if (loading || !user?.uid || !role || !onRoleRoute) {
      return;
    }

    let cancelled = false;
    let removeResponseListener: (() => void) | undefined;

    const register = (prompt: boolean) => {
      void registerForPushNotifications(user.uid, {
        promptForPermission: prompt,
      })
        .then((token) => {
          if (cancelled || !token) return;
          registeredUserIdRef.current = user.uid;
        })
        .catch((err) => {
          console.warn("Push: registration failed", err);
        });
    };

    const setupTimer = setTimeout(() => {
      // Prompt on first attempt so OS can show the system permission dialog.
      register(registeredUserIdRef.current !== user.uid);

      void subscribeNotificationResponses(role, (route) => {
        try {
          router.push(route as never);
        } catch (err) {
          console.warn("Push: notification navigation failed", err);
        }
      })
        .then((remove) => {
          if (cancelled) {
            remove();
            return;
          }
          removeResponseListener = remove;
        })
        .catch((err) => {
          console.warn("Push: response listener failed", err);
        });
    }, PUSH_SETUP_DELAY_MS);

    const onAppState = (next: AppStateStatus) => {
      if (next !== "active") return;
      // Re-save token after user enables notifications in system Settings.
      register(false);
    };
    const appSub = AppState.addEventListener("change", onAppState);

    return () => {
      cancelled = true;
      clearTimeout(setupTimer);
      removeResponseListener?.();
      appSub.remove();
    };
  }, [loading, user?.uid, role, onRoleRoute]);
}
