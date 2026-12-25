import { BackButton } from "@/components/common/BackButton";
import { ChevronIcon } from "@/components/common/ChevronIcon";
import { Button } from "@/components/ui/Button";
import { FormStatus } from "@/components/ui/FormStatus";
import { getFriendlyApiError } from "@/core/api/client";
import { bagsLabel, priceLabel } from "@/core/utils/format";
import type { BrowseBase } from "@/features/buyer/browse/hooks/useBrowse";
import { useListingDetail } from "@/features/buyer/browse/hooks/useListingDetail";
import { CutoffSheet } from "@/features/negotiation/components/CutoffSheet";
import {
  OfferSheet,
  type OfferDraft,
} from "@/features/negotiation/components/OfferSheet";
import { QtyMismatchDialog } from "@/features/negotiation/components/QtyMismatchDialog";
import { FIRM_TERMS } from "@/features/negotiation/constants";
import { useStartNegotiation } from "@/features/negotiation/hooks/useStartNegotiation";
import { useFirmNameGuard } from "@/features/shared/profile/context/FirmNameGuard";
import {
  existingNegotiationId,
  getPartialFillInfo,
  isOfferWindowOpen,
  numberParam,
  stringParam,
  type PartialFillInfo,
} from "@/features/negotiation/utils";
import { ListingMedia } from "@/features/shared/listings/components/ListingMedia";
import { colors } from "@/theme/colors";
import { spacing } from "@/theme/spacing";
import type { Listing } from "@/types/domain";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

type DetailParams = {
  id?: string | string[];
  category?: string | string[];
  item?: string | string[];
  quality?: string | string[];
  weight?: string | string[];
  seller?: string | string[];
  price?: string | string[];
  bags?: string | string[];
  availableBags?: string | string[];
  paymentTerms?: string | string[];
  priceValidUntil?: string | string[];
  sellerListingCount?: string | string[];
  requestedBags?: string | string[];
  simulateCutoff?: string | string[];
};

/*
function priceExpiryLabel(value: string | null | undefined): string {
  if (!value) return "Expiry unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Expiry unavailable";
  return `Valid until ${date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  })}`;
}
*/

function itemLabel(listing: Listing): string {
  return [listing.item, listing.quality].filter(Boolean).join(" Â· ");
}

interface ListingDetailScreenProps {
  /** Workspace prefix the detail was opened from. */
  browseBase?: BrowseBase;
  /** Brokers can inspect listings but cannot trade (backend read-only role). */
  readOnly?: boolean;
}

/**
 * Buyer/Broker listing detail (FE doc Â§2). Buy and make-offer now start the
 * shared negotiation state machine; sheets and the partial-availability dialog
 * overlay this screen instead of navigating to a separate entry screen.
 */
