export type MobileLanguageCode = "en" | "fr" | "es" | "pt" | "ar";

export interface MobileLanguageOption {
  code: MobileLanguageCode;
  name: string;
  nativeName: string;
  dir: "ltr" | "rtl";
}

export const SUPPORTED_LANGUAGES: MobileLanguageOption[] = [
  { code: "en", name: "English", nativeName: "English", dir: "ltr" },
  { code: "fr", name: "French", nativeName: "Français", dir: "ltr" },
  { code: "es", name: "Spanish", nativeName: "Español", dir: "ltr" },
  { code: "pt", name: "Portuguese", nativeName: "Português", dir: "ltr" },
  { code: "ar", name: "Arabic", nativeName: "العربية", dir: "rtl" },
];

export interface MobileCurrencyOption {
  code: string;
  symbol: string;
  name: string;
}

export const SUPPORTED_CURRENCIES: MobileCurrencyOption[] = [
  { code: "NGN", symbol: "₦", name: "Nigerian Naira" },
  { code: "USD", symbol: "$", name: "US Dollar" },
  { code: "GBP", symbol: "£", name: "British Pound" },
  { code: "EUR", symbol: "€", name: "Euro" },
  { code: "ZAR", symbol: "R", name: "South African Rand" },
  { code: "KES", symbol: "KSh", name: "Kenyan Shilling" },
  { code: "GHS", symbol: "₵", name: "Ghanaian Cedi" },
  { code: "CAD", symbol: "CA$", name: "Canadian Dollar" },
  { code: "AED", symbol: "AED", name: "UAE Dirham" },
];

const COUNTRY_TO_CURRENCY: Record<string, string> = {
  NG: "NGN",
  US: "USD",
  GB: "GBP",
  ZA: "ZAR",
  KE: "KES",
  GH: "GHS",
  CA: "CAD",
  AE: "AED",
  FR: "EUR",
  DE: "EUR",
  ES: "EUR",
  IT: "EUR",
  PT: "EUR",
  IE: "EUR",
  NL: "EUR",
};

export function getDefaultCurrencyForCountry(countryIso?: string | null): string {
  const code = String(countryIso || "").trim().toUpperCase();
  return COUNTRY_TO_CURRENCY[code] || "NGN";
}

export function normalizeLanguageCode(raw?: string | null): MobileLanguageCode {
  const code = String(raw || "en").trim().toLowerCase().slice(0, 2);
  if (code === "fr" || code === "es" || code === "pt" || code === "ar") {
    return code;
  }
  return "en";
}

export function getLanguageDir(lang?: string | null): "ltr" | "rtl" {
  return normalizeLanguageCode(lang) === "ar" ? "rtl" : "ltr";
}

const TRANSLATIONS: Record<MobileLanguageCode, Record<string, string>> = {
  en: {
    "nav.home": "Home",
    "nav.discover": "Discover",
    "nav.play": "Play Golf",
    "nav.booking": "Booking",
    "nav.profile": "Profile",
    "auth.welcome": "Welcome back",
    "auth.signIn": "Sign in",
    "auth.createAccount": "Create account",
    "prefs.language": "App Language",
    "prefs.currency": "Preferred Currency",
  },
  fr: {
    "nav.home": "Accueil",
    "nav.discover": "Tournois",
    "nav.play": "Jouer",
    "nav.booking": "Coaching",
    "nav.profile": "Profil",
    "auth.welcome": "Bon retour",
    "auth.signIn": "Se connecter",
    "auth.createAccount": "Créer un compte",
    "prefs.language": "Langue de l'application",
    "prefs.currency": "Devise préférée",
  },
  es: {
    "nav.home": "Inicio",
    "nav.discover": "Torneos",
    "nav.play": "Jugar",
    "nav.booking": "Reservas",
    "nav.profile": "Perfil",
    "auth.welcome": "Bienvenido de nuevo",
    "auth.signIn": "Iniciar sesión",
    "auth.createAccount": "Crear cuenta",
    "prefs.language": "Idioma de la app",
    "prefs.currency": "Moneda preferida",
  },
  pt: {
    "nav.home": "Início",
    "nav.discover": "Torneios",
    "nav.play": "Jogar",
    "nav.booking": "Aulas",
    "nav.profile": "Perfil",
    "auth.welcome": "Bem-vindo de volta",
    "auth.signIn": "Entrar",
    "auth.createAccount": "Criar conta",
    "prefs.language": "Idioma do aplicativo",
    "prefs.currency": "Moeda preferida",
  },
  ar: {
    "nav.home": "الرئيسية",
    "nav.discover": "البطولات",
    "nav.play": "العب الجولف",
    "nav.booking": "التدريب",
    "nav.profile": "الملف الشخصي",
    "auth.welcome": "مرحباً بعودتك",
    "auth.signIn": "تسجيل الدخول",
    "auth.createAccount": "إنشاء حساب",
    "prefs.language": "لغة التطبيق",
    "prefs.currency": "العملة المفضلة",
  },
};

export function translateMobile(
  lang: string | null | undefined,
  key: string,
  fallback?: string,
): string {
  const code = normalizeLanguageCode(lang);
  return TRANSLATIONS[code]?.[key] || TRANSLATIONS.en[key] || fallback || key;
}
