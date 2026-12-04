import { useCallback, useEffect, useRef } from "react";
import * as Notifications from "expo-notifications";
import { router, useRootNavigationState } from "expo-router";
import { AppState, Platform } from "react-native";
import { resolveBackendRole } from "@/core/auth/roleStore";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { registerPushToken } from "@/features/notifications/pushNotifications";
import type { User } from "@/features/auth/types/authTypes";

if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export function PushNotificationsManager() {
  const { session, status, runWithAuth } = useAuth();
  const navigationState = useRootNavigationState();
  const hasSession = Boolean(session?.token);
  const pendingResponse = useRef<Notifications.NotificationResponse | null>(null);
  const recentResponses = useRef(new Map<string, number>());
  const currentContext = useRef({
    status,
    user: session?.user,
    navigationReady: Boolean(navigationState?.key),
  });

  useEffect(() => {
    currentContext.current = {
      status,
      user: session?.user,
      navigationReady: Boolean(navigationState?.key),
    };
  }, [navigationState?.key, session?.user, status]);

  const register = useCallback(async () => {
    if (!hasSession) return;
    try {
      await registerPushToken(runWithAuth);
    } catch (error) {
      console.error("[push] Could not register this device.", error);
    }
  }, [hasSession, runWithAuth]);

  useEffect(() => {
    if (!hasSession || (Platform.OS !== "ios" && Platform.OS !== "android")) return;

    void register();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void register();
    });
    return () => subscription.remove();
  }, [hasSession, register]);

  const handleResponse = useCallback(
    (response: Notifications.NotificationResponse) => {
      const key = `${response.notification.request.identifier}:${response.actionIdentifier}`;
      const now = Date.now();
      for (const [recentKey, recentTime] of recentResponses.current) {
        if (now - recentTime >= 1000) recentResponses.current.delete(recentKey);
      }
      const previousTime = recentResponses.current.get(key);
      if (previousTime !== undefined && now - previousTime < 1000) return;
      recentResponses.current.set(key, now);

      void Notifications.clearLastNotificationResponseAsync().catch((error: unknown) => {
        console.warn("[push] Could not clear the handled notification response.", error);
      });

      const context = currentContext.current;
      if (context.status === "signed-in" && context.navigationReady) {
        routeNotificationResponse(response, context.user);
      } else {
        pendingResponse.current = response;
      }
    },
    [],
  );

  useEffect(() => {
    if (Platform.OS !== "ios" && Platform.OS !== "android") return;
    const initialResponse = Notifications.getLastNotificationResponse();
    if (initialResponse) handleResponse(initialResponse);
    const subscription =
      Notifications.addNotificationResponseReceivedListener(handleResponse);
    return () => subscription.remove();
  }, [handleResponse]);

  useEffect(() => {
    if (status !== "signed-in" || !navigationState?.key || !pendingResponse.current) {
      return;
    }
    const response = pendingResponse.current;
    pendingResponse.current = null;
    routeNotificationResponse(response, session?.user);
  }, [navigationState?.key, session?.user, status]);

  return null;
}

function routeNotificationResponse(
  response: Notifications.NotificationResponse,
  user: User | undefined,
): void {
  const rawData: unknown = response.notification.request.content.data;
  if (rawData === null || typeof rawData !== "object" || Array.isArray(rawData)) {
    router.replace("/");
    return;
  }

  const data = rawData as Record<string, unknown>;
  const template = typeof data["template"] === "string" ? data["template"] : "";
  const negotiationId =
    typeof data["negotiationId"] === "string" ? data["negotiationId"] : undefined;
  const tradeId = typeof data["tradeId"] === "string" ? data["tradeId"] : undefined;

  if (template === "TEST") return;

  if (
    [
      "OFFER_RECEIVED",
      "COUNTER_RECEIVED",
      "OFFER_DECLINED",
      "OFFER_RETRACTED",
      "PARTIAL_FILL_PROPOSED",
      "OFFER_PRICE_LOWERED",
      "NEW_MESSAGE",
      "ACTED_ON_YOUR_BEHALF",
      "NEGOTIATION_EXPIRED",
      "NEGOTIATION_WITHDRAWN",
      "QUANTITY_MISMATCH",
    ].includes(template)
  ) {
    if (negotiationId) {
      router.push({ pathname: "/negotiation/[id]", params: { id: negotiationId } });
      return;
    }
    if (template === "NEGOTIATION_EXPIRED" ||
        template === "NEGOTIATION_WITHDRAWN" ||
        template === "QUANTITY_MISMATCH") {
      openCompletedTrades(user);
      return;
    }
    router.replace("/");
    return;
  }

  if (template === "TRADE_CONFIRMED") {
    if (tradeId) {
      router.push({ pathname: "/negotiation/confirm", params: { tradeId } });
    } else if (negotiationId) {
      router.push({ pathname: "/negotiation/[id]", params: { id: negotiationId } });
    } else {
      openCompletedTrades(user);
    }
    return;
  }

  if (template === "TRADE_CANCELLED") {
    if (tradeId) {
      router.push({ pathname: "/trade/[id]", params: { id: tradeId } });
    } else if (negotiationId) {
      router.push({ pathname: "/negotiation/[id]", params: { id: negotiationId } });
    } else {
      openCompletedTrades(user);
    }
    return;
  }

  router.replace("/");
}

function openCompletedTrades(user: User | undefined): void {
  const role = resolveBackendRole(user);
  if (role === "broker") {
    router.push("/broker/trades");
  } else if (role === "seller") {
    router.push({ pathname: "/orders", params: { tab: "completed" } });
  } else {
    router.push({ pathname: "/trades", params: { tab: "completed" } });
  }
}
