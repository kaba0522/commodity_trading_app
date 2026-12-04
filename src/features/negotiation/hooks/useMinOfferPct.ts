import { settingsApi } from "@/core/api/settingsApi";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { useEffect, useState } from "react";
import { DEFAULT_MIN_OFFER_PCT } from "../constants";

/**
 * Platform-wide minimum offer percentage from `settings/min_offer_pct`
 * (e.g. 90 → offers must be ≥ 90% of the listed price; 0 → no floor).
 *
 * Cached for the app session and shared by every sheet, so opening several
 * offer forms does not re-fetch the setting. Defaults to 0% until the value
 * loads (or when the call fails), so users can offer any price and the
 * backend remains the final authority.
 */
let cachedPct: number | null = null;
let inFlight: Promise<number> | null = null;

export function useMinOfferPct(): number {
  const { runWithAuth } = useAuth();
  const [pct, setPct] = useState(cachedPct ?? DEFAULT_MIN_OFFER_PCT);

  useEffect(() => {
    if (cachedPct !== null) return;

    let active = true;
    if (!inFlight) {
      inFlight = runWithAuth((token) => settingsApi.getMinOfferPct(token))
        .then((value) => {
          cachedPct = value;
          return value;
        })
        .catch(() => DEFAULT_MIN_OFFER_PCT)
        .finally(() => {
          inFlight = null;
        });
    }

    void inFlight.then((value) => {
      if (active) setPct(value);
    });
    return () => {
      active = false;
    };
  }, [runWithAuth]);

  return pct;
}
