export interface CoachPlayerUser {
  id?: string;
  name: string;
  email: string;
  role?: string;
}

export interface CoachPlayerSession {
  token: string;
  user: CoachPlayerUser;
}

const TOKEN_KEY = "oc_coach_player_token";
const USER_KEY = "oc_coach_player_user";

function isPlayerRole(role?: string | null): boolean {
  const r = String(role || "").toUpperCase().trim();
  return !r || r === "PLAYER" || r === "MARKER";
}

function normalizeUser(raw: any, fallbackEmail = ""): CoachPlayerUser {
  const email = String(raw?.email || fallbackEmail || "").trim();
  const fullName =
    String(raw?.name || "").trim() ||
    `${raw?.firstName || ""} ${raw?.lastName || ""}`.trim() ||
    email ||
    "Golfer";
  return {
    id: raw?.id ? String(raw.id) : undefined,
    name: fullName,
    email,
    role: raw?.role ? String(raw.role).toUpperCase() : "PLAYER",
  };
}

/**
 * Reads the persisted golfer session for public web coaching pages (/coach/[id], /coach/my-lessons).
 * Uses dedicated storage keys so Admin/Organizer web-admin sessions never collide with golfer bookings.
 */
export function getCoachPlayerSession(): CoachPlayerSession | null {
  if (typeof window === "undefined") return null;

  try {
    const dedicatedToken = window.localStorage.getItem(TOKEN_KEY);
    if (dedicatedToken) {
      const rawUser = window.localStorage.getItem(USER_KEY);
      const parsed = rawUser ? JSON.parse(rawUser) : null;
      if (!parsed || isPlayerRole(parsed?.role)) {
        return {
          token: dedicatedToken,
          user: normalizeUser(parsed),
        };
      }
    }

    // Fallback: reuse existing mobile-preview player session if present (strictly PLAYER/MARKER only)
    const fallbackToken =
      window.localStorage.getItem("oc_token") ||
      window.localStorage.getItem("accessToken") ||
      window.sessionStorage.getItem("oc_token");
    const fallbackRawUser = window.localStorage.getItem("oc_user");
    if (fallbackToken && fallbackRawUser) {
      const parsed = JSON.parse(fallbackRawUser);
      if (isPlayerRole(parsed?.role)) {
        return {
          token: fallbackToken,
          user: normalizeUser(parsed),
        };
      }
    }
  } catch {
    // ignore storage parse errors
  }

  return null;
}

export function setCoachPlayerSession(
  token: string,
  user?: {
    id?: string;
    name?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    role?: string;
  } | null,
  fallbackEmail = "",
): CoachPlayerSession {
  const normalized = normalizeUser(user, fallbackEmail);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(TOKEN_KEY, token);
      window.localStorage.setItem(USER_KEY, JSON.stringify(normalized));
    } catch {
      // ignore quota errors
    }
  }
  return { token, user: normalized };
}

export function clearCoachPlayerSession(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(USER_KEY);
    // Clean up legacy key written by earlier builds
    window.localStorage.removeItem("token");
  } catch {
    // ignore
  }
}
