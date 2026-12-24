import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Svg, { Path } from "react-native-svg";
import { colors } from "@/theme/colors";
import { spacing } from "@/theme/spacing";
import { fonts } from "@/theme/typography";

interface DeleteAccountDialogProps {
  visible: boolean;
  isBusy: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Centered confirmation dialog for permanently deleting an account. */
export function DeleteAccountDialog({
  visible,
  isBusy,
  error,
  onConfirm,
  onCancel,
}: DeleteAccountDialogProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!isBusy) onCancel();
      }}
      statusBarTranslucent
    >
      <View style={styles.container}>
        <Pressable
          style={styles.backdrop}
          onPress={() => {
            if (!isBusy) onCancel();
          }}
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
        />

        <View style={styles.card}>
          <View style={styles.iconWrap}>
            <Svg
              width={26}
              height={26}
              viewBox="0 0 24 24"
              fill="none"
              stroke={colors.danger}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <Path d="M3 6h18" />
              <Path d="M8 6V4h8v2" />
              <Path d="M19 6l-1 14H6L5 6" />
              <Path d="M10 11v6" />
              <Path d="M14 11v6" />
            </Svg>
          </View>

          <Text style={styles.title}>Delete account?</Text>
          <Text style={styles.message}>
            This permanently deletes your account, listings, requirements, and
            trade history. This action cannot be undone.
          </Text>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <View style={styles.actions}>
            <Pressable
              style={({ pressed }) => [
                styles.button,
                styles.cancelButton,
                pressed && !isBusy && styles.pressed,
              ]}
              onPress={onCancel}
              disabled={isBusy}
              accessibilityRole="button"
              accessibilityLabel="Cancel"
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.button,
                styles.deleteButton,
                pressed && !isBusy && styles.pressed,
                isBusy && styles.busy,
              ]}
              onPress={onConfirm}
              disabled={isBusy}
              accessibilityRole="button"
              accessibilityLabel="Delete account"
            >
              {isBusy ? (
                <ActivityIndicator color={colors.onPrimary} />
              ) : (
                <Text style={styles.deleteText}>Delete account</Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
  },
  backdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
  },
  card: {
    width: "100%",
    maxWidth: 420,
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.dangerBg,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  title: {
    fontFamily: fonts.heading,
    fontSize: 20,
    fontWeight: "800",
    color: colors.text,
    textAlign: "center",
  },
  message: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 21,
    color: colors.muted,
    textAlign: "center",
  },
  error: {
    fontSize: 13,
    color: colors.danger,
    textAlign: "center",
  },
  actions: {
    width: "100%",
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  button: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  cancelButton: {
    backgroundColor: colors.background,
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  deleteButton: {
    backgroundColor: colors.dangerText,
  },
  cancelText: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.primary,
  },
  deleteText: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.onPrimary,
  },
  pressed: {
    opacity: 0.65,
  },
  busy: {
    opacity: 0.75,
  },
});
