import { type Href, router, usePathname } from "expo-router";
import {
  AppTabBar,
  BROKER_BAR,
  BUYER_BAR,
  SELLER_BAR,
  type BarItem,
} from "@/components/common/AppTabBar";
import { resolveBackendRole } from "@/core/auth/roleStore";
import { useAuth } from "@/features/auth/hooks/useAuth";
import type { Role } from "@/types/domain";

/** Screens that come before a session exists — tab navigation is not usable yet. */
const HIDDEN_PATHS = new Set(["/", "/login", "/verify-otp", "/terms"]);

/** Route bases owned by each tab navigator (detail screens included). */
const TAB_BASES = {
  buyer: ["/browse", "/trades", "/post-req", "/freight"],
  seller: ["/requirements", "/orders", "/add-listing", "/transport", "/seller-profile"],
  broker: ["/broker/browse", "/broker/trades"],
} as const;

function barForRole(role: Role | null): BarItem[] {
  if (role === "seller") return SELLER_BAR;
  if (role === "broker") return BROKER_BAR;
  return BUYER_BAR;
}

/**
 * Highlight the tab that owns the current route, including detail screens
 * nested under a tab. Shared profile/legal screens and screens reached from
 * a tab map back to their owning tab.
 */
function activeTab(pathname: string, role: Role | null): string {
  const path = pathname.replace(/\/+$/, "") || "/";
  const workspace =
    role === "broker" || path.startsWith("/broker")
      ? "broker"
      : role === "seller"
        ? "seller"
        : "buyer";

  if (workspace === "broker") {
    if (path.startsWith("/broker/trades") || path.startsWith("/negotiation")) return "trades";
    if (path.startsWith("/broker/browse") || path.startsWith("/listing")) return "browse";
    return "profile";
  }

  if (workspace === "seller") {
    if (path.startsWith("/requirements")) return "requirements";
    if (path.startsWith("/orders") || path.startsWith("/negotiation")) return "orders";
    if (path.startsWith("/transport")) return "transport";
    if (
      path.startsWith("/add-listing") ||
      path.startsWith("/edit-listing") ||
      path.startsWith("/listing") ||
      path.startsWith("/bulk-") ||
      path.startsWith("/scan")
    ) {
      return "add-listing";
    }
    return "seller-profile";
  }

  if (path.startsWith("/browse") || path.startsWith("/listing")) return "browse";
  if (path.startsWith("/trades") || path.startsWith("/negotiation")) return "trades";
  if (path.startsWith("/post-req")) return "post-req";
  if (path.startsWith("/freight")) return "freight";
  return "profile";
}

/** Tab target → absolute URL. `broker` routes live under the broker group. */
function hrefForTab(target: string, role: Role | null): Href {
  if (role === "broker") {
    if (target === "browse") return "/broker/browse";
    if (target === "trades") return "/broker/trades";
    return "/profile";
  }

  if (role === "seller") {
    switch (target) {
      case "requirements":
        return "/requirements";
      case "orders":
        return "/orders";
      case "add-listing":
        return "/add-listing";
      case "transport":
        return "/transport";
      default:
        return "/seller-profile";
    }
  }

  switch (target) {
    case "browse":
      return "/browse";
    case "trades":
      return "/trades";
    case "post-req":
      return "/post-req";
    case "freight":
      return "/freight";
    default:
      return "/profile";
  }
}

/** `navigate` switches tabs and keeps their stacks; `replace` avoids stacking a
 * new tab navigator on top of a root-level shared screen. */
function isTabPath(pathname: string, role: Role | null): boolean {
  const workspace =
    role === "broker" || pathname.startsWith("/broker")
      ? "broker"
      : role === "seller"
        ? "seller"
        : "buyer";
  return TAB_BASES[workspace].some(
    (base) => pathname === base || pathname.startsWith(`${base}/`),
  );
}

/**
 * One bottom bar for the whole app. Mounted in the root layout so it stays
 * visible on tab screens, detail screens and root-level shared screens.
 * Auth/onboarding screens hide it until a session exists.
 */
export function UniversalTabBar() {
  const pathname = usePathname();
  const { session, status, isLoading } = useAuth();
  const role = resolveBackendRole(session?.user);

  if (
    isLoading ||
    HIDDEN_PATHS.has(pathname) ||
    status === "signed-out" ||
    status === "needs-terms"
  ) {
    return null;
  }

  return (
    <AppTabBar
      items={barForRole(role)}
      active={activeTab(pathname, role)}
      onPress={(target) => {
        const href = hrefForTab(target, role);
        if (isTabPath(pathname, role)) router.navigate(href);
        else router.replace(href);
      }}
    />
  );
}
