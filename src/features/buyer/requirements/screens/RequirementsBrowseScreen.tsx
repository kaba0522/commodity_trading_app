import { CategoryChips } from "@/components/common/CategoryChips";
import { ChevronIcon } from "@/components/common/ChevronIcon";
import { ModeToggle } from "@/components/common/ModeToggle";
import { Button } from "@/components/ui/Button";
import { bagsLabel } from "@/core/utils/format";
import {
  useRequirementsBrowse,
  type RequirementRow,
} from "@/features/buyer/requirements/hooks/useRequirementsBrowse";
import { colors } from "@/theme/colors";
import { spacing } from "@/theme/spacing";
import { FlashList } from "@shopify/flash-list";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

type RequirementFeedItem =
  | {
      kind: "categoryHeader";
      key: string;
      category: string;
      first: boolean;
    }
  | {
      kind: "commodityRequirement";
      key: string;
      row: RequirementRow;
      last: boolean;
    }
  | {
      kind: "buyerHeader";
      key: string;
      buyer: string;
      expanded: boolean;
      first: boolean;
    }
  | {
      kind: "buyerRequirement";
      key: string;
      row: RequirementRow;
      last: boolean;
    };

/** Seller Browse (`isRequirements` in Seller App.html): buyer requirements, By Commodity / By Buyer. */
export function RequirementsBrowseScreen() {
  const { buyer: buyerParam } = useLocalSearchParams<{ buyer?: string }>();
  const {
    mode,
    setMode,
    buyerSearch,
    setBuyerSearch,
    rows,
    categories,
    buyerGroups,
    collapsed,
    toggleBuyer,
    isLoading,
    isLoadingMore,
    error,
    loadMoreError,
    hasMore,
    loadMore,
    retryLoadMore,
    retry,
  } = useRequirementsBrowse();
  const [category, setCategory] = useState("All");
  const categoryValues = useMemo(() => ["All", ...categories], [categories]);
  const filteredRows = useMemo(
    () =>
      category === "All"
        ? rows
        : rows.filter((row) => row.category === category),
    [category, rows],
  );
  const commodityGroups = useMemo(() => {
    const groups = new Map<string, typeof rows>();
    for (const row of filteredRows) {
      const group = groups.get(row.category) ?? [];
      group.push(row);
      groups.set(row.category, group);
    }
    return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [filteredRows]);

  const feedItems = useMemo((): RequirementFeedItem[] => {
    if (mode === "commodity") {
      return commodityGroups.flatMap(([groupCategory, groupRows], index) => [
        {
          kind: "categoryHeader" as const,
          key: `category:${groupCategory}`,
          category: groupCategory,
          first: index === 0,
        },
        ...groupRows.map((row, rowIndex) => ({
          kind: "commodityRequirement" as const,
          key: `commodity:${row.id}`,
          row,
          last: rowIndex === groupRows.length - 1,
        })),
      ]);
    }

    return buyerGroups.flatMap((group, index) => {
      const expanded = !collapsed.includes(group.buyer);
      return [
        {
          kind: "buyerHeader" as const,
          key: `buyer:${group.buyer}`,
          buyer: group.buyer,
          expanded,
          first: index === 0,
        },
        ...(expanded
          ? group.rows.map((row, rowIndex) => ({
              kind: "buyerRequirement" as const,
              key: `buyer-requirement:${row.id}`,
              row,
              last: rowIndex === group.rows.length - 1,
            }))
          : []),
      ];
    });
  }, [buyerGroups, collapsed, commodityGroups, mode]);

  // Deep-link from requirement detail ("View all requirements from X",
  // `buyerRequirements` screen in Seller App.html): switch to By Buyer + filter.
  useEffect(() => {
    if (typeof buyerParam === "string" && buyerParam.trim()) {
      setMode("buyer");
      setBuyerSearch(buyerParam);
    }
  }, [buyerParam, setBuyerSearch, setMode]);

  useEffect(() => {
    if (
      mode !== "commodity" ||
      category === "All" ||
      commodityGroups.length > 0 ||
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
    commodityGroups.length,
    error,
    hasMore,
    isLoading,
    isLoadingMore,
    loadMore,
    loadMoreError,
    mode,
  ]);

  function openRequirement(row: (typeof rows)[number]) {
    router.push({
      pathname: "/requirements/[id]",
      params: {
        id: String(row.id),
        category: row.category,
        item: row.item,
        buyer: row.buyer,
        bags: String(row.bags),
        targetPrice: String(row.targetPrice),
        paymentTerms: row.paymentTerms,
        quality: row.quality ?? "",
        weightKg: row.weightKg != null ? String(row.weightKg) : "",
        location: row.location ?? "",
        notes: row.notes ?? "",
      },
    });
  }

  return (
    <FlashList<RequirementFeedItem>
      data={feedItems}
      keyExtractor={(item) => item.key}
      contentContainerStyle={styles.content}
      ListHeaderComponent={
        <View style={styles.listHeader}>
          <Text style={styles.title}>Buyer Requirements</Text>
          <Text style={styles.subtitle}>
            Buyers looking to buy — offer to sell to them directly.
          </Text>
          <ModeToggle
            first="By Commodity"
            second="By Buyer"
            value={mode === "commodity" ? "first" : "second"}
            onChange={(value) =>
              setMode(value === "first" ? "commodity" : "buyer")
            }
          />
          {mode === "commodity" ? (
            <CategoryChips
              values={categoryValues}
              value={category}
              onChange={setCategory}
            />
          ) : (
            <TextInput
              style={styles.search}
              placeholder="Search buyer name, firm or phone"
              placeholderTextColor={colors.muted}
              value={buyerSearch}
              maxLength={100}
              onChangeText={setBuyerSearch}
            />
          )}
        </View>
      }
      renderItem={({ item }) => {
        if (item.kind === "categoryHeader") {
          return (
            <View
              style={[
                styles.groupHeader,
                !item.first && styles.groupHeaderSpaced,
              ]}
            >
              <Text style={styles.groupTitle}>{item.category}</Text>
            </View>
          );
        }

        if (item.kind === "commodityRequirement") {
          const { row } = item;
          return (
            <Pressable
              style={[
                styles.requirementRow,
                item.last && styles.lastRow,
              ]}
              onPress={() => openRequirement(row)}
              accessibilityRole="button"
              accessibilityLabel={`${row.buyer}, ${row.item}${
                row.quality ? `, ${row.quality.replace(/_/g, " ")}` : ""
              }, ${bagsLabel(row.bags)}`}
            >
              <View style={styles.requirementInfo}>
                <Text style={styles.buyerName} numberOfLines={1}>
                  {row.buyer}
                </Text>
                <Text style={styles.requirementMeta} numberOfLines={1}>
                  {row.item}
                  {row.quality ? ` · ${row.quality.replace(/_/g, " ")}` : ""}
                  {` · ${bagsLabel(row.bags)}`}
                </Text>
              </View>
              <View style={styles.requirementChevron}>
                <ChevronIcon />
              </View>
            </Pressable>
          );
        }

        if (item.kind === "buyerHeader") {
          return (
            <Pressable
              style={[
                styles.buyerHeader,
                item.first && styles.buyerHeaderFirst,
                item.expanded && styles.buyerHeaderExpanded,
              ]}
              onPress={() => toggleBuyer(item.buyer)}
              accessibilityRole="button"
              accessibilityLabel={item.buyer}
              accessibilityState={{ expanded: item.expanded }}
            >
              <Text style={styles.buyerHeaderTitle} numberOfLines={1}>
                {item.buyer}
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
              styles.buyerRequirementRow,
              !item.last && styles.buyerRequirementRowBorder,
              item.last && styles.buyerRequirementRowLast,
            ]}
            onPress={() => openRequirement(row)}
            accessibilityRole="button"
            accessibilityLabel={`${row.category} ${row.item}, ${bagsLabel(row.bags)}`}
          >
            <View style={styles.buyerRequirementInfo}>
              <Text style={styles.buyerRequirementTitle} numberOfLines={1}>
                {row.category} · {row.item}
              </Text>
              <View style={styles.requirementMetaRow}>
                {row.quality ? (
                  <Text style={styles.requirementMeta} numberOfLines={1}>
                    {row.quality.replace(/_/g, " ")}
                  </Text>
                ) : null}
                <Text style={styles.requirementMeta}>
                  · {bagsLabel(row.bags)}
                </Text>
              </View>
            </View>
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
            <Text style={styles.centerText}>Loading buyer requirements…</Text>
          </View>
        ) : (
          <Text style={styles.empty}>
            {mode === "commodity"
              ? "No buyer requirements in this category yet."
              : "No buyers match that name, firm, or phone."}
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
  title: {
    fontSize: 21,
    fontWeight: "800",
    color: colors.text,
  },
  subtitle: {
    fontSize: 13,
    color: colors.muted,
    marginTop: -spacing.sm,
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
  groupHeaderSpaced: {
    marginTop: spacing.lg,
  },
  groupTitle: {
    fontSize: 13.5,
    fontWeight: "700",
    color: colors.text,
  },
  requirementList: {
    overflow: "hidden",
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
  },
  requirementRow: {
    minHeight: 68,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.card,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderLeftColor: colors.border,
    borderRightColor: colors.border,
  },
  lastRow: {
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
    overflow: "hidden",
  },
  itemBadge: {
    alignSelf: "stretch",
    width: 72,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.sm,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.primaryTint,
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  itemBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    textAlign: "center",
    color: colors.primaryDark,
  },
  requirementInfo: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: spacing.md,
    gap: 3,
  },
  requirementChevron: {
    marginRight: spacing.sm,
  },
  buyerName: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.text,
  },
  requirementMeta: {
    fontSize: 11,
    color: colors.muted,
  },
  requirementMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  buyerRequirementRow: {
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
  buyerRequirementRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  buyerRequirementRowLast: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
    overflow: "hidden",
  },
  buyerHeader: {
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
  buyerHeaderFirst: {
    marginTop: 0,
  },
  buyerHeaderExpanded: {
    borderBottomWidth: 0,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  buyerHeaderTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: "700",
    color: colors.primaryDark,
  },
  buyerRequirementInfo: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  buyerRequirementTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.text,
  },
  buyerRequirementMeta: {
    fontSize: 11,
    color: colors.muted,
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
