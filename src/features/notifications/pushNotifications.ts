import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { secureStorage } from "@/core/storage/secureStorage";
import { pushTokensApi, type PushPlatform } from "@/features/notifications/api/pushTokensApi";

const STORED_PUSH_TOKEN_KEY = "notifications.expoPushToken.v1";

type RunWithAuth = <T>(request: (accessToken: string) => Promise<T>) => Promise<T>;
let registrationInFlight: Promise<void> | null = null;
let unregistering = false;

function getPushPlatform(): PushPlatform | null {
  if (Platform.OS === "android" || Platform.OS === "ios") return Platform.OS;
  return null;
}

async function getExpoPushToken(): Promise<
  { token: string; platform: PushPlatform } | null
> {
  const platform = getPushPlatform();
  if (!platform || !Device.isDevice) {
    if (__DEV__ && platform) {
      console.info("[push] Remote push registration requires a physical device.");
    }
    return null;
  }

  if (platform === "android") {
    await Notifications.setNotificationChannelAsync("trades", {
      name: "Trades",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#FF231F7C",
    });
  }

  let permission = await Notifications.getPermissionsAsync();
  if (permission.status !== "granted" && permission.canAskAgain) {
    permission = await Notifications.requestPermissionsAsync();
  }
  if (permission.status !== "granted") return null;

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) {
    throw new Error("EAS project ID is missing from the Expo app configuration.");
  }

  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  if (!token) throw new Error("Expo did not return a push token.");
  return { token, platform };
}

export function registerPushToken(runWithAuth: RunWithAuth): Promise<void> {
  if (unregistering) return Promise.resolve();
  if (registrationInFlight) return registrationInFlight;

  const pending = registerPushTokenInternal(runWithAuth);
  registrationInFlight = pending;
  void pending.then(
    () => {
      if (registrationInFlight === pending) registrationInFlight = null;
    },
    () => {
      if (registrationInFlight === pending) registrationInFlight = null;
    },
  );
  return pending;
}

async function registerPushTokenInternal(runWithAuth: RunWithAuth): Promise<void> {
  const pushToken = await getExpoPushToken();
  if (!pushToken) {
    if (getPushPlatform() && Device.isDevice) {
      await unregisterStoredPushToken(runWithAuth);
    }
    return;
  }

  await secureStorage.setItem(STORED_PUSH_TOKEN_KEY, pushToken.token);
  await runWithAuth((accessToken) =>
    pushTokensApi.register(pushToken.token, pushToken.platform, accessToken),
  );
}

export async function unregisterPushToken(runWithAuth: RunWithAuth): Promise<void> {
  unregistering = true;
  try {
    if (registrationInFlight) {
      try {
        await registrationInFlight;
      } catch (error) {
        console.error("[push] Registration failed while signing out.", error);
      }
    }
    await unregisterStoredPushToken(runWithAuth);
  } finally {
    unregistering = false;
  }
}

async function unregisterStoredPushToken(runWithAuth: RunWithAuth): Promise<void> {
  const token = await secureStorage.getItem(STORED_PUSH_TOKEN_KEY);
  if (!token) return;

  await runWithAuth((accessToken) => pushTokensApi.unregister(token, accessToken));
  await secureStorage.deleteItem(STORED_PUSH_TOKEN_KEY);
}
