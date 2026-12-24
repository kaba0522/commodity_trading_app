import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { BackButton } from "@/components/common/BackButton";

interface ProfileHeaderProps {
  /** Optional content rendered on the right side (e.g. actions menu). */
  right?: ReactNode;
}

/** Back link shared by profile detail screens. */
export function ProfileHeader({ right }: ProfileHeaderProps) {
  return (
    <View style={styles.headRow}>
      <BackButton
        accessibilityLabel="Back to profile"
        fallback="/profile"
      />
      {right ? <View style={styles.right}>{right}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  headRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 44,
  },
  right: {
    marginLeft: "auto",
  },
});
