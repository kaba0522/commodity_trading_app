import { ApiError, apiFetch } from "@/core/api/client";
import { apiUrl, SETTINGS_ENDPOINTS } from "@/core/api/endpoints";

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object"
    ? (value as Record<string, unknown>)
    : null;
}

function unwrapSetting(value: unknown): Record<string, unknown> {
  const root = asRecord(value);
  const data = asRecord(root?.["data"]);
  return data ?? root ?? {};
}

function parsePriceExpiryTime(value: unknown): string | null {
  if (typeof value === "string") {
    const directTime = value.trim();
    if (/^([01]\d|2[0-3]):[0-5]\d$/.test(directTime)) return directTime;
    try {
      return parsePriceExpiryTime(JSON.parse(directTime) as unknown);
    } catch {
      return null;
    }
  }
  const settingValue = asRecord(value);
  if (settingValue) {
    return parsePriceExpiryTime(
      settingValue["time"] ?? settingValue["value"],
    );
  }
  return null;
}

function parsePercent(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (/^\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);
    try {
      return parsePercent(JSON.parse(trimmed) as unknown);
    } catch {
      return null;
    }
  }
  const settingValue = asRecord(value);
  if (!settingValue) return null;
  return parsePercent(
    settingValue["value"] ??
      settingValue["min_offer_pct"] ??
      settingValue["pct"] ??
      settingValue["percentage"],
  );
}

/** Reads the platform's configured daily price-expiry time (`HH:mm`). */
async function getPriceExpiryTime(token: string): Promise<string> {
  const raw = await apiFetch<unknown>(
    apiUrl(SETTINGS_ENDPOINTS.byKey("price_expiry_time")),
    { token },
  );
  const setting = unwrapSetting(raw);
  const nestedSetting = asRecord(setting["setting"]) ?? setting;
  const configuredTime = parsePriceExpiryTime(nestedSetting["value"]);
  if (!configuredTime) {
    throw new ApiError(502, "The server returned an invalid price expiry time.");
  }
  return configuredTime;
}

/**
 * Reads `min_offer_pct` — the minimum offer as a percentage of the listed
 * price. The configured value is used as-is (0 means no floor); there is no
 * built-in default here.
 */
async function getMinOfferPct(token: string): Promise<number> {
  const raw = await apiFetch<unknown>(
    apiUrl(SETTINGS_ENDPOINTS.byKey("min_offer_pct")),
    { token },
  );
  const setting = unwrapSetting(raw);
  const nestedSetting = asRecord(setting["setting"]) ?? setting;
  const parsed = parsePercent(
    nestedSetting["value"] ?? setting["value"],
  );
  if (parsed === null || parsed < 0 || parsed > 100) {
    throw new ApiError(
      502,
      "The server returned an invalid minimum offer percentage.",
    );
  }
  return parsed;
}

export const settingsApi = {
  getPriceExpiryTime,
  getMinOfferPct,
};
