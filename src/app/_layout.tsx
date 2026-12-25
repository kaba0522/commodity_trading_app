import { Stack, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { StyleSheet, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { UniversalTabBar } from "@/components/common/UniversalTabBar";
import { AuthProvider } from "@/features/auth/hooks/useAuth";
import { PushNotificationsManager } from "@/features/notifications/PushNotificationsManager";
import { FirmNameGuardProvider } from "@/features/shared/profile/context/FirmNameGuard";
import { colors } from "@/theme/colors";

export default function RootLayout() {
  const segments = useSegments();
  const isLoginRoute = segments[0] === "(auth)" && segments[1] === "login";

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <FirmNameGuardProvider>
          <PushNotificationsManager />
          <StatusBar style="dark" />
          <SafeAreaView
            edges={isLoginRoute ? ["bottom"] : ["top", "bottom"]}
            style={[
              styles.safeArea,
              isLoginRoute ? styles.loginSafeArea : null,
            ]}
          >
            <View style={styles.content}>
              <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name="index" />
                <Stack.Screen name="(auth)" />
                <Stack.Screen name="(buyer)" />
                <Stack.Screen name="(seller)" />
                <Stack.Screen name="broker" />
                <Stack.Screen name="(shared)" />
              </Stack>
            </View>
            <UniversalTabBar />
          </SafeAreaView>
        </FirmNameGuardProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loginSafeArea: {
    backgroundColor: "#FFFFFF",
  },
  content: {
    flex: 1,
  },
});
