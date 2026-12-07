import { ApiError } from "@/core/api/client";
import { bagsLabel, priceLabel } from "@/core/utils/format";
import { Sheet } from "@/features/negotiation/components/Sheet";
import { colors } from "@/theme/colors";
import { spacing } from "@/theme/spacing";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

interface NegotiationParty {
  id: string;
  name: string;
  firmName: string;
}

export interface OpenNegotiation {
  negotiationId: string;
  buyer: NegotiationParty;
  seller: NegotiationParty;
  lastPrice: number;
  bags: number;
  expiresAt: string | null;
}

export interface OpenNegotiationsConflict {
  count: number;
  negotiations: OpenNegotiation[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function readParty(value: unknown): NegotiationParty | null {
  if (!isRecord(value)) return null;
  const { id, name, firmName } = value;
  if (
    typeof id !== "string" ||
    typeof name !== "string" ||
    typeof firmName !== "string"
  ) {
    return null;
  }
  return { id, name, firmName };
}

export function getOpenNegotiationsConflict(
  error: unknown,
): OpenNegotiationsConflict | null {
  if (!(error instanceof ApiError) || error.code !== "LISTING_HAS_OPEN_NEGOTIATIONS") {
    return null;
  }
  if (!isRecord(error.details)) return null;

  const count = error.details["count"];
  const rawNegotiations = error.details["negotiations"];
  if (
    typeof count !== "number" ||
    !Number.isInteger(count) ||
    count < 1 ||
    !Array.isArray(rawNegotiations)
  ) {
    return null;
  }

  const negotiations: OpenNegotiation[] = [];
  for (const raw of rawNegotiations) {
    if (!isRecord(raw)) return null;
    const buyer = readParty(raw["buyer"]);
    const seller = readParty(raw["seller"]);
    const negotiationId = raw["negotiationId"];
    const lastPrice = raw["lastPrice"];
    const bags = raw["bags"];
    const expiresAt = raw["expiresAt"];
    if (
      !buyer ||
      !seller ||
      typeof negotiationId !== "string" ||
      typeof lastPrice !== "number" ||
      !Number.isFinite(lastPrice) ||
      typeof bags !== "number" ||
      !Number.isFinite(bags) ||
      (expiresAt !== null && typeof expiresAt !== "string")
    ) {
      return null;
    }
    negotiations.push({
      negotiationId,
      buyer,
      seller,
      lastPrice,
      bags,
      expiresAt,
    });
  }

  if (negotiations.length === 0) return null;
  return { count, negotiations };
}

interface OpenNegotiationsSheetProps {
  conflict: OpenNegotiationsConflict | null;
  isRetrying: boolean;
  onClose: () => void;
  onOpenNegotiation: (id: string) => void;
  onRetry: () => void;
}

function expiryLabel(expiresAt: string | null): string {
  if (!expiresAt) return "Expiry unavailable";
  const date = new Date(expiresAt);
  if (Number.isNaN(date.getTime())) return "Expiry unavailable";
  return `Expires ${date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  })}`;
}

export function OpenNegotiationsSheet({
  conflict,
  isRetrying,
  onClose,
  onOpenNegotiation,
  onRetry,
}: OpenNegotiationsSheetProps) {
  return (
    <Sheet
      visible={conflict !== null}
      title="Open negotiations"
      onClose={onClose}
    >
      {conflict ? (
        <>
          <Text style={styles.intro}>
            This listing has {conflict.count} open{" "}
            {conflict.count === 1 ? "negotiation" : "negotiations"}. Complete or
            withdraw them first, then unlist the listing.
          </Text>
          {conflict.negotiations.map((negotiation) => (
            <View
              key={negotiation.negotiationId}
              style={styles.negotiationCard}
            >
              <Text style={styles.party}>
                Buyer: {negotiation.buyer.name}
                {negotiation.buyer.firmName
                  ? ` · ${negotiation.buyer.firmName}`
                  : ""}
              </Text>
              <Text style={styles.party}>
                Seller: {negotiation.seller.name}
                {negotiation.seller.firmName
                  ? ` · ${negotiation.seller.firmName}`
                  : ""}
              </Text>
              <Text style={styles.details}>
                Latest offer {priceLabel(negotiation.lastPrice)} ·{" "}
                {bagsLabel(negotiation.bags)}
              </Text>
              <Text style={styles.expiry}>
                {expiryLabel(negotiation.expiresAt)}
              </Text>
              <Pressable
                style={({ pressed }) => [
                  styles.openButton,
                  pressed && styles.pressed,
                ]}
                onPress={() => onOpenNegotiation(negotiation.negotiationId)}
                accessibilityRole="button"
                accessibilityLabel={`Open negotiation with ${negotiation.buyer.name}`}
              >
                <Text style={styles.openButtonText}>Open negotiation</Text>
              </Pressable>
            </View>
          ))}
          <Pressable
            style={({ pressed }) => [
              styles.retryButton,
              pressed && !isRetrying && styles.pressed,
              isRetrying && styles.busyButton,
            ]}
            onPress={onRetry}
            disabled={isRetrying}
            accessibilityRole="button"
            accessibilityLabel="Try unlisting again"
          >
            {isRetrying ? (
              <ActivityIndicator color={colors.onPrimary} />
            ) : (
              <Text style={styles.retryText}>Try unlisting again</Text>
            )}
          </Pressable>
        </>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  intro: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
  },
  negotiationCard: {
    gap: spacing.xs,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.background,
  },
  party: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
  },
  details: {
    fontSize: 13,
    color: colors.text,
  },
  expiry: {
    fontSize: 12,
    color: colors.muted,
  },
  openButton: {
    minHeight: 42,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 21,
    marginTop: spacing.xs,
  },
  openButtonText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: "700",
  },
  retryButton: {
    minHeight: 50,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 25,
    backgroundColor: colors.dangerText,
  },
  retryText: {
    color: colors.onPrimary,
    fontSize: 15,
    fontWeight: "700",
  },
  busyButton: {
    opacity: 0.7,
  },
  pressed: {
    opacity: 0.7,
  },
});
