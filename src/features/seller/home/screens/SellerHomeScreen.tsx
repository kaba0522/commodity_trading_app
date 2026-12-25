import { Button } from "@/components/ui/Button";
import { bagsLabel, priceLabel } from "@/core/utils/format";
import {
  useSellerHome,
  type HomeFilter,
  type HomeRow,
} from "@/features/seller/home/hooks/useSellerHome";
import { RateEditSheet } from "@/features/seller/listings/components/RateEditSheet";
import { colors } from "@/theme/colors";
import { spacing } from "@/theme/spacing";
import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

interface CategoryGroup {
  category: string;
  rows: HomeRow[];
}

/**
 * Seller home (`isHome` in Seller App.html → "My Listings"): expiry countdown,
 * Live / Needs-price filters, listings grouped by category with an inline
 * rate sheet on the price, Bulk edit in the header and an add-listing FAB.
 */
export function SellerHomeScreen() {
  const { filter: filterParam } = useLocalSearchParams<{ filter?: string }>();
  const [filter, setFilter] = useState<HomeFilter>(null);
  const [rateTarget, setRateTarget] = useState<HomeRow | null>(null);
  const {
    rows,
    unlistedCount,
    liveCount,
    needsCount,
    allPriced,
    expired,
    expiryLabel,
    isLoading,
    error,
    retry,
    savingId,
    savedId,
    saveError,
    savePrice,
    clearSaveError,
  } = useSellerHome();

  // Prototype `homeFilter`: a "needs" filter that just became empty clears itself.
  const activeFilter: HomeFilter =
    filterParam === "unlisted"
      ? "unlisted"
      : needsCount === 0 && filter === "needs"
        ? null
        : filter;

  function toggleFilter(target: Exclude<HomeFilter, null>) {
    router.setParams({ filter: undefined });
    setFilter((current) => (current === target ? null : target));
  }
  const visibleRows = useMemo(
    () =>
      activeFilter === "live"
        ? rows.filter((r) => !r.unlisted && r.price !== null)
        : activeFilter === "needs"
          ? rows.filter((r) => !r.unlisted && r.price === null)
          : activeFilter === "unlisted"
            ? rows.filter((r) => r.unlisted)
            : rows.filter((r) => !r.unlisted),
    [rows, activeFilter],
  );

  const groups = useMemo<CategoryGroup[]>(() => {
    const out: CategoryGroup[] = [];
    for (const row of visibleRows) {
      let group = out.find((g) => g.category === row.category);
      if (!group) {
        group = { category: row.category, rows: [] };
        out.push(group);
      }
      group.rows.push(row);
    }
    return out;
  }, [visibleRows]);

  function openListing(row: HomeRow) {
    router.push({ pathname: "/listing/[id]", params: { id: row.id } });
  }

  function openRateSheet(row: HomeRow) {
    clearSaveError();
    setRateTarget(row);
  }

  function closeRateSheet() {
    setRateTarget(null);
    clearSaveError();
  }

  async function handleSaveRate(price: number): Promise<boolean> {
    if (!rateTarget) return false;
    const saved = await savePrice(rateTarget.id, price);
    if (saved) setRateTarget(null);
    return saved;
  }

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: spacing.md }]}
      >
        <View style={styles.header}>
          <View style={styles.titleBlock}>
            <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit>
              My Listings
            </Text>
            <View
              style={[styles.tag, expired ? styles.tagExpired : styles.tagLive]}
            >
              <Text
                style={[styles.tagText, expired ? styles.tagTextExpired : null]}
              >
                {expiryLabel}
              </Text>
            </View>
          </View>
          <Pressable
            style={({ pressed }) => [
              styles.bulkButton,
              pressed && styles.pressed,
            ]}
            onPress={() => router.push("/bulk-edit")}
            accessibilityRole="button"
            accessibilityLabel="Bulk edit prices"
          >
            <Text style={styles.bulkButtonText}>Bulk edit</Text>
          </Pressable>
        </View>

        {/* {expired ? (
          <View style={styles.expiredCard}>
            <Text style={styles.expiredTitle}>Prices cleared at 2:00 AM</Text>
            <Text style={styles.expiredBody}>
              Yesterday&apos;s listings are kept, just waiting on fresh prices
              for today.
            </Text>
            <View style={styles.expiredAction}>
              <Button
                title="Add today's prices"
                onPress={() => router.push("/bulk-edit")}
              />
            </View>
          </View>
        ) : null} */}

        <View style={styles.filters}>
          <Pressable
            style={[
              styles.filterCard,
              activeFilter === "live" && styles.filterCardLive,
            ]}
            onPress={() => toggleFilter("live")}
            accessibilityRole="button"
            accessibilityState={{ selected: activeFilter === "live" }}
            accessibilityLabel={`Show live listings, ${liveCount}`}
          >
            <Text
              style={[
                styles.filterCount,
                activeFilter === "live" && styles.filterTextOn,
              ]}
            >
              {liveCount}
            </Text>
            <Text
              style={[
                styles.filterLabel,
                activeFilter === "live" && styles.filterTextOn,
              ]}
            >
              Live
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.filterCard,
              styles.filterCardNeeds,
              allPriced && styles.filterCardAllPriced,
              activeFilter === "needs" && styles.filterCardNeedsOn,
            ]}
            onPress={() => toggleFilter("needs")}
            disabled={allPriced}
            accessibilityRole="button"
            accessibilityState={{ selected: activeFilter === "needs" }}
            accessibilityLabel={
              allPriced
                ? "All listings are priced"
                : `Show listings needing a price, ${needsCount}`
            }
          >
            <Text
              style={[
                styles.filterCount,
                styles.filterNeedsText,
                allPriced && styles.filterAllPricedText,
                activeFilter === "needs" && styles.filterTextOn,
              ]}
            >
              {needsCount}
            </Text>
            <Text
              style={[
                styles.filterLabel,
                styles.filterNeedsText,
                allPriced && styles.filterAllPricedText,
                activeFilter === "needs" && styles.filterTextOn,
              ]}
              numberOfLines={1}
            >
              {allPriced ? "All priced ✓" : "Needs price"}
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.filterCard,
              styles.filterCardUnlisted,
              activeFilter === "unlisted" && styles.filterCardLive,
            ]}
            onPress={() => toggleFilter("unlisted")}
            accessibilityRole="button"
            accessibilityState={{ selected: activeFilter === "unlisted" }}
            accessibilityLabel={`Show unlisted listings, ${unlistedCount}`}
          >
            <Text
              style={[
                styles.filterCount,
                activeFilter === "unlisted" && styles.filterTextOn,
              ]}
            >
              {unlistedCount}
            </Text>
            <Text
              style={[
                styles.filterLabel,
                activeFilter === "unlisted" && styles.filterTextOn,
              ]}
              numberOfLines={1}
            >
              Unlisted
            </Text>
          </Pressable>
        </View>

        {isLoading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.centerText}>Loading your listings…</Text>
          </View>
        ) : error ? (
          <View style={styles.center}>
            <Text style={styles.errorText}>{error}</Text>
            <Button title="Retry" variant="secondary" onPress={retry} />
          </View>
        ) : (
          <>
            {groups.map((group) => (
              <View key={group.category} style={styles.group}>
                <View style={styles.groupHeader}>
                  <Text style={styles.groupTitle}>{group.category}</Text>
                </View>
                <View style={styles.groupBody}>
                  {group.rows.map((row, i) => (
                    <View
                      key={row.id}
                      style={[styles.row, i > 0 && styles.rowDivider]}
                    >
                      <View style={styles.rowBadge}>
                        <Text style={styles.rowBadgeText} numberOfLines={2}>
                          {row.item}
                        </Text>
                      </View>
                      <Pressable
                        style={styles.rowMain}
                        onPress={() => openListing(row)}
                        accessibilityRole="button"
                        accessibilityLabel={`Open ${row.item}`}
                      >
                        {row.quality ? (
                          <Text style={styles.rowQuality} numberOfLines={1}>
                            {row.quality.replace(/_/g, " ")}
                          </Text>
                        ) : null}
                        {row.bags > 0 ? (
                          <Text style={styles.rowBags}>
                            {bagsLabel(row.bags)}
                          </Text>
                        ) : null}
                      </Pressable>
                      {row.unlisted ? (
                        <Pressable
                          style={styles.relistButton}
                          onPress={() =>
                            router.push({
                              pathname: "/add-listing-form",
                              params: { relistId: row.id },
                            })
                          }
                          accessibilityRole="button"
                          accessibilityLabel={`Relist ${row.item}`}
                        >
                          <Text style={styles.relistButtonText}>Relist</Text>
                        </Pressable>
                      ) : (
                        <Pressable
                          style={styles.rowPrice}
                          onPress={() => openRateSheet(row)}
                          accessibilityRole="button"
                          accessibilityLabel={`${row.price === null ? "Add" : "Edit"} rate for ${row.item}`}
                        >
                          <Text
                            style={[
                              styles.priceText,
                              row.price === null
                                ? styles.addRateButton
                                : styles.priceValue,
                            ]}
                          >
                            {row.price === null
                              ? "Add Rate"
                              : priceLabel(row.price)}
                          </Text>
                          {row.price === null ? (
                            <Text style={styles.priceHint}>
                              to Make it Live
                            </Text>
                          ) : null}
                          {savedId === row.id ? (
                            <Text style={styles.savedHint}>✓ Saved</Text>
                          ) : null}
                        </Pressable>
                      )}
                    </View>
                  ))}
                </View>
              </View>
            ))}

            {visibleRows.length === 0 ? (
              <Text style={styles.empty}>
                {activeFilter === "unlisted"
                  ? "You have no unlisted listings."
                  : rows.length === 0
                    ? "No listings yet — tap + to add your first one."
                    : "Nothing here right now."}
              </Text>
            ) : null}
          </>
        )}

        {/* <View style={styles.moreRow}>
          <Pressable
            onPress={() => router.push("/scan")}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Scan a price sheet"
          >
            <Text style={styles.moreLink}>Scan sheet</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push("/bulk-upload")}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Bulk upload a spreadsheet"
          >
            <Text style={styles.moreLink}>Bulk upload (.xlsx)</Text>
          </Pressable>
        </View> */}
      </ScrollView>

      <Pressable
        style={({ pressed }) => [styles.fab, pressed && styles.pressed]}
        onPress={() => router.push("/add-listing-form")}
        accessibilityRole="button"
        accessibilityLabel="Add listing"
      >
        <Text style={styles.fabPlus}>+</Text>
      </Pressable>

      {rateTarget ? (
        <RateEditSheet
          key={`${rateTarget.id}-${rateTarget.price}`}
          visible
          category={rateTarget.category}
          weight={rateTarget.weight}
          item={rateTarget.item}
          price={rateTarget.price}
          saving={savingId === rateTarget.id}
          error={saveError}
          onClose={closeRateSheet}
          onSave={handleSaveRate}
        />
      ) : null}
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
    paddingHorizontal: 20,
    paddingBottom: 120,
    gap: spacing.md,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
    gap: spacing.sm,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    color: colors.text,
  },
  tag: {
    alignSelf: "flex-start",
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  tagLive: {
    backgroundColor: colors.accent2Tint,
  },
  tagExpired: {
    borderWidth: 1,
    borderColor: colors.primary,
  },
  tagText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.accent2Dark,
  },
  tagTextExpired: {
    color: colors.primary,
  },
  bulkButton: {
    flexShrink: 0,
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  bulkButtonText: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.onPrimary,
  },
  pressed: {
    opacity: 0.7,
  },
  expiredCard: {
    gap: spacing.sm,
    backgroundColor: colors.primaryTint,
    borderRadius: 16,
    padding: spacing.md,
  },
  expiredTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: colors.primaryDark,
  },
  expiredBody: {
    fontSize: 13.5,
    color: colors.text,
  },
  expiredAction: {
    alignSelf: "flex-start",
  },
  filters: {
    flexDirection: "row",
    gap: 6,
  },
  filterCard: {
    flex: 1,
    minWidth: 0,
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 4,
    paddingVertical: 8,
  },
  filterCardLive: {
    backgroundColor: colors.primaryDark,
    borderColor: colors.primaryDark,
  },
  filterCardNeeds: {
    backgroundColor: colors.dangerBg,
    borderColor: colors.danger,
  },
  filterCardUnlisted: {
    backgroundColor: colors.surface,
  },
  filterCardNeedsOn: {
    backgroundColor: colors.danger,
    borderColor: colors.danger,
  },
  filterCardAllPriced: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
  },
  filterCount: {
    fontSize: 20,
    fontWeight: "800",
    lineHeight: 26,
    color: colors.text,
  },
  filterLabel: {
    fontSize: 10.5,
    fontWeight: "600",
    lineHeight: 14,
    color: colors.text,
    textAlign: "center",
  },
  filterNeedsText: {
    color: colors.danger,
  },
  filterAllPricedText: {
    color: colors.success,
  },
  filterTextOn: {
    color: colors.onPrimary,
  },
  center: {
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.xl,
  },
  centerText: {
    fontSize: 13,
    color: colors.muted,
  },
  errorText: {
    fontSize: 13,
    color: colors.danger,
    textAlign: "center",
  },
  group: {
    marginTop: 2,
  },
  groupHeader: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderBottomWidth: 0,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  groupTitle: {
    fontSize: 13.5,
    fontWeight: "700",
    color: colors.text,
  },
  groupBody: {
    borderWidth: 1,
    borderColor: colors.border,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
    overflow: "hidden",
    backgroundColor: colors.background,
  },
  row: {
    flexDirection: "row",
    alignItems: "stretch",
    minHeight: 68,
    backgroundColor: colors.background,
  },
  rowDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  rowBadge: {
    width: 64,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primaryTint,
    padding: 4,
  },
  rowBadgeText: {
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
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
    textTransform: "capitalize",
  },
  rowBags: {
    fontSize: 11,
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
  priceText: {
    fontSize: 17,
    fontWeight: "700",
    lineHeight: 21,
    color: colors.text,
  },
  priceValue: {
    overflow: "hidden",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: colors.primaryTint,
    fontSize: 14,
    color: colors.primaryDark,
  },
  addRateButton: {
    overflow: "hidden",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: colors.dangerBg,
    color: colors.danger,
    fontSize: 13,
  },
  relistButton: {
    alignSelf: "center",
    marginHorizontal: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: colors.primary,
  },
  relistButtonText: {
    color: colors.onPrimary,
    fontSize: 12,
    fontWeight: "700",
  },
  priceHint: {
    fontSize: 10.5,
    fontWeight: "500",
    color: colors.muted,
  },
  savedHint: {
    fontSize: 11.5,
    fontWeight: "700",
    color: colors.success,
  },
  empty: {
    fontSize: 14,
    color: colors.muted,
    textAlign: "center",
    paddingVertical: 20,
  },
  moreRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: spacing.lg,
    paddingTop: spacing.sm,
  },
  moreLink: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.primary,
  },
  fab: {
    position: "absolute",
    right: 24,
    bottom: 24,
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "0 4px 16px rgba(0,0,0,0.25)",
  },
  fabPlus: {
    fontSize: 32,
    fontWeight: "300",
    lineHeight: 34,
    marginTop: -2,
    color: colors.onPrimary,
  },
});
