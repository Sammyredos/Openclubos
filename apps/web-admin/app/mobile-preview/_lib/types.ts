// Shared types for the mobile preview simulator (extracted verbatim from page.tsx)

// Real Organizer Tournament Interface
export interface RealTournament {
  id: string;
  name: string;
  status: "LIVE" | "UPCOMING" | "REGISTRATION_OPEN" | "COMPLETED";
  organizerClub: string;
  organizerCity: string;
  clubLogo?: string | null;
  courseName: string;
  coursePar: number;
  courseHoles: number;
  format: string;
  dates: string;
  purse: string;
  rawPurse?: number;
  entryFee: string;
  rawFee?: number;
  fieldCount: number;
  maxPlayers?: number;
  currency?: string;
  cutLine: string;
  weather: string;
  stimp: string;
  isFeatured?: boolean;
  bannerUrl?: string | null;
  divisions?: string;
  rawDivisions?: string[];
  strictProOnly?: boolean;
  viewerEligibility?: { eligible: boolean; buttonLabel: string; reason?: string } | null;
  viewerRegistration?: any;
  gender?: string;
  genderRestriction?: string;
  visibility?: string;
  playerTypes?: string[];
  rawStatus?: string;
  registrationOpenAt?: string;
  registrationCloseAt?: string;
  enableWaitlist?: boolean;
  hcpLimit?: string;
  hasHandicapRestriction?: boolean;
  minHandicap?: number | null;
  maxHandicap?: number | null;
  deadline?: string;
  clubName?: string;
  venue?: string | null;
  startDate?: string;
  endDate?: string;
  startType?: string;
  teeStartTime?: string;
  teeIntervalMinutes?: number;
  description?: string;
}

export interface CourseHole {
  id?: string;
  number: number;
  par: number;
  yards: number;
  yardage?: number;
  hcp: number;
}

export interface HoleScore {
  strokes: number;
  putts: number;
  fairway: string;
  gir: boolean;
}

export interface LeaderboardPlayer {
  id: string;
  registrationId: string;
  name: string;
  initials: string;
  handicap: number | string;
  seed: number;
  gross: string;
  status: "ATTESTED" | "PENDING";
  f9: string;
  b9: string;
  putts: number;
  club?: string;
  country?: string;
  phone?: string;
  avatar?: string;
  profilePhoto?: string;
  email?: string;
  thru?: number;
  toPar?: number | string;
  holeScores?: Record<number, number>;
  roundStarted?: boolean;
  isPro?: boolean;
  classification?: string;
}

export interface AuthenticatedPlayer {
  id?: string;
  name: string;
  firstName?: string;
  lastName?: string;
  email: string;
  phone?: string;
  handicap: number | string;
  gender?: string;
  role?: string;
  dob?: string;
  club: string;
  clubId?: string;
  country?: string;
  city?: string;
  state?: string;
  address?: string;
  avatar: string;
  profilePhoto?: string;
  status: string;
  isPro?: boolean;
  isVerifiedPro?: boolean;
  classification?: string;
}

export type ScreenId = "splash" | "landing" | "scoring" | "play-golf" | "tournament-marker" | "attestation" | "hub" | "my-rounds" | "pro-coaching" | "leaderboard" | "handicap-tracker" | "login" | "verify" | "register" | "forgot-password" | "reset-password" | "player-scorecard" | "player-profile" | "profile-hub" | "saved-tournaments" | "add-friends" | "sync-contacts" | "notifications" | "tournaments" | "tournament-filter" | "tournament-details" | "checkout-summary" | "my-friends" | "chat" | "offline" | "not-found" | "error-state" | "session-expired" | "maintenance" | "update-required";

export type DeviceModelId = "iphone-16-pro" | "galaxy-s24" | "pixel-9" | "iphone-notch" | "iphone-16-max" | "ipad-pro-11" | "ipad-mini" | "galaxy-tab-s9";
export type DeviceColorId = "natural-titanium" | "midnight" | "silver" | "desert-gold" | "emerald-pine";
export type ViewMode = "single" | "dual" | "trio";

export interface DeviceModelSpec {
  id: DeviceModelId;
  name: string;
  brand: "Apple" | "Samsung" | "Google";
  os: "iOS" | "Android";
  osVersion: string;
  width: number;
  height: number;
  outerRadius: string;
  innerRadius: string;
  bezelPadding: string;
  category?: "phone" | "tablet";
  notchType: "dynamic-island" | "punch-hole" | "classic-notch" | "tablet-bezel";
  sideButtons: {
    left?: { top: number; height: number }[];
    right?: { top: number; height: number }[];
  };
}

export interface ChassisColorSpec {
  id: DeviceColorId;
  name: string;
  swatch: string;
  gradient: string;
  borderColor: string;
  shadow: string;
}

export interface GroupPlayer {
  id: string;
  name: string;
  initials: string;
  avatar?: string;
}

export interface DummyKeyboardConfig {
  isOpen: boolean;
  phoneIndex: number;
  type: "numeric" | "text";
  allowDecimal?: boolean;
  allowPlus?: boolean;
  title?: string;
  queryValue?: string;
  onInput: (char: string) => void;
  onBackspace: () => void;
}
