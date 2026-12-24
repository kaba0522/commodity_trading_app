import { CategoryChips } from "@/components/common/CategoryChips";
import { ChevronIcon } from "@/components/common/ChevronIcon";
import { ModeToggle } from "@/components/common/ModeToggle";
import { Button } from "@/components/ui/Button";
import type {
  BrowseBase,
  BrowseRow,
} from "@/features/buyer/browse/hooks/useBrowse";
import { useBrowse } from "@/features/buyer/browse/hooks/useBrowse";
import { colors } from "@/theme/colors";
import { spacing } from "@/theme/spacing";
import { FlashList } from "@shopify/flash-list";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

interface BrowseScreenProps {
  /** Workspace prefix — brokers use their own nested Browse stack. */
  browseBase?: BrowseBase;
}

function listingCountLabel(count: number, partial = false): string {
  return `${count}${partial ? "+" : ""} ${count === 1 ? "listing" : "listings"}`;
}

type BrowseFeedItem =
  | {
      kind: "categoryHeader";
      key: string;
      category: string;
      first: boolean;
    }
  | {
      kind: "commodityListing";
      key: string;
      row: BrowseRow;
      first: boolean;
      last: boolean;
    }
  | {
      kind: "sellerHeader";
      key: string;
      seller: string;
      count: number;
      expanded: boolean;
      partial: boolean;
      first: boolean;
    }
  | {
      kind: "sellerListing";
      key: string;
      row: BrowseRow;
      last: boolean;
    };

