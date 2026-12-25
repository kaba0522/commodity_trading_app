import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  firmNameRequiredMessage,
  getFriendlyApiError,
  isFirmNameRequiredError,
} from "@/core/api/client";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { profileToSessionPartial } from "@/features/shared/profile/hooks/useMyProfile";
import { profileApi } from "@/features/shared/profile/api/profileApi";
import { FirmNameRequiredDialog } from "@/features/shared/profile/components/FirmNameRequiredDialog";

type RetryAction = () => void | Promise<unknown>;
type Subject = "self" | "other";

interface FirmNameGuardContextValue {
  /** Remember the blocked action and prompt for a firm name. */
  requestFirmName: (retry: RetryAction, message: string) => void;
}

const FirmNameGuardContext = createContext<FirmNameGuardContextValue | null>(null);

/**
 * Handles `FIRM_NAME_REQUIRED` for listing creation, bulk upload/confirm and
 * starting a negotiation / Buy-now: saves the blocked action, opens the
 * firm-name dialog, saves the firm name via `PATCH /users/me`, then retries
 * the blocked action.
 */
export function FirmNameGuardProvider({ children }: { children: ReactNode }) {
  const { runWithAuth, mergeSessionUser } = useAuth();
  const pendingRef = useRef<RetryAction | null>(null);
  const [promptVisible, setPromptVisible] = useState(false);
  const [promptMessage, setPromptMessage] = useState("");
  const [promptKey, setPromptKey] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const requestFirmName = useCallback((retry: RetryAction, message: string) => {
    pendingRef.current = retry;
    setPromptKey((key) => key + 1);
    setPromptMessage(message);
    setSaveError(null);
    setPromptVisible(true);
  }, []);

  const saveFirmName = useCallback(
    async (firmName: string) => {
      setIsSaving(true);
      setSaveError(null);
      try {
        const profile = await runWithAuth((token) =>
          profileApi.updateMe(token, { firmName }),
        );
        await mergeSessionUser(profileToSessionPartial(profile));
        const retry = pendingRef.current;
        pendingRef.current = null;
        setPromptVisible(false);
        if (retry) void retry();
      } catch (error) {
        setSaveError(
          getFriendlyApiError(error, "Could not save your firm name"),
        );
      } finally {
        setIsSaving(false);
      }
    },
    [runWithAuth, mergeSessionUser],
  );

  const cancelPrompt = useCallback(() => {
    if (isSaving) return;
    pendingRef.current = null;
    setPromptVisible(false);
    setSaveError(null);
  }, [isSaving]);

  const value = useMemo(() => ({ requestFirmName }), [requestFirmName]);

  return (
    <FirmNameGuardContext.Provider value={value}>
      {children}
      <FirmNameRequiredDialog
        key={promptKey}
        visible={promptVisible}
        message={promptMessage}
        isSaving={isSaving}
        error={saveError}
        onSave={(firmName) => void saveFirmName(firmName)}
        onCancel={cancelPrompt}
      />
    </FirmNameGuardContext.Provider>
  );
}

/**
 * Catch-block helper for endpoints blocked without a firm name.
 * Returns true when `error` was `FIRM_NAME_REQUIRED`. Only self-initiated
 * calls open the prompt; an admin acting for another user gets an error.
 */
export function useFirmNameGuard() {
  const ctx = useContext(FirmNameGuardContext);
  if (!ctx) {
    throw new Error("useFirmNameGuard must be used within FirmNameGuardProvider.");
  }
  return useCallback(
    (
      error: unknown,
      showError: (message: string) => void,
      retry: RetryAction,
      subject: Subject = "self",
    ): boolean => {
      if (!isFirmNameRequiredError(error)) return false;
      const message = firmNameRequiredMessage(error, subject);
      if (subject === "self") {
        ctx.requestFirmName(retry, message);
      } else {
        showError(message);
      }
      return true;
    },
    [ctx],
  );
}
