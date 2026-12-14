import { getFriendlyApiError } from "@/core/api/client";
import { bagsLabel, priceLabel } from "@/core/utils/format";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { requirementsApi } from "@/features/buyer/requirements/api/requirementsApi";
import { catalogApi } from "@/features/shared/catalog/api/catalogApi";
import type { BuyerRequirement } from "@/types/domain";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export type ReqMode = "commodity" | "buyer";
export type ReqCategory = string;

export interface RequirementRow extends BuyerRequirement {
  priceText: string;
  wantsText: string;
  paysText: string;
}

export interface BuyerGroup {
  buyer: string;
  rows: RequirementRow[];
}

interface RequirementCatalogMaps {
  categoryById: Map<string, string>;
  commodityToCategory: Map<string, string>;
  categoryNames: string[];
}

export function toRequirementRow(
  r: BuyerRequirement,
  hideBuyer: boolean,
): RequirementRow {
  return {
    ...r,
    priceText: priceLabel(r.targetPrice),
    wantsText: hideBuyer
      ? `wants ${bagsLabel(r.bags)}`
      : `${r.buyer} · wants ${bagsLabel(r.bags)}`,
    paysText: r.paymentTerms ? `Pays in ${r.paymentTerms}` : "Terms on request",
  };
}

/**
 * Seller buyer-requirements (Seller App.html `isRequirements`):
 * By Commodity rows grouped under every category, By Buyer sections with name search.
 * Live backend only — requirement-flagged entries of GET `/listings` plus
 * categories from GET `/commodity-categories` (derived fallback).
 */
export function useRequirementsBrowse() {
  const { runWithAuth } = useAuth();
  const [mode, setMode] = useState<ReqMode>("commodity");
  const [buyerSearch, setBuyerSearch] = useState("");
  const [debouncedBuyerSearch, setDebouncedBuyerSearch] = useState("");
  const [collapsed, setCollapsed] = useState<readonly string[]>([]);
  const [source, setSource] = useState<BuyerRequirement[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const requestId = useRef(0);
  const pageRef = useRef(1);
  const loadingMoreRef = useRef(false);
  const catalogMapsRef = useRef<RequirementCatalogMaps | undefined>(undefined);
  const listingParams = useMemo(
    () =>
      mode === "buyer"
        ? { search: debouncedBuyerSearch, sort: true }
        : undefined,
    [debouncedBuyerSearch, mode],
  );

  useEffect(() => {
    const timer = setTimeout(
      () => setDebouncedBuyerSearch(buyerSearch.trim()),
      300,
    );
    return () => clearTimeout(timer);
  }, [buyerSearch]);

  const load = useCallback(async () => {
    const currentRequestId = ++requestId.current;
    pageRef.current = 1;
    loadingMoreRef.current = false;
    setSource([]);
    setIsLoading(true);
    setIsLoadingMore(false);
    setError(null);
    setLoadMoreError(null);
    setHasMore(false);
    try {
      let catalogMaps = catalogMapsRef.current;
      if (!catalogMaps) {
        const categoryById = new Map<string, string>();
        const commodityToCategory = new Map<string, string>();
        let categoryNames: string[] = [];
        let catalogsLoaded = false;
        try {
          const [catalogCategories, commodities] = await runWithAuth((token) =>
            Promise.all([
              catalogApi.getCommodityCategories(token),
              catalogApi.getCommodities(token),
            ]),
          );
          catalogsLoaded = true;
          categoryNames = catalogCategories.map((category) => category.name);
          for (const catalogCategory of catalogCategories) {
            categoryById.set(catalogCategory.id, catalogCategory.name);
          }
          for (const commodity of commodities) {
            const categoryName =
              categoryById.get(commodity.categoryId) || commodity.categoryName;
            if (categoryName) commodityToCategory.set(commodity.id, categoryName);
          }
        } catch {
          // Embedded category names remain usable if catalogs are unavailable.
        }
        catalogMaps = { categoryById, commodityToCategory, categoryNames };
        if (catalogsLoaded) catalogMapsRef.current = catalogMaps;
      }

      const page = await runWithAuth((token) =>
        requirementsApi.listPage(token, 1, {
          ...catalogMaps,
          ...listingParams,
        }),
      );
      if (requestId.current !== currentRequestId) return;
      pageRef.current = 1;
      setSource(page.requirements);
      setHasMore(page.totalPages > 1);
      setCategories((current) => [
        ...new Set([
          ...(catalogMaps?.categoryNames ?? current),
          ...page.requirements.map((requirement) => requirement.category),
        ]),
      ]);
    } catch (e) {
      if (requestId.current === currentRequestId) {
        setError(getFriendlyApiError(e, "Could not load buyer requirements"));
      }
    } finally {
      if (requestId.current === currentRequestId) setIsLoading(false);
    }
  }, [listingParams, runWithAuth]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!cancelled) await load();
    })();
    return () => {
      cancelled = true;
      requestId.current += 1;
    };
  }, [load]);

  const loadMore = useCallback(async () => {
    if (!hasMore || isLoading || loadingMoreRef.current) return;

    loadingMoreRef.current = true;
    const currentRequestId = requestId.current;
    const nextPage = pageRef.current + 1;
    setIsLoadingMore(true);
    setLoadMoreError(null);
    let succeeded = false;
    try {
      const page = await runWithAuth((token) =>
        requirementsApi.listPage(token, nextPage, {
          ...catalogMapsRef.current,
          ...listingParams,
        }),
      );
      if (requestId.current !== currentRequestId) return;
      pageRef.current = nextPage;
      setSource((current) => {
        const seen = new Set(current.map((requirement) => String(requirement.id)));
        const nextRequirements = page.requirements.filter((requirement) => {
          const id = String(requirement.id);
          if (seen.has(id)) return false;
          seen.add(id);
          return true;
        });
        return [...current, ...nextRequirements];
      });
      setCategories((current) => [
        ...new Set([
          ...current,
          ...page.requirements.map((requirement) => requirement.category),
        ]),
      ]);
      setHasMore(nextPage < page.totalPages);
      succeeded = true;
    } catch (e) {
      if (requestId.current === currentRequestId) {
        setLoadMoreError(
          getFriendlyApiError(e, "Could not load more buyer requirements"),
        );
      }
    } finally {
      if (requestId.current === currentRequestId) {
        setIsLoadingMore(false);
        loadingMoreRef.current = !succeeded;
      }
    }
  }, [hasMore, isLoading, listingParams, runWithAuth]);

  const retryLoadMore = useCallback(() => {
    loadingMoreRef.current = false;
    void loadMore();
  }, [loadMore]);

  const rows = useMemo(
    () => source.map((r) => toRequirementRow(r, false)),
    [source],
  );

  const buyerGroups = useMemo(() => {
    return [...new Set(source.map((r) => r.buyer))]
      .sort()
      .map<BuyerGroup>((buyer) => ({
        buyer,
        rows: source
          .filter((r) => r.buyer === buyer)
          .map((r) => toRequirementRow(r, true)),
      }));
  }, [source]);

  function toggleBuyer(buyer: string) {
    setCollapsed((prev) =>
      prev.includes(buyer) ? prev.filter((b) => b !== buyer) : [...prev, buyer],
    );
  }

  return {
    mode,
    setMode,
    buyerSearch,
    setBuyerSearch,
    rows,
    categories,
    totalCount: source.length,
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
    retry: load,
  };
}
