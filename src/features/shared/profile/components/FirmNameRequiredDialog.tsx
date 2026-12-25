import { useState } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Button } from "@/components/ui/Button";
import { FormStatus } from "@/components/ui/FormStatus";
import { colors } from "@/theme/colors";
import { spacing } from "@/theme/spacing";
import { fonts } from "@/theme/typography";

interface FirmNameRequiredDialogProps {
  visible: boolean;
  message: string;
  isSaving: boolean;
  error: string | null;
  onSave: (firmName: string) => void;
  onCancel: () => void;
}

export function FirmNameRequiredDialog({
  visible,
  message,
  isSaving,
  error,
  onSave,
  onCancel,
}: FirmNameRequiredDialogProps) {
  const [firmName, setFirmName] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  function submit() {
    const trimmedFirmName = firmName.trim();
    if (!trimmedFirmName) {
      setValidationError("Enter your firm name to continue.");
      return;
    }
    setValidationError(null);
    onSave(trimmedFirmName);
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
      statusBarTranslucent
    >
      <View style={styles.container}>
        <Pressable
          style={styles.backdrop}
          onPress={onCancel}
          disabled={isSaving}
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
        />
        <View style={styles.card}>
          <Text style={styles.title}>Firm name required</Text>
          <Text style={styles.message}>
            {message || "Add your firm name to continue with this action."}
          </Text>
          <View style={styles.field}>
            <Text style={styles.label}>Firm name</Text>
            <TextInput
              style={styles.input}
              value={firmName}
              onChangeText={(value) => {
                setFirmName(value);
                setValidationError(null);
              }}
              placeholder="Enter your firm name"
              placeholderTextColor={colors.muted}
              autoCapitalize="words"
              autoFocus
              editable={!isSaving}
              accessibilityLabel="Firm name"
              returnKeyType="done"
              onSubmitEditing={submit}
            />
          </View>
          {validationError ? (
            <FormStatus kind="error" message={validationError} />
          ) : null}
          {error ? (
            <FormStatus kind="error" title="Could not save" message={error} />
          ) : null}
          <View style={styles.actions}>
            <View style={styles.actionButton}>
              <Button
                title="Cancel"
                variant="secondary"
                onPress={onCancel}
                disabled={isSaving}
              />
            </View>
            <View style={styles.actionButton}>
              <Button
                title="Save"
                onPress={submit}
                loading={isSaving}
              />
            </View>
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
    gap: spacing.md,
    backgroundColor: colors.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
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
  field: {
    gap: spacing.xs,
  },
  label: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.muted,
  },
  input: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 14,
    color: colors.text,
  },
  actions: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  actionButton: {
    flex: 1,
  },
});
