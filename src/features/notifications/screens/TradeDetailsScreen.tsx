import { useTrade } from "@/features/negotiation/hooks/useTrade";
import { bagsLabel, priceLabel } from "@/core/utils/format";
import { Button } from "@/components/ui/Button";
import { FormStatus } from "@/components/ui/FormStatus";
import { colors } from "@/theme/colors";
import { spacing } from "@/theme/spacing";
import { router } from "expo-router";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";

export function TradeDetailsScreen({ tradeId }: { tradeId?: string }) {
  const { trade, isLoading, error, retry } = useTrade(tradeId);

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Trade details</Text>
        {!trade ? (
          <View style={styles.center}>
            {isLoading ? (
              <>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={styles.muted}>Loading trade…</Text>
              </>
            ) : (
              <>
                <FormStatus
                  kind="error"
                  message={error ?? "This trade is no longer available."}
                />
                {error ? (
                  <Button
                    title="Retry"
                    variant="secondary"
                    onPress={() => void retry()}
                  />
                ) : null}
              </>
            )}
          </View>
        ) : (
          <View style={styles.card}>
            <DetailRow label="Item" value={trade.item} />
            {trade.category ? <DetailRow label="Category" value={trade.category} /> : null}
            <DetailRow label="Buyer" value={trade.buyer} />
            <DetailRow label="Seller" value={trade.seller} />
            <DetailRow label="Price" value={priceLabel(trade.price)} />
            <DetailRow label="Quantity" value={bagsLabel(trade.bags)} />
            <DetailRow label="Status" value={trade.status} />
            {trade.brokerName ? <DetailRow label="Broker" value={trade.brokerName} /> : null}
          </View>
        )}
        <Button
          title="Back"
          variant="secondary"
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.replace("/");
          }}
        />
      </ScrollView>
    </View>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flexGrow: 1,
    padding: spacing.lg,
    gap: spacing.md,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    color: colors.text,
  },
  center: {
    minHeight: 220,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  muted: {
    fontSize: 13,
    color: colors.muted,
  },
  card: {
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  label: {
    fontSize: 13,
    color: colors.muted,
  },
  value: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: "600",
    color: colors.text,
    textAlign: "right",
  },
});
