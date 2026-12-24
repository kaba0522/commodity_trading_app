import { FormStatus } from "@/components/ui/FormStatus";
import { formatLocalPhoneInput } from "@/core/utils/validation";
import { useLogin } from "@/features/auth/hooks/useLogin";
import { colors } from "@/theme/colors";
import { useCallback, useEffect, useRef } from "react";
import { useFocusEffect } from "expo-router";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

interface LoginFormProps {
  onCodeSent: (phone: string, expiresInSec?: number) => void;
}

/**
 * Shared phone-number sign-in for buyer and seller accounts.
 */
export function LoginForm({ onCodeSent }: LoginFormProps) {
  const { phone, setPhone, error, success, isLoading, submit, reset } = useLogin();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const canSubmit = phone.length >= 10;

  // Fresh form every time this screen is shown (back from OTP, after logout…).
  useFocusEffect(
    useCallback(() => {
      reset();
    }, [reset]),
  );

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  async function handleSubmit() {
    if (isLoading) return;
    const result = await submit();
    if (result) {
      // Let the user see the success response before navigating.
      const { phone: sentPhone, challenge } = result;
      timer.current = setTimeout(() => onCodeSent(sentPhone, challenge.expiresInSec), 800);
    }
  }

  return (
    <View style={styles.controls}>
      <View style={[styles.phoneRow, error ? styles.inputError : null]}>
        <Text style={styles.prefix}>+91</Text>
        <TextInput
          style={styles.input}
          value={formatLocalPhoneInput(phone)}
          onChangeText={(v) => setPhone(v.replace(/\D/g, "").slice(0, 10))}
          placeholder="Enter mobile number"
          placeholderTextColor="#94A0AD"
          accessibilityLabel="Mobile number"
          keyboardType="number-pad"
          maxLength={11}
          autoCorrect={false}
          autoComplete="off"
        />
      </View>
      {error ? <FormStatus kind="error" message={error} /> : null}
      {success ? <FormStatus kind="success" message={success} /> : null}
      <Pressable
        style={[styles.button, canSubmit ? styles.buttonEnabled : styles.buttonDisabled]}
        onPress={() => handleSubmit()}
        disabled={isLoading}
      >
        {isLoading ? (
          <ActivityIndicator color={canSubmit ? "#FFFFFF" : "#94A0AD"} />
        ) : (
          <Text style={[styles.buttonText, canSubmit ? null : styles.buttonTextDisabled]}>
            Login with OTP
          </Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  controls: {
    gap: 20,
  },
  phoneRow: {
    height: 46,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderBottomWidth: 1.5,
    borderBottomColor: "#DDE3EA",
  },
  prefix: {
    fontSize: 15,
    lineHeight: 20,
    includeFontPadding: false,
    fontWeight: "600",
    color: "#333940",
  },
  input: {
    flex: 1,
    height: 20,
    padding: 0,
    fontSize: 15,
    lineHeight: 20,
    color: "#14181F",
    textAlign: "left",
    textAlignVertical: "center",
  },
  inputError: {
    borderBottomColor: colors.danger,
  },
  button: {
    height: 52,
    width: "80%",
    alignSelf: "center",
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonEnabled: {
    backgroundColor: "#2F6FEB",
  },
  buttonDisabled: {
    backgroundColor: "#DDE3EA",
  },
  buttonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  buttonTextDisabled: {
    color: "#94A0AD",
  },
});
