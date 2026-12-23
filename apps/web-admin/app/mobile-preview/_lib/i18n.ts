"use client";

import { useEffect, useState } from "react";

export type SupportedLanguageCode = "en" | "fr" | "es" | "pt" | "ar";

export interface LanguageOption {
  code: SupportedLanguageCode;
  name: string;
  nativeName: string;
  dir: "ltr" | "rtl";
}

export interface CurrencyOption {
  code: string;
  symbol: string;
  name: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: "en", name: "English", nativeName: "English", dir: "ltr" },
  { code: "fr", name: "French", nativeName: "Français", dir: "ltr" },
  { code: "es", name: "Spanish", nativeName: "Español", dir: "ltr" },
  { code: "pt", name: "Portuguese", nativeName: "Português", dir: "ltr" },
  { code: "ar", name: "Arabic", nativeName: "العربية", dir: "rtl" },
];

export const SUPPORTED_CURRENCIES: CurrencyOption[] = [
  { code: "NGN", symbol: "₦", name: "Nigerian Naira" },
  { code: "USD", symbol: "$", name: "US Dollar" },
  { code: "GBP", symbol: "£", name: "British Pound" },
  { code: "EUR", symbol: "€", name: "Euro" },
  { code: "ZAR", symbol: "R", name: "South African Rand" },
  { code: "KES", symbol: "KSh", name: "Kenyan Shilling" },
  { code: "GHS", symbol: "₵", name: "Ghanaian Cedi" },
  { code: "CAD", symbol: "C$", name: "Canadian Dollar" },
  { code: "AED", symbol: "AED", name: "UAE Dirham" },
];

export function normalizeLanguageCode(raw?: string | null): SupportedLanguageCode {
  const code = String(raw || "en").trim().toLowerCase().slice(0, 2);
  if (code === "fr" || code === "es" || code === "pt" || code === "ar") {
    return code;
  }
  return "en";
}

export function getLanguageDir(lang?: string | null): "ltr" | "rtl" {
  return normalizeLanguageCode(lang) === "ar" ? "rtl" : "ltr";
}