export function ListingDetailScreen({
  browseBase = "/browse",
  readOnly = false,
}: ListingDetailScreenProps) {
  const params = useLocalSearchParams<DetailParams>();
  const { listing, isLoading, error, retry } = useListingDetail({
    id: stringParam(params.id),
    category: stringParam(params.category),
    item: stringParam(params.item),
    quality: stringParam(params.quality),
    weight: stringParam(params.weight),
    seller: stringParam(params.seller),
    price: stringParam(params.price),
    bags: stringParam(params.bags),
    availableBags: stringParam(params.availableBags),
    paymentTerms: stringParam(params.paymentTerms),
    priceValidUntil: stringParam(params.priceValidUntil),
  });

  const { start, buyNow } = useStartNegotiation();
  const handleFirmNameRequired = useFirmNameGuard();
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [offerOpen, setOfferOpen] = useState(false);
  const [qtyOpen, setQtyOpen] = useState(false);
  const [cutoffOpen, setCutoffOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [partial, setPartial] = useState<PartialFillInfo | null>(null);
  const [existingThreadId, setExistingThreadId] = useState<string | null>(null);

  const requestedBags = numberParam(params.requestedBags, 0);
  const forceClosed = stringParam(params.simulateCutoff) === "1";
  // `bags` is the total listed quantity; `availableBags` is what can be bought
  // right now after earlier trades. The prototype's qty-mismatch dialog sits
  // between those two numbers.
  const listedBags = listing?.bags ?? 0;
  const availableBags = listing?.availableBags ?? listedBags;
  const buyRequestedBags =
    requestedBags > 0
      ? requestedBags
      : listedBags > 0
        ? listedBags
        : availableBags;

  function viewAllFromSeller() {
    if (!listing) return;
    router.push({
      pathname: browseBase,
      params: { seller: listing.seller },
    });
  }

  function openOffer() {
    setFormError(null);
    setExistingThreadId(null);
    if (isOfferWindowOpen(new Date(), forceClosed)) setOfferOpen(true);
    else setCutoffOpen(true);
  }

  function showError(
    e: unknown,
    fallbackMessage: string,
    attemptedBags = buyRequestedBags,
    retry: () => void,
  ): boolean {
    if (handleFirmNameRequired(e, setFormError, retry)) {
      setOfferOpen(false);
      setQtyOpen(false);
      return true;
    }
    const existingId = existingNegotiationId(e);
    if (existingId) {
      setExistingThreadId(existingId);
      setFormError(getFriendlyApiError(e, "You already have an open negotiation on this listing."));
      // Close the sheet so the error and action are visible on the page.
      setOfferOpen(false);
      return true;
    }
    const info = getPartialFillInfo(e);
    if (info) {
      setPartial({ ...info, requested: info.requested ?? attemptedBags });
      setFormError(null);
      setExistingThreadId(null);
      // Swap the offer sheet for the quantity dialog instead of stacking modals.
      setOfferOpen(false);
      setQtyOpen(true);
      return true;
    }
    setExistingThreadId(null);
    setFormError(getFriendlyApiError(e, fallbackMessage));
    return false;
  }

  async function sendOffer(draft: OfferDraft) {
    if (!listing) return;
    setBusy(true);
    setFormError(null);
    setExistingThreadId(null);
    try {
      const thread = await start({
        listingId: String(listing.id),
        price: draft.price,
        bagsRequested: draft.bags,
        note: draft.note,
        voice: draft.voiceNote,
      });
      // Dismiss the native modal before navigating â€” it would otherwise stay
      // presented on top of the negotiation chat.
      setOfferOpen(false);
      router.push({ pathname: "/negotiation/[id]", params: { id: thread.id } });
    } catch (e) {
      showError(e, "Could not send your offer", draft.bags, () => {
        void sendOffer(draft);
      });
    } finally {
      setBusy(false);
    }
  }

  async function directTrade(bags: number, acceptPartial = false) {
    if (!listing) return;
    setBusy(true);
    setFormError(null);
    try {
      const result = await buyNow({
        listingId: String(listing.id),
        bagsRequested: bags,
        acceptPartial,
      });
      router.push({
        pathname: "/negotiation/confirm",
        params: {
          id: result.thread.id,
          ...(result.tradeId ? { tradeId: result.tradeId } : {}),
        },
      });
    } catch (e) {
      showError(e, "Could not confirm the trade", bags, () => {
        void directTrade(bags, acceptPartial);
      });
    } finally {
      setBusy(false);
    }
  }

  function handleBuy() {
    if (!listing) return;
    const wanted = buyRequestedBags > 0 ? buyRequestedBags : 1;
    if (availableBags > 0 && wanted > availableBags) {
      setPartial({
        available: availableBags,
        requested: wanted,
        price: listing.price,
      });
      setFormError(null);
      setQtyOpen(true);
      return;
    }
    void directTrade(wanted);
  }

  const hasMedia = Boolean(
    listing?.photoUrls?.length || listing?.videoUrls?.length,
  );
  const listingNotes = listing?.notes?.trim();
  const offerBags =
    requestedBags > 0 ? requestedBags : availableBags || undefined;

  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingTop: spacing.md }]}
    >
      <BackButton accessibilityLabel="Back to browse" fallback={browseBase} />

      {isLoading && !listing ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.muted}>Loading listingâ€¦</Text>
        </View>
      ) : error && !listing ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <Button title="Retry" variant="secondary" onPress={retry} />
        </View>
      ) : listing ? (
        <>
          <View>
            <View style={styles.tagRow}>
              <View style={styles.tag}>
                <Text style={styles.tagText}>{listing.category}</Text>
              </View>
            </View>
            <Text style={styles.title}>{itemLabel(listing)}</Text>
          </View>

          <View style={styles.priceCard}>
            <Text style={styles.kicker}>Price</Text>
            <Text style={styles.price}>{priceLabel(listing.price)}</Text>
            {/* <View style={styles.validTag}>
              <Text style={styles.validTagText}>
                {priceExpiryLabel(listing.priceValidUntil)}
              </Text>
            </View> */}
          </View>

          {formError && (!offerOpen || existingThreadId) ? (
            <View style={styles.errorBlock}>
              <FormStatus kind="error" message={formError} />
              {existingThreadId ? (
                <Button
                  title="Open existing negotiation"
                  variant="secondary"
                  onPress={() => {
                    router.push({ pathname: "/negotiation/[id]", params: { id: existingThreadId } });
                  }}
                />
              ) : null}
            </View>
          ) : null}

          {readOnly ? (
            <FormStatus
              kind="info"
              message="Broker accounts have read-only access to listings."
            />
          ) : (
            <View style={styles.actions}>
              <View style={styles.actionFlex}>
                <Button title={`Buy `} onPress={handleBuy} disabled={busy} />
              </View>
              <View style={styles.actionFlex}>
                <Button
                  title="Make an offer"
                  variant="secondary"
                  onPress={openOffer}
                  disabled={busy}
                />
              </View>
            </View>
          )}

          <Pressable
            style={styles.sellerCard}
            onPress={viewAllFromSeller}
            accessibilityRole="button"
            accessibilityLabel={`View listings from ${listing.seller}`}
          >
            <View>
              <Text style={styles.sellerName}>Sold by {listing.seller}</Text>
              <Text style={styles.muted}>
                {stringParam(params.sellerListingCount)
                  ? `${stringParam(params.sellerListingCount)} listing${
                      stringParam(params.sellerListingCount) === "1" ? "" : "s"
                    }`
                  : "View seller listings"}
              </Text>
            </View>
            <ChevronIcon color={colors.muted} size={18} />
          </Pressable>

          <View style={styles.card}>
            <Text style={styles.cardHeading}>Listing details</Text>
            <DetailRow
              label="Quantity"
              value={
                listing.bags
                  ? bagsLabel(listing.bags)
                  : "Availability on request"
              }
            />
            <DetailRow label="Weight per bag" value={listing.weight || "-"} />
            <DetailRow
              label="Payment terms"
              value={
                listing.paymentTerms != null
                  ? `${listing.paymentTerms} days`
                  : "Terms on request"
              }
            />

            <Pressable
              style={styles.moreButton}
              onPress={() => setDetailsOpen((open) => !open)}
              accessibilityRole="button"
              accessibilityLabel={
                detailsOpen ? "Hide more details" : "Show more details"
              }
            >
              <Text style={styles.moreText}>
                {detailsOpen ? "Less details" : "More details"}
              </Text>
              <ChevronIcon
                direction={detailsOpen ? "up" : "down"}
                color={colors.primary}
                size={16}
              />
            </Pressable>

            {detailsOpen ? (
              <View style={styles.moreDetails}>
                <DetailRow label="Moisture" value={listing.moisture || "-"} />
                <DetailRow label="Color" value={listing.color || "-"} />
                <DetailRow label="Brand" value={listing.sellerQuality || "-"} />
              </View>
            ) : null}
          </View>

          {hasMedia ? (
            <ListingMedia
              photoUrls={listing.photoUrls}
              videoUrls={listing.videoUrls}
            />
          ) : null}

          {listingNotes ? (
            <View style={styles.card}>
              <Text style={styles.cardHeading}>Notes</Text>
              <Text style={styles.body}>{listingNotes}</Text>
            </View>
          ) : null}

          <View style={styles.card}>
            <Text style={[styles.kicker, styles.kickerTitleCase]}>
              Terms of Service
            </Text>
            <Text style={styles.body}>{FIRM_TERMS}</Text>
          </View>

          {!readOnly && offerOpen ? (
            <OfferSheet
              visible
              role="buyer"
              listedPrice={listing.price}
              availableBags={availableBags}
              requestedBags={offerBags}
              submitting={busy}
              submitError={formError}
              onClose={() => setOfferOpen(false)}
              onSubmit={(draft) => void sendOffer(draft)}
            />
          ) : null}

          <QtyMismatchDialog
            visible={qtyOpen}
            requestedBags={
              partial?.requested ?? buyRequestedBags ?? availableBags
            }
            availableBags={partial?.available ?? availableBags}
            price={partial?.price ?? listing.price}
            onCancel={() => {
              setQtyOpen(false);
              setPartial(null);
            }}
            onConfirm={() => {
              const bags = partial?.available ?? availableBags;
              setQtyOpen(false);
              void directTrade(bags, true);
            }}
          />

          <CutoffSheet
            visible={cutoffOpen}
            onClose={() => setCutoffOpen(false)}
          />
        </>
      ) : null}
    </ScrollView>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.md,
    backgroundColor: colors.background,
  },
  sellerCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: spacing.md,
  },
  sellerName: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.text,
  },
  tagRow: {
    flexDirection: "row",
    marginBottom: spacing.sm,
  },
  tag: {
    backgroundColor: colors.primary,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  tagText: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.onPrimary,
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: colors.text,
    marginBottom: 2,
  },
  muted: {
    fontSize: 14,
    color: colors.muted,
  },
  priceCard: {
    alignItems: "flex-start",
    gap: spacing.xs,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: spacing.md,
  },
  kicker: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: colors.muted,
  },
  kickerTitleCase: {
    textTransform: "none",
    letterSpacing: 0,
  },
  cardHeading: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.muted,
  },
  price: {
    fontSize: 34,
    fontWeight: "800",
    color: colors.text,
  },
  validTag: {
    backgroundColor: colors.accent2Tint,
    borderWidth: 1,
    borderColor: colors.success,
    borderRadius: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  validTagText: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.accent2Dark,
  },
  actions: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  actionFlex: {
    flex: 1,
  },
  card: {
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: spacing.md,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  rowLabel: {
    fontSize: 13,
    color: colors.muted,
  },
  rowValue: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: "600",
    color: colors.text,
    textAlign: "right",
  },
  moreButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  moreText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.primary,
  },
  moreDetails: {
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  body: {
    fontSize: 13.5,
    lineHeight: 20,
    color: colors.text,
    opacity: 0.85,
  },
  center: {
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.xl,
  },
  errorText: {
    fontSize: 13.5,
    color: colors.danger,
    textAlign: "center",
  },
  errorBlock: {
    gap: spacing.sm,
  },
});




