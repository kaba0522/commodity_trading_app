import { apiFetch } from "@/core/api/client";
import { apiUrl, PUSH_TOKENS_ENDPOINTS } from "@/core/api/endpoints";

export type PushPlatform = "android" | "ios";

export const pushTokensApi = {
  register(token: string, platform: PushPlatform, accessToken: string) {
    return apiFetch<unknown>(apiUrl(PUSH_TOKENS_ENDPOINTS.register), {
      method: "POST",
      token: accessToken,
      body: { token, platform },
    });
  },

  unregister(token: string, accessToken: string) {
    return apiFetch<unknown>(apiUrl(PUSH_TOKENS_ENDPOINTS.unregister), {
      method: "DELETE",
      token: accessToken,
      body: { token },
    });
  },
};
