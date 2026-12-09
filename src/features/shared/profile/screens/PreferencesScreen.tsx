import { useEffect, useState } from "react";
import {
  Alert,
  AppState,
  Linking,
  Pressable,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import * as Notifications from "expo-notifications";
import { ProfileHeader } from "@/features/shared/profile/components/ProfileHeader";
import { colors } from "@/theme/colors";
import { spacing } from "@/theme/spacing";
import { fonts } from "@/theme/typography";

/**
 * Preferences screen (Profile → Preferences): device notification permission.
 */
export function PreferencesScreen() {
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
            "[preferences] Could not read notification permission.",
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
      "Manage push notifications",
      "Change this app's notification permission in your device settings.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Open Settings",
          onPress: () => {
            void Linking.openSettings().catch((error: unknown) => {
              console.error("[preferences] Could not open device settings.", error);
              Alert.alert("Could not open Settings", "Open this app's settings manually.");
            });
          },
        },
      ],
    );
  }

  async function togglePushPermission() {
    if (Platform.OS === "web") {
      Alert.alert(
        "Push notifications",
        "Manage push notifications in the iOS or Android app.",
      );
      return;
    }

    try {
      const current = await Notifications.getPermissionsAsync();
      if (current.granted) {
        setPushEnabled(true);
        showSettingsPrompt();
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
    } catch (error) {
      console.error("[preferences] Could not update notification permission.", error);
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

        <Text style={styles.title}>Preferences</Text>

        <View style={styles.card}>
          <Pressable
            style={styles.row}
            onPress={() => void togglePushPermission()}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: pushEnabled }}
            accessibilityLabel="Push notifications"
          >
            <View style={[styles.box, pushEnabled && styles.boxChecked]}>
              {pushEnabled ? <Text style={styles.check}>✓</Text> : null}
            </View>
            <Text style={styles.rowLabel}>Push notifications</Text>
          </Pressable>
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
    gap: spacing.sm,
    backgroundColor: colors.primaryTint,
    borderRadius: 16,
    padding: spacing.md,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  box: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  boxChecked: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  check: {
    fontSize: 13,
    fontWeight: "800",
    color: colors.onPrimary,
  },
  rowLabel: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.text,
  },
});
