// In-memory auth token store for Mobile Preview.
// Tokens and PII are NEVER written to localStorage — session persistence across
// page reloads relies on the backend's HttpOnly `accessToken` cookie (credentials: "include").

let inMemoryAccessToken: string | null = null;

const SESSION_HINT_KEY = "openclub_has_session";

const SENSITIVE_EXACT_KEYS = [
  "openclub_access_token",
  "openclub_mobile_token",
  "openclub_authenticated_player",
  "openclub_last_user_email",
  "openclub_online_player_ids",
];

const SENSITIVE_PREFIXES = [
  "openclub_accepted_friends",
  "openclub_db_friends_records",
  "openclub_user_notifications",
  "openclub_incoming_friend_requests",
  "openclub_sent_friend_requests",
  "openclub_blocked_users",
];

export function isJwtUnexpired(token: string | null): boolean {
  if (!token || typeof token !== "string") return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const json = JSON.parse(atob(base64));
    if (typeof json?.exp === "number") {
      return json.exp * 1000 > Date.now() + 5_000;
    }
    return true;
  } catch {
    return false;
  }
}

const CAP_TOKEN_KEY = "openclub_cap_jwt";

function isCapacitorNativeRuntime(): boolean {
  if (typeof window === "undefined") return false;
  return (
    process.env.NEXT_PUBLIC_CAPACITOR_APP === "true" ||
    Boolean(
      (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } })
        .Capacitor?.isNativePlatform?.()
    )
  );
}

export function setInMemoryMobileToken(token: string | null): void {
  inMemoryAccessToken = token && isJwtUnexpired(token) ? token : null;
  if (typeof window !== "undefined") {
    try {
      if (inMemoryAccessToken) {
        sessionStorage.setItem(SESSION_HINT_KEY, "1");
        if (isCapacitorNativeRuntime()) {
          localStorage.setItem(CAP_TOKEN_KEY, inMemoryAccessToken);
        }
      } else {
        sessionStorage.removeItem(SESSION_HINT_KEY);
        if (isCapacitorNativeRuntime()) {
          localStorage.removeItem(CAP_TOKEN_KEY);
        }
      }
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }
}

export function getInMemoryMobileToken(): string | null {
  if (!inMemoryAccessToken && isCapacitorNativeRuntime()) {
    try {
      const saved = localStorage.getItem(CAP_TOKEN_KEY);
      if (saved && isJwtUnexpired(saved)) {
        inMemoryAccessToken = saved;
      } else if (saved) {
        localStorage.removeItem(CAP_TOKEN_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }
  if (!inMemoryAccessToken) return null;
  if (!isJwtUnexpired(inMemoryAccessToken)) {
    inMemoryAccessToken = null;
    if (isCapacitorNativeRuntime()) {
      try {
        localStorage.removeItem(CAP_TOKEN_KEY);
      } catch {
        // Ignore
      }
    }
    return null;
  }
  return inMemoryAccessToken;
}

export function markMobileSessionHint(active: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (active) {
      sessionStorage.setItem(SESSION_HINT_KEY, "1");
    } else {
      sessionStorage.removeItem(SESSION_HINT_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function hasMobileSessionHint(): boolean {
  if (getInMemoryMobileToken()) return true;
  if (typeof window === "undefined") return false;
  try {
    return sessionStorage.getItem(SESSION_HINT_KEY) === "1";
  } catch {
    return false;
  }
}

export function purgeSensitiveMobileLocalStorage(): void {
  if (typeof window === "undefined") return;
  try {
    for (const key of SENSITIVE_EXACT_KEYS) {
      localStorage.removeItem(key);
    }
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && SENSITIVE_PREFIXES.some((prefix) => k.startsWith(prefix))) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      localStorage.removeItem(k);
    }
  } catch {
    // Ignore storage errors
  }
}
