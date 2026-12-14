import { getFriendlyApiError } from "@/core/api/client";
import { priceLabel } from "@/core/utils/format";
import { useAuth } from "@/features/auth/hooks/useAuth";
import {
  listingsApi,
  type ListingCatalogMaps,
} from "@/features/seller/listings/api/listingsApi";
import { catalogApi } from "@/features/shared/catalog/api/catalogApi";
import type { Listing } from "@/types/domain";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export type BrowseMode = "commodity" | "seller";

/** Route prefix for the Browse workspace (buyer or broker). */
export type BrowseBase = "/browse" | "/broker/browse";

export interface BrowseRow extends Listing {
  priceText: string;
  qualityText: string;
}

export interface BrowseGroup {
  key: string;
  category: string;
  item: string;
  weight: string;
  rows: BrowseRow[];
}

export interface SellerGroup {
  seller: string;
  itemGroups: BrowseGroup[];
}

/** Group listings by category/item (prototype `groupByItem`): groups sorted, rows cheapest first. */
function groupByItem(list: Listing[]): BrowseGroup[] {
  const map = new Map<string, BrowseGroup>();
  for (const l of list) {
    const key = `${l.category} / ${l.item}`;
    const existing = map.get(key);
    if (existing) {
      existing.rows.push(toRow(l));
    } else {
      map.set(key, {
        key,
        category: l.category,
        item: l.item,
        weight: l.weight,
        rows: [toRow(l)],
      });
    }
  }
  return [...map.values()]
    .sort(
      (a, b) =>
        a.category.localeCompare(b.category) || a.item.localeCompare(b.item),
    )
    .map((g) => ({ ...g, rows: g.rows.sort((a, b) => a.price - b.price) }));
}

function toRow(l: Listing): BrowseRow {
  return {
    ...l,
    priceText: priceLabel(l.price),
    qualityText: l.quality ?? "",
  };
}

/**
 * Buyer browse data (Buyer App.html `isBrowse`): By Commodity groups with
 * category chips, By Seller sections with name search.
 * Live backend only — GET `/listings` + GET `/commodity-categories`.
 */
export function useBrowse() {
  const { runWithAuth } = useAuth();
  const [mode, setMode] = useState<BrowseMode>("commodity");
  const [category, setCategory] = useState<string>("All");
  const [sellerSearch, setSellerSearch] = useState("");
  const [debouncedSellerSearch, setDebouncedSellerSearch] = useState("");
  const [collapsed, setCollapsed] = useState<readonly string[]>([]);
  const [listings, setListings] = useState<Listing[]>([]);
  const [categories, setCategories] = useState<readonly string[]>(["All"]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const requestId = useRef(0);
  const pageRef = useRef(1);
  const loadingMoreRef = useRef(false);
  const catalogMapsRef = useRef<ListingCatalogMaps | undefined>(undefined);
  const listingParams = useMemo(
    () =>
      mode === "seller"
        ? { sort: true, search: debouncedSellerSearch }
        : undefined,
    [debouncedSellerSearch, mode],
  );

  useEffect(() => {
    const timer = setTimeout(
      () => setDebouncedSellerSearch(sellerSearch.trim()),
      300,
    );
    return () => clearTimeout(timer);
  }, [sellerSearch]);

  const load = useCallback(async () => {
    const currentRequestId = ++requestId.current;
    pageRef.current = 1;
    loadingMoreRef.current = false;
    catalogMapsRef.current = undefined;
    setListings([]);
    setIsLoading(true);
    setIsLoadingMore(false);
    setError(null);
    setLoadMoreError(null);
    setHasMore(false);
    try {
      // runWithAuth refreshes the 15m access token on 401 and retries once,
      // so reopening the app after a while never shows "unauthorized".
      const [page, cats] = await runWithAuth((token) =>
        Promise.all([
          listingsApi.listPage(token, 1, listingParams),
          catalogApi
            .getCommodityCategories(token)
            .then((list) => list.map((c) => c.name))
            .catch((): string[] => []),
        ]),
      );
      if (requestId.current !== currentRequestId) return;
      pageRef.current = 1;
      catalogMapsRef.current = page.catalogMaps;
      setListings(page.listings);
      setHasMore(page.totalPages > 1);
      const resolved =
        cats.length > 0
          ? cats
          : [
              ...new Set(page.listings.map((l) => l.category).filter((c) => c)),
            ].sort();
      setCategories(["All", ...resolved]);
    } catch (e) {
      if (requestId.current === currentRequestId) {
        setError(getFriendlyApiError(e, "Could not load listings"));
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
        listingsApi.listPage(
          token,
          nextPage,
          listingParams,
          catalogMapsRef.current,
        ),
      );
      if (requestId.current !== currentRequestId) return;
      pageRef.current = nextPage;
      catalogMapsRef.current = page.catalogMaps;
      setListings((current) => {
        const seen = new Set(current.map((listing) => listing.id));
        const nextListings = page.listings.filter((listing) => {
          if (seen.has(listing.id)) return false;
          seen.add(listing.id);
          return true;
        });
        return [
          ...current,
          ...nextListings,
        ];
      });
      setHasMore(nextPage < page.totalPages);
      succeeded = true;
    } catch (e) {
      if (requestId.current === currentRequestId) {
        setLoadMoreError(getFriendlyApiError(e, "Could not load more listings"));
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

  const groups = useMemo(
    () =>
      groupByItem(
        category === "All"
          ? listings
          : listings.filter((l) => l.category === category),
      ),
    [category, listings],
  );

  const sellerGroups = useMemo(() => {
    return [...new Set(listings.map((l) => l.seller))]
      .sort()
      .map<SellerGroup>((seller) => ({
        seller,
        itemGroups: groupByItem(listings.filter((l) => l.seller === seller)),
      }));
  }, [listings]);

  const sellerListingCounts = useMemo(
    () =>
      listings.reduce<Record<string, number>>((counts, listing) => {
        counts[listing.seller] = (counts[listing.seller] ?? 0) + 1;
        return counts;
      }, {}),
    [listings],
  );

  function toggleSeller(seller: string) {
    setCollapsed((prev) =>
      prev.includes(seller)
        ? prev.filter((s) => s !== seller)
        : [...prev, seller],
    );
  }

  return {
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
    retry: load,
  };
}
