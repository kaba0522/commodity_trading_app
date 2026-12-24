import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LoginForm } from "@/features/auth/components/LoginForm";

/** Shared phone sign-in for buyer and seller accounts. */
export function LoginScreen() {
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.safe}>
      <LinearGradient
        colors={[
          "#a8d4f0",
          "#bde0f5",
          "#d4ecfa",
          "#e6f3fc",
          "#f2f9fe",
          "#fafcff",
          "#ffffff",
          "#ffffff",
        ]}
        locations={[0, 0.08, 0.18, 0.3, 0.45, 0.6, 0.8, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={[
          styles.background,
          { top: 0, bottom: -insets.bottom },
        ]}
      />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.page}>
          <View
            style={[
              styles.hero,
              { paddingTop: 80 },
            ]}
          >
            <Text style={styles.welcome}>Welcome to</Text>
            <Text style={styles.title}>directrade</Text>
            <Text style={styles.subtitle}>
              See today&apos;s rates. Buy &amp; Sell with trusted traders
            </Text>
          </View>
          <View style={styles.topSpacer} />
          <View style={styles.formArea}>
            <LoginForm
              onCodeSent={(phone, expiresInSec) =>
                router.push({
                  pathname: "/verify-otp",
                  params: {
                    phone,
                    ...(expiresInSec !== undefined
                      ? { expiresInSec: String(expiresInSec) }
                      : {}),
                  },
                })
              }
            />
          </View>
          <View style={styles.bottomSpacer} />
          <View style={styles.footer}>
            <Text
              style={styles.legal}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
            >
              By continuing you agree to our{" "}
              <Text style={styles.legalLink}>Terms of Service</Text> and{" "}
              <Text style={styles.legalLink}>Privacy Policy</Text>
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    overflow: "visible",
  },
  background: {
    position: "absolute",
    left: 0,
    right: 0,
  },
  scrollContent: {
    flexGrow: 1,
  },
  page: {
    flexGrow: 1,
    minHeight: "100%",
  },
  hero: {
    paddingHorizontal: 28,
    paddingBottom: 32,
  },
  welcome: {
    fontSize: 22,
    lineHeight: 28.6,
    fontWeight: "500",
    color: "#14181F",
  },
  title: {
    marginTop: 4,
    fontSize: 34,
    lineHeight: 40.8,
    fontWeight: "700",
    color: "#14181F",
  },
  subtitle: {
    marginTop: 12,
    fontSize: 15,
    lineHeight: 22.5,
    color: "#14181F",
  },
  topSpacer: {
    flex: 2,
    minHeight: 20,
  },
  formArea: {
    paddingHorizontal: 28,
  },
  bottomSpacer: {
    flex: 3,
    minHeight: 20,
  },
  footer: {
    paddingHorizontal: 20,
    paddingBottom: 24,
    alignItems: "center",
  },
  legal: {
    fontSize: 12,
    lineHeight: 18,
    color: "#94A0AD",
    textAlign: "center",
  },
  legalLink: {
    color: "#2F6FEB",
    fontWeight: "600",
    textDecorationLine: "underline",
  },
});