/** Buyer/Broker Browse (`isBrowse` in Buyer App.html): By Commodity / By Seller, rows open detail. */
export function BrowseScreen({ browseBase = "/browse" }: BrowseScreenProps) {
  const { seller: sellerParam } = useLocalSearchParams<{ seller?: string }>();
  const {
    categories,
    mode,
    setMode,
    category,
    setCategory,
    sellerSearch,
    setSellerSearch,
    groups,
    sellerGroups,
    sellerListingCounts,
    collapsed,
    toggleSeller,
    isLoading,
    isLoadingMore,
    error,
    loadMoreError,
    hasMore,
    loadMore,
    retryLoadMore,
    retry,
  } = useBrowse();

  const categoryGroups = useMemo(() => {
    const grouped = new Map<string, BrowseRow[]>();
    for (const itemGroup of groups) {
      const rows = grouped.get(itemGroup.category) ?? [];
      grouped.set(itemGroup.category, [...rows, ...itemGroup.rows]);
    }
    return [...grouped].map(([categoryName, rows]) => ({
      category: categoryName,
      rows,
    }));
  }, [groups]);

  const feedItems = useMemo((): BrowseFeedItem[] => {
    if (mode === "commodity") {
      return categoryGroups.flatMap((group, groupIndex) => [
        {
          kind: "categoryHeader" as const,
          key: `category:${group.category}`,
          category: group.category,
          first: groupIndex === 0,
        },
        ...group.rows.map((row, index) => ({
          kind: "commodityListing" as const,
          key: `commodity:${row.id}`,
          row,
          first: index === 0,
          last: index === group.rows.length - 1,
        })),
      ]);
    }

    return sellerGroups.flatMap((group, groupIndex) => {
      const rows = group.itemGroups.flatMap((itemGroup) => itemGroup.rows);
      const expanded = !collapsed.includes(group.seller);
      return [
        {
          kind: "sellerHeader" as const,
          key: `seller:${group.seller}`,
          seller: group.seller,
          count: rows.length,
          expanded,
          partial: hasMore,
          first: groupIndex === 0,
        },
        ...(expanded
          ? rows.map((row, index) => ({
              kind: "sellerListing" as const,
              key: `seller-listing:${row.id}`,
              row,
              last: index === rows.length - 1,
            }))
          : []),
      ];
    });
  }, [categoryGroups, collapsed, hasMore, mode, sellerGroups]);

  // Deep-link from listing detail ("View all listings from X"): switch to
  // By Seller + filter.
  useEffect(() => {
    if (typeof sellerParam === "string" && sellerParam.trim()) {
      setMode("seller");
      setSellerSearch(sellerParam);
    }
  }, [sellerParam, setMode, setSellerSearch]);

  useEffect(() => {
    if (
      mode !== "commodity" ||
      category === "All" ||
      groups.length > 0 ||
      !hasMore ||
      isLoading ||
      isLoadingMore ||
      error ||
      loadMoreError
    ) {
      return;
    }

    let cancelled = false;
    (async () => {
      if (!cancelled) await loadMore();
    })();
    return () => {
      cancelled = true;
    };
  }, [
    category,
    error,
    groups.length,
    hasMore,
    isLoading,
    isLoadingMore,
    loadMoreError,
    loadMore,
    mode,
  ]);

  function openListing(row: BrowseRow) {
    router.push({
      pathname: `${browseBase}/[id]`,
      params: {
        id: String(row.id),
        category: row.category,
        item: row.item,
        quality: row.quality ?? "",
        sellerQuality: row.sellerQuality ?? "",
        weight: row.weight,
        seller: row.seller,
        price: String(row.price),
        bags: String(row.bags ?? ""),
        availableBags:
          row.availableBags != null ? String(row.availableBags) : "",
        paymentTerms:
          row.paymentTerms !== null && row.paymentTerms !== undefined
            ? String(row.paymentTerms)
            : "",
        priceValidUntil: row.priceValidUntil ?? "",
        sellerListingCount: hasMore
          ? ""
          : String(sellerListingCounts[row.seller] ?? 1),
      },
    });
  }

  return (
    <FlashList<BrowseFeedItem>
      data={feedItems}
      keyExtractor={(item) => item.key}
      contentContainerStyle={styles.content}
      ListHeaderComponent={
        <View style={styles.listHeader}>
          <View style={styles.header}>
            <View style={styles.titleBlock}>
              <Text style={styles.title}>Today&apos;s Rates</Text>
            </View>
          </View>
          <ModeToggle
            first="By Commodity"
            second="By Seller"
            value={mode === "commodity" ? "first" : "second"}
            onChange={(value) =>
              setMode(value === "first" ? "commodity" : "seller")
            }
          />
          {mode === "commodity" ? (
            <CategoryChips
              values={categories}
              value={category}
              onChange={setCategory}
            />
          ) : (
            <TextInput
              style={styles.search}
              placeholder="Search seller name"
              placeholderTextColor={colors.muted}
              value={sellerSearch}
              maxLength={100}
              onChangeText={setSellerSearch}
            />
          )}
        </View>
      }
      renderItem={({ item }) => {
        if (item.kind === "categoryHeader") {
          return (
            <View
              style={[
                styles.categoryHeader,
                !item.first && styles.categoryHeaderSpaced,
              ]}
            >
              <Text style={styles.categoryTitle} numberOfLines={1}>
                {item.category}
              </Text>
            </View>
          );
        }

        if (item.kind === "commodityListing") {
          const { row } = item;
          return (
            <Pressable
              style={[
                styles.commodityRow,
                styles.commodityRowBorder,
                !item.first && styles.commodityRowDivider,
                item.last && styles.commodityRowLast,
              ]}
              onPress={() => openListing(row)}
              accessibilityRole="button"
              accessibilityLabel={`${row.seller}, ${row.item}${
                row.qualityText ? `, ${row.qualityText}` : ""
              }${
                row.sellerQuality ? `, brand ${row.sellerQuality}` : ""
              }, ${row.priceText} per bag`}
            >
              <View style={styles.commodityInfo}>
                <Text style={styles.commoditySeller} numberOfLines={1}>
                  {row.seller}
                </Text>
                <Text style={styles.commodityMeta} numberOfLines={1}>
                  {row.item}
                  {row.qualityText ? ` · ${row.qualityText}` : ""}
                  {row.sellerQuality ? ` · ${row.sellerQuality}` : ""}
                </Text>
              </View>
              <View style={styles.commodityPrice}>
                <Text style={styles.sellerListingPrice} numberOfLines={1}>
                  {row.priceText}
                </Text>
              </View>
              <View style={styles.requirementChevron}>
                <ChevronIcon />
              </View>
            </Pressable>
          );
        }

        if (item.kind === "sellerHeader") {
          return (
            <Pressable
              style={[
                styles.sellerHeader,
                item.first && styles.sellerHeaderFirst,
                item.expanded && styles.sellerHeaderExpanded,
              ]}
              onPress={() => toggleSeller(item.seller)}
              accessibilityRole="button"
              accessibilityLabel={`${item.seller}, ${listingCountLabel(item.count, item.partial)}`}
              accessibilityState={{ expanded: item.expanded }}
            >
              <Text style={styles.sellerHeaderTitle} numberOfLines={1}>
                {item.seller}
              </Text>
              <Text style={styles.sellerHeaderMeta} numberOfLines={1}>
                {listingCountLabel(item.count, item.partial)}
              </Text>
              <ChevronIcon
                direction={item.expanded ? "down" : "right"}
                color={colors.primaryDark}
                size={18}
              />
            </Pressable>
          );
        }

        const { row } = item;
        return (
          <Pressable
            style={[
              styles.sellerListingRow,
              !item.last && styles.sellerListingRowBorder,
              item.last && styles.sellerListingRowLast,
            ]}
            onPress={() => openListing(row)}
            accessibilityRole="button"
            accessibilityLabel={`${row.category} ${row.item}${
              row.qualityText ? `, ${row.qualityText}` : ""
            }${
              row.sellerQuality ? `, brand ${row.sellerQuality}` : ""
            }, ${row.priceText} per bag`}
          >
            <View style={styles.sellerListingInfo}>
              <Text style={styles.sellerListingTitle} numberOfLines={1}>
                {row.category} · {row.item}
              </Text>
              {row.qualityText || row.sellerQuality ? (
                <Text style={styles.sellerListingMeta}>
                  {row.qualityText}
                  {row.sellerQuality ? ` · ${row.sellerQuality}` : ""}
                </Text>
              ) : null}
            </View>
            <Text style={styles.sellerListingPrice}>{row.priceText}</Text>
            <View style={styles.requirementChevron}>
              <ChevronIcon />
            </View>
          </Pressable>
        );
      }}
      onEndReached={() => void loadMore()}
      onEndReachedThreshold={0.5}
      ListEmptyComponent={
        error ? (
          <View style={styles.center}>
            <Text style={styles.errorText}>{error}</Text>
            <Button title="Retry" variant="secondary" onPress={retry} />
          </View>
        ) : isLoading || isLoadingMore ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.centerText}>Loading live listings…</Text>
          </View>
        ) : (
          <Text style={styles.empty}>
            {mode === "commodity"
              ? "No live listings in this category yet."
              : "No sellers match that name."}
          </Text>
        )
      }
      ListFooterComponent={
        isLoadingMore ? (
          <ActivityIndicator
            style={styles.paginationLoader}
            color={colors.primary}
          />
        ) : loadMoreError ? (
          <View style={styles.center}>
            <Text style={styles.errorText}>{loadMoreError}</Text>
            <Button
              title="Retry"
              variant="secondary"
              onPress={retryLoadMore}
            />
          </View>
        ) : null
      }
    />
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    backgroundColor: colors.background,
  },
  listHeader: {
    gap: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  titleBlock: {
    gap: 2,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: colors.muted,
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: colors.text,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  search: {
    height: 44,
    backgroundColor: colors.searchBg,
    borderWidth: 1,
    borderColor: colors.searchBorder,
    borderRadius: 10,
    paddingHorizontal: spacing.md,
    paddingVertical: 0,
    fontSize: 14,
    lineHeight: 20,
    color: colors.text,
    textAlign: "left",
    textAlignVertical: "center",
  },
  categoryHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderBottomWidth: 0,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  categoryHeaderSpaced: {
    marginTop: spacing.lg,
  },
  categoryTitle: {
    flexShrink: 1,
    fontSize: 13.5,
    fontWeight: "700",
    color: colors.text,
  },
  categoryCount: {
    flexShrink: 0,
    fontSize: 11,
    fontWeight: "600",
    color: colors.muted,
  },
  categoryBody: {
    borderWidth: 1,
    borderColor: colors.border,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
    overflow: "hidden",
    backgroundColor: colors.background,
  },
  commodityRow: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 68,
    backgroundColor: colors.background,
  },
  commodityRowBorder: {
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: colors.border,
  },
  commodityRowDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  commodityRowLast: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
    overflow: "hidden",
  },
  commodityBadge: {
    width: 64,
    alignSelf: "stretch",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primaryTint,
    padding: 4,
  },
  commodityBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    lineHeight: 13,
    textAlign: "center",
    color: colors.primaryDark,
  },
  commodityInfo: {
    flex: 1,
    minWidth: 0,
    justifyContent: "center",
    gap: 2,
    paddingVertical: 8,
    paddingLeft: 12,
  },
  commoditySeller: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
  },
  commodityMeta: {
    fontSize: 11,
    color: colors.muted,
  },
  commodityPrice: {
    minWidth: 96,
    flexShrink: 0,
    alignItems: "flex-end",
    justifyContent: "center",
    paddingHorizontal: spacing.sm,
  },
  requirementChevron: {
    marginRight: spacing.sm,
  },
  commodityPriceText: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.primaryDark,
  },
  commodityPriceCaption: {
    fontSize: 10,
    color: colors.muted,
  },
  sellerListingRow: {
    minHeight: 62,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.card,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: colors.border,
  },
  sellerListingRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  sellerListingRowLast: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
    overflow: "hidden",
  },
  sellerHeader: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    marginTop: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
  },
  sellerHeaderFirst: {
    marginTop: 0,
  },
  sellerHeaderExpanded: {
    borderBottomWidth: 0,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  sellerHeaderTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: "700",
    color: colors.primaryDark,
  },
  sellerHeaderMeta: {
    flexShrink: 0,
    fontSize: 11,
    fontWeight: "600",
    color: colors.muted,
  },
  sellerListingInfo: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  sellerListingTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.text,
  },
  sellerListingMeta: {
    fontSize: 11,
    color: colors.muted,
  },
  sellerListingPrice: {
    overflow: "hidden",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: colors.primaryTint,
    fontSize: 14,
    fontWeight: "700",
    color: colors.primaryDark,
  },
  empty: {
    fontSize: 13,
    color: colors.muted,
    textAlign: "center",
    paddingVertical: spacing.md,
  },
  center: {
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.xl,
  },
  paginationLoader: {
    marginVertical: spacing.lg,
  },
  centerText: {
    fontSize: 13,
    color: colors.muted,
  },
  errorText: {
    fontSize: 13.5,
    color: colors.danger,
    textAlign: "center",
  },
});
