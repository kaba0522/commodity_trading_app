import { ChevronIcon } from "@/components/common/ChevronIcon";
import { ConfirmSheet } from "@/components/common/ConfirmSheet";
import { Button } from "@/components/ui/Button";
import { useMyRequirements } from "@/features/buyer/requirements/hooks/useMyRequirements";
import { colors } from "@/theme/colors";
import { spacing } from "@/theme/spacing";
import { fonts } from "@/theme/typography";
import type { BuyerRequirement } from "@/types/domain";
import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

/**
 * Buyer's active posted requirements with links to their details and withdraw.
 */
export function MyRequirementsScreen() {
  const [filter, setFilter] = useState<"listed" | "unlisted">("listed");
  const {
    items,
    count,
    isLoading,
    error,
    retry,
    withdraw,
    withdrawingId,
    restore,
    restoringId,
  } = useMyRequirements(filter);
  const [pending, setPending] = useState<BuyerRequirement | null>(null);
  const pendingBusy = pending ? withdrawingId === String(pending.id) : false;

  function openForm() {
    router.push("/post-req/new");
  }

  function openDetail(req: BuyerRequirement) {
    router.push({
      pathname: "/post-req/[id]",
      params: {
        id: String(req.id),
        category: req.category,
        item: req.item,
        bags: String(req.bags),
        targetPrice: String(req.targetPrice),
        paymentTerms: req.paymentTerms,
        quality: req.quality ?? "",
        weightKg: req.weightKg != null ? String(req.weightKg) : "",
        location: req.location ?? "",
        notes: req.notes ?? "",
        status: req.status ?? "",
        createdAt: req.createdAt ?? "",
      },
    });
  }

  async function handleSheetConfirm() {
    if (!pending || pendingBusy) return;
    const ok = await withdraw(pending.id);
    if (ok) setPending(null);
  }

  async function handleRestore(req: BuyerRequirement) {
    if (restoringId) return;
    await restore(req.id);
  }

  return (
    <>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: spacing.lg,
            paddingBottom: spacing.xl,
          },
        ]}
      >
        <View style={styles.header}>
          <View style={styles.headerCopy}>
            {/* <Text style={styles.eyebrow}>BUYER DASHBOARD</Text> */}
            <Text style={styles.title}>My requirements</Text>
            <Text style={styles.subtitle}>
              Manage what you need and hear from sellers.
            </Text>
          </View>
          <View style={styles.countBadge}>
            <Text style={styles.count}>{count}</Text>
            <Text style={styles.countLabel}>
              {filter === "unlisted" ? "unlisted" : "listed"}
            </Text>
          </View>
        </View>

        <View style={styles.filterBar}>
          {(["listed", "unlisted"] as const).map((option) => (
            <Pressable
              key={option}
              style={[
                styles.filterButton,
                filter === option && styles.filterButtonActive,
              ]}
              onPress={() => setFilter(option)}
              accessibilityRole="button"
              accessibilityState={{ selected: filter === option }}
            >
              <Text
                style={[
                  styles.filterText,
                  filter === option && styles.filterTextActive,
                ]}
              >
                {option === "listed" ? "Listed" : "Unlisted"}
              </Text>
            </Pressable>
          ))}
        </View>

        {isLoading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.centerText}>Loading your requirements…</Text>
          </View>
        ) : error && items.length === 0 ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateTitle}>Couldn’t load requirements</Text>
            <Text style={styles.centerText}>{error}</Text>
            <Button title="Try again" variant="secondary" onPress={retry} />
          </View>
        ) : items.length === 0 && filter === "unlisted" ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateTitle}>No unlisted requirements</Text>
            <Text style={styles.centerText}>
              Requirements you unlist will appear here. You can restore them
              whenever you’re ready.
            </Text>
          </View>
        ) : items.length === 0 ? (
          <Pressable
            style={({ pressed }) => [
              styles.emptyCard,
              pressed && styles.emptyCardPressed,
            ]}
            onPress={openForm}
            accessibilityRole="button"
            accessibilityLabel="Post a requirement"
          >
            <View style={styles.emptyIcon}>
              <Text style={styles.emptyIconText}>+</Text>
            </View>
            <Text style={styles.emptyTitle}>No requirements yet</Text>
            <Text style={styles.emptyText}>
              Post what you’re looking for and sellers can send offers directly
              to you. Tap + to get started.
            </Text>
          </Pressable>
        ) : (
          <View style={styles.listSection}>
            <View style={styles.listHeading}>
              <Text style={styles.listTitle}>
                {filter === "unlisted"
                  ? "Your unlisted requirements"
                  : "Your posted needs"}
              </Text>
              {/* <Text style={styles.listCount}>{count}</Text> */}
            </View>
            <View style={styles.list}>
              {items.map((req) => {
                const busy =
                  withdrawingId === String(req.id) ||
                  restoringId === String(req.id);
                const details = [
                  req.paymentTerms ? `${req.paymentTerms} terms` : null,
                  req.location,
                ].filter((detail): detail is string => Boolean(detail));

                return (
                  <View key={String(req.id)} style={styles.card}>
                    <View style={styles.cardHeader}>
                      <Text style={styles.categoryText}>{req.category}</Text>
                    </View>
                    <Pressable
                      style={styles.row}
                      onPress={() => openDetail(req)}
                      accessibilityRole="button"
                      accessibilityLabel={`${req.item}, ${req.bags} bags. View requirement details.`}
                    >
                      <View style={styles.rowBadge}>
                        <Text style={styles.rowBadgeText} numberOfLines={2}>
                          {req.item}
                        </Text>
                      </View>
                      <View style={styles.rowMain}>
                        {req.quality ? (
                          <Text style={styles.rowQuality} numberOfLines={1}>
                            {req.quality}
                          </Text>
                        ) : null}
                        <Text style={styles.rowBags} numberOfLines={1}>
                          {req.bags.toLocaleString("en-IN")} bags
                          {req.weightKg != null
                            ? ` · ${req.weightKg} kg / bag`
                            : ""}
                        </Text>
                        {details.length > 0 ? (
                          <Text style={styles.rowDetails} numberOfLines={1}>
                            {details.join(" · ")}
                          </Text>
                        ) : null}
                      </View>
                      <View
                        style={[
                          styles.rowPrice,
                          req.targetPrice <= 0 && styles.rowPriceOpen,
                        ]}
                      >
                        <Text
                          style={[
                            styles.price,
                            req.targetPrice <= 0 && styles.openPrice,
                          ]}
                          numberOfLines={1}
                        >
                          {req.targetPrice > 0
                            ? `₹${req.targetPrice.toLocaleString("en-IN")}`
                            : "View details"}
                        </Text>
                        {req.targetPrice > 0 ? (
                          <Text style={styles.priceUnit}>per bag</Text>
                        ) : (
                          <ChevronIcon color={colors.primary} size={16} />
                        )}
                      </View>
                    </Pressable>

                    <View
                      style={[
                        styles.cardActions,
                        req.targetPrice <= 0 && styles.cardActionsEnd,
                      ]}
                    >
                      {req.targetPrice > 0 ? (
                        <Text style={styles.actionHint}>View requirement</Text>
                      ) : null}
                      <View style={styles.actionButtons}>
                        {filter === "unlisted" ? (
                          <Pressable
                            style={styles.restoreAction}
                            hitSlop={8}
                            disabled={busy || restoringId !== null}
                            onPress={() => void handleRestore(req)}
                            accessibilityRole="button"
                            accessibilityLabel={`Restore ${req.item}`}
                          >
                            <Text
                              style={[
                                styles.restoreText,
                                busy && styles.withdrawBusy,
                              ]}
                            >
                              {busy ? "Restoring…" : "Restore"}
                            </Text>
                          </Pressable>
                        ) : (
                          <Pressable
                            style={styles.withdrawAction}
                            hitSlop={8}
                            disabled={busy}
                            onPress={() => setPending(req)}
                            accessibilityRole="button"
                            accessibilityLabel={`Unlist ${req.item}`}
                          >
                            <Text
                              style={[
                                styles.withdrawText,
                                busy && styles.withdrawBusy,
                              ]}
                            >
                              {busy ? "Unlisting…" : "Unlist"}
                            </Text>
                          </Pressable>
                        )}
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
            {error ? <Text style={styles.errorText}>{error}</Text> : null}
          </View>
        )}
      </ScrollView>

      <Pressable
        style={({ pressed }) => [
          styles.fab,
          { bottom: spacing.md },
          pressed && styles.fabPressed,
        ]}
        onPress={openForm}
        accessibilityRole="button"
        accessibilityLabel="Post a requirement"
      >
        <Text style={styles.fabPlus}>+</Text>
      </Pressable>

      <ConfirmSheet
        visible={pending !== null}
        title="Unlist requirement?"
        message={
          pending
            ? `${pending.item} — ${pending.bags} bags will be taken off the market.`
            : ""
        }
        confirmTitle="Unlist"
        cancelTitle="Keep"
        error={error}
        isBusy={pendingBusy}
        onConfirm={() => void handleSheetConfirm()}
        onCancel={() => {
          if (!pendingBusy) setPending(null);
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingBottom: 96,
    gap: spacing.lg,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  headerCopy: {
    flex: 1,
    gap: spacing.xs,
  },
  eyebrow: {
    fontFamily: fonts.bodyBold,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1,
    color: colors.primary,
  },
  title: {
    fontFamily: fonts.heading,
    fontSize: 25,
    fontWeight: "800",
    color: colors.text,
  },
  subtitle: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 19,
    color: colors.muted,
  },
  countBadge: {
    minWidth: 66,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    backgroundColor: colors.primaryTint,
    borderRadius: 14,
  },
  count: {
    fontFamily: fonts.bodyBold,
    fontSize: 20,
    fontWeight: "800",
    color: colors.primaryDark,
  },
  countLabel: {
    fontFamily: fonts.body,
    fontSize: 10,
    color: colors.primaryDark,
  },
  filterBar: {
    flexDirection: "row",
    padding: 4,
    gap: 4,
    backgroundColor: colors.surface,
    borderRadius: 12,
  },
  filterButton: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 40,
    borderRadius: 9,
  },
  filterButtonActive: {
    backgroundColor: colors.card,
    boxShadow: "0 1px 3px rgba(0,0,0,0.12)",
  },
  filterText: {
    fontFamily: fonts.bodyBold,
    fontSize: 13,
    fontWeight: "600",
    color: colors.muted,
  },
  filterTextActive: {
    color: colors.primaryDark,
  },
  listSection: {
    gap: spacing.sm,
  },
  listHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 2,
  },
  listTitle: {
    fontFamily: fonts.bodyBold,
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
  },
  listCount: {
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    color: colors.muted,
  },
  list: {
    gap: spacing.md,
  },
  card: {
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
  },
  cardHeader: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  categoryText: {
    fontFamily: fonts.bodyBold,
    fontSize: 13.5,
    fontWeight: "700",
    color: colors.text,
  },
  row: {
    flexDirection: "row",
    alignItems: "stretch",
    minHeight: 68,
    backgroundColor: colors.background,
  },
  rowBadge: {
    width: 64,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primaryTint,
    padding: 4,
  },
  rowBadgeText: {
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    fontWeight: "700",
    lineHeight: 13,
    textAlign: "center",
    color: colors.primaryDark,
  },
  rowMain: {
    flex: 1,
    minWidth: 0,
    justifyContent: "center",
    gap: 2,
    paddingVertical: 8,
    paddingLeft: 12,
  },
  rowQuality: {
    fontFamily: fonts.body,
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
    textTransform: "capitalize",
  },
  rowBags: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.muted,
  },
  rowDetails: {
    fontFamily: fonts.body,
    fontSize: 10.5,
    color: colors.muted,
  },
  rowPrice: {
    minWidth: 100,
    flexShrink: 0,
    alignItems: "flex-end",
    justifyContent: "center",
    gap: 3,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  rowPriceOpen: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 4,
    minWidth: 0,
    paddingHorizontal: 10,
  },
  price: {
    fontFamily: fonts.bodyBold,
    fontSize: 17,
    fontWeight: "700",
    lineHeight: 21,
    color: colors.text,
    textDecorationLine: "underline",
    textDecorationStyle: "solid",
  },
  openPrice: {
    fontSize: 12,
    color: colors.primary,
    textDecorationLine: "none",
  },
  priceUnit: {
    fontFamily: fonts.body,
    fontSize: 10.5,
    color: colors.muted,
  },
  actionHint: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.muted,
  },
  cardActions: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: spacing.md,
  },
  cardActionsEnd: {
    justifyContent: "flex-end",
  },
  actionButtons: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  editAction: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    backgroundColor: colors.primary,
    borderRadius: 8,
  },
  editText: {
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    fontWeight: "600",
    color: colors.onPrimary,
  },
  withdrawAction: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    backgroundColor: colors.dangerBg,
    borderRadius: 8,
  },
  restoreAction: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    backgroundColor: colors.primaryTint,
    borderRadius: 8,
  },
  restoreText: {
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    fontWeight: "600",
    color: colors.primaryDark,
  },
  withdrawText: {
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    fontWeight: "600",
    color: colors.dangerText,
  },
  withdrawBusy: {
    opacity: 0.6,
  },
  center: {
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.xl,
  },
  centerText: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.muted,
    textAlign: "center",
  },
  stateCard: {
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.lg,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
  },
  stateTitle: {
    fontFamily: fonts.bodyBold,
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
  },
  emptyCard: {
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.lg,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
  },
  emptyCardPressed: {
    opacity: 0.8,
  },
  emptyIcon: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primaryTint,
    borderRadius: 24,
  },
  emptyIconText: {
    fontSize: 28,
    lineHeight: 32,
    color: colors.primary,
  },
  emptyTitle: {
    fontFamily: fonts.bodyBold,
    fontSize: 17,
    fontWeight: "700",
    color: colors.text,
  },
  emptyText: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 19,
    color: colors.muted,
    textAlign: "center",
  },
  errorText: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.danger,
    textAlign: "center",
  },
  fab: {
    position: "absolute",
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "0 4px 16px rgba(0,0,0,0.25)",
  },
  fabPressed: {
    opacity: 0.8,
  },
  fabPlus: {
    fontSize: 32,
    fontWeight: "300",
    lineHeight: 34,
    marginTop: -2,
    color: colors.onPrimary,
  },
});