export function getDefaultCurrencyForCountry(isoCode?: string | null): string {
  const iso = String(isoCode || "").trim().toUpperCase();
  const map: Record<string, string> = {
    NG: "NGN",
    US: "USD",
    GB: "GBP",
    UK: "GBP",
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
  return map[iso] || "USD";
}

const DICTIONARY: Record<SupportedLanguageCode, Record<string, string>> = {
  en: {
    // Bottom Nav
    "nav.home": "Home",
    "nav.tournaments": "Tournaments",
    "nav.play": "Play Golf",
    "nav.coaching": "Book a Pro",
    "nav.profile": "Profile",
    // Auth
    "auth.welcomeBack": "Welcome back",
    "auth.signInSub": "Sign in to see your tournaments and scores.",
    "auth.continueGoogle": "Continue with Google",
    "auth.emailLabel": "Email address",
    "auth.passwordLabel": "Password",
    "auth.rememberMe": "Remember me",
    "auth.forgotPassword": "Forgot password?",
    "auth.signIn": "Sign in",
    "auth.signingIn": "Signing in...",
    "auth.newHere": "New to Openclub Golf?",
    "auth.createAccount": "Create account",
    // Profile Hub
    "profile.title": "Profile",
    "profile.golfIdentity": "GOLF IDENTITY",
    "profile.socialActivity": "SOCIAL & ACTIVITY",
    "profile.prefsSecurity": "PREFERENCES & SECURITY",
    "profile.personalDetails": "Personal Details",
    "profile.homeClub": "Home Golf Club",
    "profile.handicapRounds": "Handicap & Rounds",
    "profile.playingPrefs": "Playing Preferences",
    "profile.languageCurrency": "Language & Currency",
    "profile.myFriends": "My Friends & Requests",
    "profile.myRounds": "My Rounds & Bookings",
    "profile.savedTournaments": "Saved Tournaments",
    "profile.applyCoaching": "Apply for Coaching Mode",
    "profile.proCoachingStudio": "Pro Coaching Studio",
    "profile.signOut": "Sign Out",
    // Tournaments & Hub
    "tournaments.title": "Tournaments",
    "tournaments.upcoming": "Upcoming",
    "tournaments.ongoing": "Ongoing",
    "tournaments.completed": "Completed",
    "tournaments.viewDetails": "View Details",
    "tournaments.free": "Free",
    "hub.viewAll": "View All",
  },
  fr: {
    "nav.home": "Accueil",
    "nav.tournaments": "Tournois",
    "nav.play": "Jouer",
    "nav.coaching": "Coaching",
    "nav.profile": "Profil",
    "auth.welcomeBack": "Bon retour",
    "auth.signInSub": "Connectez-vous pour voir vos tournois et scores.",
    "auth.continueGoogle": "Continuer avec Google",
    "auth.emailLabel": "Adresse e-mail",
    "auth.passwordLabel": "Mot de passe",
    "auth.rememberMe": "Se souvenir de moi",
    "auth.forgotPassword": "Mot de passe oublié ?",
    "auth.signIn": "Se connecter",
    "auth.signingIn": "Connexion...",
    "auth.newHere": "Nouveau sur Openclub Golf ?",
    "auth.createAccount": "Créer un compte",
    "profile.title": "Profil",
    "profile.golfIdentity": "IDENTITÉ GOLF",
    "profile.socialActivity": "SOCIAL & ACTIVITÉ",
    "profile.prefsSecurity": "PRÉFÉRENCES & SÉCURITÉ",
    "profile.personalDetails": "Informations personnelles",
    "profile.homeClub": "Club de golf principal",
    "profile.handicapRounds": "Handicap & Parties",
    "profile.playingPrefs": "Préférences de jeu",
    "profile.languageCurrency": "Langue & Devise",
    "profile.myFriends": "Mes amis & demandes",
    "profile.myRounds": "Mes parties & réservations",
    "profile.savedTournaments": "Tournois enregistrés",
    "profile.applyCoaching": "Devenir Coach Pro",
    "profile.proCoachingStudio": "Studio Coaching Pro",
    "profile.signOut": "Se déconnecter",
    "tournaments.title": "Tournois",
    "tournaments.upcoming": "À venir",
    "tournaments.ongoing": "En cours",
    "tournaments.completed": "Terminés",
    "tournaments.viewDetails": "Voir les détails",
    "tournaments.free": "Gratuit",
    "hub.viewAll": "Voir tout",
  },
  es: {
    "nav.home": "Inicio",
    "nav.tournaments": "Torneos",
    "nav.play": "Jugar",
    "nav.coaching": "Clases Pro",
    "nav.profile": "Perfil",
    "auth.welcomeBack": "Bienvenido de nuevo",
    "auth.signInSub": "Inicia sesión para ver tus torneos y tarjetas.",
    "auth.continueGoogle": "Continuar con Google",
    "auth.emailLabel": "Correo electrónico",
    "auth.passwordLabel": "Contraseña",
    "auth.rememberMe": "Recordarme",
    "auth.forgotPassword": "¿Olvidaste tu contraseña?",
    "auth.signIn": "Iniciar sesión",
    "auth.signingIn": "Iniciando sesión...",
    "auth.newHere": "¿Nuevo en Openclub Golf?",
    "auth.createAccount": "Crear cuenta",
    "profile.title": "Perfil",
    "profile.golfIdentity": "IDENTIDAD DE GOLF",
    "profile.socialActivity": "SOCIAL Y ACTIVIDAD",
    "profile.prefsSecurity": "PREFERENCIAS Y SEGURIDAD",
    "profile.personalDetails": "Datos personales",
    "profile.homeClub": "Club de golf local",
    "profile.handicapRounds": "Hándicap y rondas",
    "profile.playingPrefs": "Preferencias de juego",
    "profile.languageCurrency": "Idioma y moneda",
    "profile.myFriends": "Amigos y solicitudes",
    "profile.myRounds": "Mis rondas y reservas",
    "profile.savedTournaments": "Torneos guardados",
    "profile.applyCoaching": "Solicitar modo Coach",
    "profile.proCoachingStudio": "Estudio Pro Coaching",
    "profile.signOut": "Cerrar sesión",
    "tournaments.title": "Torneos",
    "tournaments.upcoming": "Próximos",
    "tournaments.ongoing": "En curso",
    "tournaments.completed": "Finalizados",
    "tournaments.viewDetails": "Ver detalles",
    "tournaments.free": "Gratis",
    "hub.viewAll": "Ver todo",
  },
  pt: {
    "nav.home": "Início",
    "nav.tournaments": "Torneios",
    "nav.play": "Jogar",
    "nav.coaching": "Aulas Pro",
    "nav.profile": "Perfil",
    "auth.welcomeBack": "Bem-vindo de volta",
    "auth.signInSub": "Entre para ver seus torneios e pontuações.",
    "auth.continueGoogle": "Continuar com Google",
    "auth.emailLabel": "Endereço de e-mail",
    "auth.passwordLabel": "Senha",
    "auth.rememberMe": "Lembrar de mim",
    "auth.forgotPassword": "Esqueceu a senha?",
    "auth.signIn": "Entrar",
    "auth.signingIn": "Entrando...",
    "auth.newHere": "Novo no Openclub Golf?",
    "auth.createAccount": "Criar conta",
    "profile.title": "Perfil",
    "profile.golfIdentity": "IDENTIDADE NO GOLFE",
    "profile.socialActivity": "SOCIAL E ATIVIDADE",
    "profile.prefsSecurity": "PREFERÊNCIAS E SEGURANÇA",
    "profile.personalDetails": "Dados pessoais",
    "profile.homeClub": "Clube de golfe",
    "profile.handicapRounds": "Handicap e rodadas",
    "profile.playingPrefs": "Preferências de jogo",
    "profile.languageCurrency": "Idioma e moeda",
    "profile.myFriends": "Amigos e convites",
    "profile.myRounds": "Minhas rodadas e reservas",
    "profile.savedTournaments": "Torneios salvos",
    "profile.applyCoaching": "Solicitar modo Coach",
    "profile.proCoachingStudio": "Estúdio Pro Coaching",
    "profile.signOut": "Sair",
    "tournaments.title": "Torneios",
    "tournaments.upcoming": "Próximos",
    "tournaments.ongoing": "Ao vivo",
    "tournaments.completed": "Concluídos",
    "tournaments.viewDetails": "Ver detalhes",
    "tournaments.free": "Grátis",
    "hub.viewAll": "Ver tudo",
  },
  ar: {
    "nav.home": "الرئيسية",
    "nav.tournaments": "البطولات",
    "nav.play": "العب",
    "nav.coaching": "التدريب",
    "nav.profile": "الملف",
    "auth.welcomeBack": "مرحباً بعودتك",
    "auth.signInSub": "سجّل الدخول لعرض بطولاتك ونتائجك.",
    "auth.continueGoogle": "المتابعة باستخدام Google",
    "auth.emailLabel": "البريد الإلكتروني",
    "auth.passwordLabel": "كلمة المرور",
    "auth.rememberMe": "تذكرني",
    "auth.forgotPassword": "نسيت كلمة المرور؟",
    "auth.signIn": "تسجيل الدخول",
    "auth.signingIn": "جاري تسجيل الدخول...",
    "auth.newHere": "جديد في Openclub Golf؟",
    "auth.createAccount": "إنشاء حساب",
    "profile.title": "الملف الشخصي",
    "profile.golfIdentity": "هوية الغولف",
    "profile.socialActivity": "الأصدقاء والنشاط",
    "profile.prefsSecurity": "التفضيلات والأمان",
    "profile.personalDetails": "البيانات الشخصية",
    "profile.homeClub": "نادي الغولف الرئيسي",
    "profile.handicapRounds": "الهانديكاب والجولات",
    "profile.playingPrefs": "تفضيلات اللعب",
    "profile.languageCurrency": "اللغة والعملة",
    "profile.myFriends": "الأصدقاء والطلبات",
    "profile.myRounds": "جولاتي وحجوزاتي",
    "profile.savedTournaments": "البطولات المحفوظة",
    "profile.applyCoaching": "التقديم كمدرب محترف",
    "profile.proCoachingStudio": "استوديو التدريب المحترف",
    "profile.signOut": "تسجيل الخروج",
    "tournaments.title": "البطولات",
    "tournaments.upcoming": "القادمة",
    "tournaments.ongoing": "الجارية",
    "tournaments.completed": "المنتهية",
    "tournaments.viewDetails": "عرض التفاصيل",
    "tournaments.free": "مجاني",
    "hub.viewAll": "عرض الكل",
  },
};

export function translateMobile(
  key: string,
  lang?: string | null,
  fallback?: string,
): string {
  const code = normalizeLanguageCode(lang);
  return DICTIONARY[code]?.[key] || DICTIONARY.en[key] || fallback || key;
}

// Reactive client-side language store so changing language updates all mounted screens immediately
const langListeners = new Set<(lang: SupportedLanguageCode) => void>();
let currentActiveLang: SupportedLanguageCode | null = null;

export function getActiveLanguage(): SupportedLanguageCode {
  if (currentActiveLang) return currentActiveLang;
  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem("openclub_player_prefs_v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.preferredLanguage) {
          currentActiveLang = normalizeLanguageCode(parsed.preferredLanguage);
          return currentActiveLang;
        }
      }
    } catch {
      // ignore
    }
  }
  return "en";
}

export function setActiveLanguage(lang?: string | null) {
  const normalized = normalizeLanguageCode(lang);
  currentActiveLang = normalized;
  langListeners.forEach((fn) => fn(normalized));
}

export function useMobileI18n() {
  const [lang, setLang] = useState<SupportedLanguageCode>(() => getActiveLanguage());

  useEffect(() => {
    setLang(getActiveLanguage());
    const listener = (next: SupportedLanguageCode) => setLang(next);
    langListeners.add(listener);
    return () => {
      langListeners.delete(listener);
    };
  }, []);

  const t = (key: string, fallback?: string) => translateMobile(key, lang, fallback);
  const dir = getLanguageDir(lang);
  return { lang, dir, t };
}
