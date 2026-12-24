import { useEffect, useState } from "react";
import {
  Alert,
  AppState,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import * as Notifications from "expo-notifications";
import { ProfileHeader } from "@/features/shared/profile/components/ProfileHeader";
import { colors } from "@/theme/colors";
import { spacing } from "@/theme/spacing";
import { fonts } from "@/theme/typography";

/**
 * Notifications screen (Profile → Notifications): device notification permission toggle.
 */
export function NotificationsScreen() {
  const [pushEnabled, setPushEnabled] = useState(false);

  useEffect(() => {
    let active = true;
    const syncPushPermission = () => {
      if (Platform.OS === "web") return;
      void Notifications.getPermissionsAsync().then(
        (permission) => {
          if (active) setPushEnabled(permission.granted);
        },
        (error: unknown) => {
          console.error(
            "[notifications] Could not read notification permission.",
            error,
          );
        },
      );
    };

    syncPushPermission();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") syncPushPermission();
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  function showSettingsPrompt() {
    Alert.alert(
      "Manage notifications",
      "Change this app's notification permission in your device settings.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Open Settings",
          onPress: () => {
            void Linking.openSettings().catch((error: unknown) => {
              console.error("[notifications] Could not open device settings.", error);
              Alert.alert("Could not open Settings", "Open this app's settings manually.");
            });
          },
        },
      ],
    );
  }

  async function handleToggle(nextValue: boolean) {
    if (Platform.OS === "web") {
      Alert.alert(
        "Notifications",
        "Manage notifications in the iOS or Android app.",
      );
      return;
    }

    try {
      const current = await Notifications.getPermissionsAsync();

      if (nextValue) {
        if (current.granted) {
          setPushEnabled(true);
          return;
        }
        if (!current.canAskAgain) {
          setPushEnabled(false);
          showSettingsPrompt();
          return;
        }
        const requested = await Notifications.requestPermissionsAsync();
        setPushEnabled(requested.granted);
        if (!requested.granted && !requested.canAskAgain) {
          showSettingsPrompt();
        }
        return;
      }

      // Turning off: permission can only be revoked from system settings.
      if (current.granted) {
        setPushEnabled(true);
        showSettingsPrompt();
      } else {
        setPushEnabled(false);
      }
    } catch (error) {
      console.error("[notifications] Could not update notification permission.", error);
      Alert.alert(
        "Could not update notifications",
        "Please check this app's notification permission in device settings.",
      );
    }
  }

  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: spacing.sm,
            paddingBottom: spacing.xl,
          },
        ]}
      >
        <ProfileHeader />

        <Text style={styles.title}>Notifications</Text>

        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text style={styles.rowLabel}>Notifications</Text>
              <Text style={styles.rowHint}>
                Get alerts about trades, offers, and updates.
              </Text>
            </View>
            <Switch
              value={pushEnabled}
              onValueChange={(value) => void handleToggle(value)}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={colors.card}
              ios_backgroundColor={colors.border}
              accessibilityRole="switch"
              accessibilityLabel="Notifications"
              accessibilityState={{ checked: pushEnabled }}
            />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
    backgroundColor: colors.background,
  },
  title: {
    fontFamily: fonts.heading,
    fontSize: 27,
    fontWeight: "800",
    color: colors.text,
  },
  card: {
    backgroundColor: colors.primaryTint,
    borderRadius: 16,
    padding: spacing.md,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  rowText: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  rowLabel: {
    fontFamily: fonts.body,
    fontSize: 15,
    fontWeight: "600",
    color: colors.text,
  },
  rowHint: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.muted,
  },
});
