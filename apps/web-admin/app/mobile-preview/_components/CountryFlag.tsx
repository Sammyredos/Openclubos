"use client";

import React from "react";

const PHONE_PREFIX_TO_ISO: Array<[string, string]> = [
  ["+234", "NG"],
  ["234", "NG"],
  ["+27", "ZA"],
  ["+254", "KE"],
  ["+233", "GH"],
  ["+20", "EG"],
  ["+212", "MA"],
  ["+230", "MU"],
  ["+264", "NA"],
  ["+260", "ZM"],
  ["+263", "ZW"],
  ["+250", "RW"],
  ["+255", "TZ"],
  ["+256", "UG"],
  ["+267", "BW"],
  ["+221", "SN"],
  ["+225", "CI"],
  ["+237", "CM"],
  ["+216", "TN"],
  ["+213", "DZ"],
  ["+251", "ET"],
  ["+353", "IE"],
  ["+971", "AE"],
  ["+966", "SA"],
  ["+44", "GB"],
  ["+33", "FR"],
  ["+49", "DE"],
  ["+34", "ES"],
  ["+39", "IT"],
  ["+31", "NL"],
  ["+32", "BE"],
  ["+351", "PT"],
  ["+41", "CH"],
  ["+46", "SE"],
  ["+47", "NO"],
  ["+45", "DK"],
  ["+61", "AU"],
  ["+91", "IN"],
  ["+86", "CN"],
  ["+81", "JP"],
  ["+82", "KR"],
  ["+55", "BR"],
  ["+52", "MX"],
  ["+54", "AR"],
  ["+1", "US"],
];

const COUNTRY_NAME_TO_ISO: Record<string, string> = {
  nigeria: "NG",
  "south africa": "ZA",
  kenya: "KE",
  ghana: "GH",
  egypt: "EG",
  morocco: "MA",
  mauritius: "MU",
  namibia: "NA",
  zambia: "ZM",
  zimbabwe: "ZW",
  rwanda: "RW",
  tanzania: "TZ",
  uganda: "UG",
  botswana: "BW",
  senegal: "SN",
  "ivory coast": "CI",
  "cote d'ivoire": "CI",
  cameroon: "CM",
  tunisia: "TN",
  algeria: "DZ",
  ethiopia: "ET",
  "united kingdom": "GB",
  uk: "GB",
  england: "GB",
  scotland: "GB",
  ireland: "IE",
  "united states": "US",
  usa: "US",
  canada: "CA",
  australia: "AU",
  france: "FR",
  germany: "DE",
  spain: "ES",
  italy: "IT",
  netherlands: "NL",
  belgium: "BE",
  portugal: "PT",
  switzerland: "CH",
  sweden: "SE",
  norway: "NO",
  denmark: "DK",
  "united arab emirates": "AE",
  uae: "AE",
  "saudi arabia": "SA",
  india: "IN",
  china: "CN",
  japan: "JP",
  "south korea": "KR",
  brazil: "BR",
  mexico: "MX",
  argentina: "AR",
};

export function normalizeCountryIso(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  if (/^[A-Za-z]{2}$/.test(trimmed)) return trimmed.toUpperCase();
  const mapped = COUNTRY_NAME_TO_ISO[trimmed.toLowerCase()];
  return mapped || null;
}

export function resolvePlayerCountryIso(source?: {
  country?: string | null;
  countryIso?: string | null;
  phone?: string | null;
  club?: { country?: string | null } | string | null;
  clubCountry?: string | null;
} | null): string | null {
  if (!source) return null;
  const direct =
    normalizeCountryIso(source.countryIso) ||
    normalizeCountryIso(source.country) ||
    normalizeCountryIso(source.clubCountry) ||
    normalizeCountryIso(typeof source.club === "object" && source.club ? source.club.country : null);
  if (direct) return direct;

  const phone = String(source.phone || "").replace(/[\s()-]/g, "");
  if (phone) {
    for (const [prefix, iso] of PHONE_PREFIX_TO_ISO) {
      if (phone.startsWith(prefix)) return iso;
    }
    if (/^0[789][01]\d{8}$/.test(phone)) return "NG";
  }
  return null;
}

export function CountryFlag({
  iso,
  className = "w-[18px] h-[13px]",
}: {
  iso?: string | null;
  className?: string;
}) {
  const [cdnFailed, setCdnFailed] = React.useState(false);
  const code = normalizeCountryIso(iso);

  React.useEffect(() => {
    setCdnFailed(false);
  }, [code]);

  if (!code) return null;

  const wrapClass = `${className} rounded-[2.5px] overflow-hidden shrink-0 inline-block shadow-[0_0_0_0.5px_rgba(15,61,46,0.2)]`;

  switch (code) {
    case "NG":
      return (
        <svg viewBox="0 0 24 18" className={wrapClass} aria-label="Nigeria" role="img">
          <rect width="8" height="18" x="0" fill="#008751" />
          <rect width="8" height="18" x="8" fill="#FFFFFF" />
          <rect width="8" height="18" x="16" fill="#008751" />
        </svg>
      );
    case "ZA":
      return (
        <svg viewBox="0 0 24 18" className={wrapClass} aria-label="South Africa" role="img">
          <rect width="24" height="9" y="0" fill="#E03C31" />
          <rect width="24" height="9" y="9" fill="#001489" />
          <polygon points="0,0 11,9 0,18" fill="#000000" />
          <path d="M0,0 L10.5,9 L0,18 M10.5,9 L24,9" stroke="#FFFFFF" strokeWidth="4.2" fill="none" />
          <path d="M0,0 L10.5,9 L0,18 M10.5,9 L24,9" stroke="#007749" strokeWidth="2.6" fill="none" />
          <polygon points="0,2.6 7.4,9 0,15.4" fill="#FFB81C" />
          <polygon points="0,4.2 5.6,9 0,13.8" fill="#000000" />
        </svg>
      );
    case "KE":
      return (
        <svg viewBox="0 0 24 18" className={wrapClass} aria-label="Kenya" role="img">
          <rect width="24" height="5.5" y="0" fill="#000000" />
          <rect width="24" height="1" y="5.5" fill="#FFFFFF" />
          <rect width="24" height="5" y="6.5" fill="#BB0000" />
          <rect width="24" height="1" y="11.5" fill="#FFFFFF" />
          <rect width="24" height="5.5" y="12.5" fill="#006600" />
          <ellipse cx="12" cy="9" rx="2.2" ry="3.8" fill="#BB0000" stroke="#FFFFFF" strokeWidth="0.6" />
        </svg>
      );
    case "GH":
      return (
        <svg viewBox="0 0 24 18" className={wrapClass} aria-label="Ghana" role="img">
          <rect width="24" height="6" y="0" fill="#CE1126" />
          <rect width="24" height="6" y="6" fill="#FCD116" />
          <rect width="24" height="6" y="12" fill="#006B3F" />
          <polygon points="12,6.7 12.7,8.7 14.8,8.7 13.1,9.9 13.7,11.9 12,10.7 10.3,11.9 10.9,9.9 9.2,8.7 11.3,8.7" fill="#000000" />
        </svg>
      );
    case "EG":
      return (
        <svg viewBox="0 0 24 18" className={wrapClass} aria-label="Egypt" role="img">
          <rect width="24" height="6" y="0" fill="#CE1126" />
          <rect width="24" height="6" y="6" fill="#FFFFFF" />
          <rect width="24" height="6" y="12" fill="#000000" />
          <circle cx="12" cy="9" r="1.6" fill="#C09300" />
        </svg>
      );
    case "MA":
      return (
        <svg viewBox="0 0 24 18" className={wrapClass} aria-label="Morocco" role="img">
          <rect width="24" height="18" fill="#C1272D" />
          <polygon points="12,5.5 13,8.5 16,8.5 13.6,10.2 14.5,13 12,11.3 9.5,13 10.4,10.2 8,8.5 11,8.5" fill="none" stroke="#006233" strokeWidth="1.2" />
        </svg>
      );
    case "MU":
      return (
        <svg viewBox="0 0 24 18" className={wrapClass} aria-label="Mauritius" role="img">
          <rect width="24" height="4.5" y="0" fill="#EA2839" />
          <rect width="24" height="4.5" y="4.5" fill="#1A206D" />
          <rect width="24" height="4.5" y="9" fill="#FFD500" />
          <rect width="24" height="4.5" y="13.5" fill="#00A551" />
        </svg>
      );
    case "NA":
      return (
        <svg viewBox="0 0 24 18" className={wrapClass} aria-label="Namibia" role="img">
          <polygon points="0,0 24,0 0,18" fill="#003580" />
          <polygon points="24,0 24,18 0,18" fill="#009543" />
          <line x1="0" y1="18" x2="24" y2="0" stroke="#FFFFFF" strokeWidth="5.2" />
          <line x1="0" y1="18" x2="24" y2="0" stroke="#D21034" strokeWidth="3.4" />
          <circle cx="5.2" cy="4.6" r="2" fill="#FFCE00" />
        </svg>
      );
    case "ZM":
      return (
        <svg viewBox="0 0 24 18" className={wrapClass} aria-label="Zambia" role="img">
          <rect width="24" height="18" fill="#198A00" />
          <rect width="2.5" height="9" x="16.5" y="9" fill="#DE2010" />
          <rect width="2.5" height="9" x="19" y="9" fill="#000000" />
          <rect width="2.5" height="9" x="21.5" y="9" fill="#EF7D00" />
          <ellipse cx="20" cy="5.5" rx="2.5" ry="1.2" fill="#EF7D00" />
        </svg>
      );
    case "ZW":
      return (
        <svg viewBox="0 0 24 18" className={wrapClass} aria-label="Zimbabwe" role="img">
          <rect width="24" height="2.6" y="0" fill="#006400" />
          <rect width="24" height="2.6" y="2.6" fill="#FFD200" />
          <rect width="24" height="2.6" y="5.2" fill="#D40000" />
          <rect width="24" height="2.4" y="7.8" fill="#000000" />
          <rect width="24" height="2.6" y="10.2" fill="#D40000" />
          <rect width="24" height="2.6" y="12.8" fill="#FFD200" />
          <rect width="24" height="2.6" y="15.4" fill="#006400" />
          <polygon points="0,0 10,9 0,18" fill="#FFFFFF" stroke="#000000" strokeWidth="0.7" />
          <circle cx="3.6" cy="9" r="1.7" fill="#D40000" />
        </svg>
      );
    case "BW":
      return (
        <svg viewBox="0 0 24 18" className={wrapClass} aria-label="Botswana" role="img">
          <rect width="24" height="18" fill="#75AADB" />
          <rect width="24" height="5" y="6.5" fill="#FFFFFF" />
          <rect width="24" height="3.2" y="7.4" fill="#000000" />
        </svg>
      );
    case "RW":
      return (
        <svg viewBox="0 0 24 18" className={wrapClass} aria-label="Rwanda" role="img">
          <rect width="24" height="9" y="0" fill="#00A1DE" />
          <rect width="24" height="4.5" y="9" fill="#FAD201" />
          <rect width="24" height="4.5" y="13.5" fill="#20603D" />
          <circle cx="18.5" cy="4.2" r="1.8" fill="#E5BE01" />
        </svg>
      );
    case "TZ":
      return (
        <svg viewBox="0 0 24 18" className={wrapClass} aria-label="Tanzania" role="img">
          <polygon points="0,0 24,0 0,18" fill="#1EB53A" />
          <polygon points="24,0 24,18 0,18" fill="#00A3DD" />
          <line x1="0" y1="18" x2="24" y2="0" stroke="#FCD116" strokeWidth="5.4" />
          <line x1="0" y1="18" x2="24" y2="0" stroke="#000000" strokeWidth="3.6" />
        </svg>
      );
    case "UG":
      return (
        <svg viewBox="0 0 24 18" className={wrapClass} aria-label="Uganda" role="img">
          <rect width="24" height="3" y="0" fill="#000000" />
          <rect width="24" height="3" y="3" fill="#FCDC04" />
          <rect width="24" height="3" y="6" fill="#D90000" />
          <rect width="24" height="3" y="9" fill="#000000" />
          <rect width="24" height="3" y="12" fill="#FCDC04" />
          <rect width="24" height="3" y="15" fill="#D90000" />
          <circle cx="12" cy="9" r="2.6" fill="#FFFFFF" />
        </svg>
      );
    case "SN":
      return (
        <svg viewBox="0 0 24 18" className={wrapClass} aria-label="Senegal" role="img">
          <rect width="8" height="18" x="0" fill="#00853F" />
          <rect width="8" height="18" x="8" fill="#FDEF42" />
          <rect width="8" height="18" x="16" fill="#E31B23" />
          <polygon points="12,6.7 12.7,8.7 14.8,8.7 13.1,9.9 13.7,11.9 12,10.7 10.3,11.9 10.9,9.9 9.2,8.7 11.3,8.7" fill="#00853F" />
        </svg>
      );
    case "CI":
      return (
        <svg viewBox="0 0 24 18" className={wrapClass} aria-label="Côte d'Ivoire" role="img">
          <rect width="8" height="18" x="0" fill="#F77F00" />
          <rect width="8" height="18" x="8" fill="#FFFFFF" />
          <rect width="8" height="18" x="16" fill="#009E60" />
        </svg>
      );
    case "CM":
      return (
        <svg viewBox="0 0 24 18" className={wrapClass} aria-label="Cameroon" role="img">
          <rect width="8" height="18" x="0" fill="#007A5E" />
          <rect width="8" height="18" x="8" fill="#CE1126" />
          <rect width="8" height="18" x="16" fill="#FCD116" />
          <polygon points="12,6.7 12.7,8.7 14.8,8.7 13.1,9.9 13.7,11.9 12,10.7 10.3,11.9 10.9,9.9 9.2,8.7 11.3,8.7" fill="#FCD116" />
        </svg>
      );
    case "GB":
      return (
        <svg viewBox="0 0 24 18" className={wrapClass} aria-label="United Kingdom" role="img">
          <rect width="24" height="18" fill="#012169" />
          <path d="M0,0 L24,18 M24,0 L0,18" stroke="#FFFFFF" strokeWidth="3.2" />
          <path d="M0,0 L24,18 M24,0 L0,18" stroke="#C8102E" strokeWidth="1.4" />
          <path d="M12,0 V18 M0,9 H24" stroke="#FFFFFF" strokeWidth="5" />
          <path d="M12,0 V18 M0,9 H24" stroke="#C8102E" strokeWidth="3" />
        </svg>
      );
    case "US":
      return (
        <svg viewBox="0 0 24 18" className={wrapClass} aria-label="United States" role="img">
          <rect width="24" height="18" fill="#FFFFFF" />
          {[0, 2.77, 5.54, 8.31, 11.08, 13.85, 16.62].map((y, i) => (
            <rect key={i} width="24" height="1.38" y={y} fill="#B22234" />
          ))}
          <rect width="10.5" height="9.7" fill="#3C3B6E" />
        </svg>
      );
    case "CA":
      return (
        <svg viewBox="0 0 24 18" className={wrapClass} aria-label="Canada" role="img">
          <rect width="6" height="18" x="0" fill="#FF0000" />
          <rect width="12" height="18" x="6" fill="#FFFFFF" />
          <rect width="6" height="18" x="18" fill="#FF0000" />
          <path d="M12,4.5 L13.1,7.4 L15.2,6.8 L14.4,9.2 L16,10.2 L13.5,11.2 L13.8,12.8 L12.4,12.2 L12.4,14 L11.6,14 L11.6,12.2 L10.2,12.8 L10.5,11.2 L8,10.2 L9.6,9.2 L8.8,6.8 L10.9,7.4 Z" fill="#FF0000" />
        </svg>
      );
    case "AU":
      return (
        <svg viewBox="0 0 24 18" className={wrapClass} aria-label="Australia" role="img">
          <rect width="24" height="18" fill="#00008B" />
          <rect width="12" height="9" fill="#012169" />
          <path d="M0,0 L12,9 M12,0 L0,9" stroke="#FFFFFF" strokeWidth="1.6" />
          <path d="M6,0 V9 M0,4.5 H12" stroke="#FFFFFF" strokeWidth="2.4" />
          <path d="M6,0 V9 M0,4.5 H12" stroke="#C8102E" strokeWidth="1.4" />
          <circle cx="6" cy="13.5" r="1.4" fill="#FFFFFF" />
          <circle cx="18" cy="5" r="1" fill="#FFFFFF" />
          <circle cx="20.5" cy="8.5" r="0.9" fill="#FFFFFF" />
          <circle cx="17.5" cy="13" r="1" fill="#FFFFFF" />
        </svg>
      );
    case "IE":
      return (
        <svg viewBox="0 0 24 18" className={wrapClass} aria-label="Ireland" role="img">
          <rect width="8" height="18" x="0" fill="#169B62" />
          <rect width="8" height="18" x="8" fill="#FFFFFF" />
          <rect width="8" height="18" x="16" fill="#FF883E" />
        </svg>
      );
    case "FR":
      return (
        <svg viewBox="0 0 24 18" className={wrapClass} aria-label="France" role="img">
          <rect width="8" height="18" x="0" fill="#002395" />
          <rect width="8" height="18" x="8" fill="#FFFFFF" />
          <rect width="8" height="18" x="16" fill="#ED2939" />
        </svg>
      );
    case "DE":
      return (
        <svg viewBox="0 0 24 18" className={wrapClass} aria-label="Germany" role="img">
          <rect width="24" height="6" y="0" fill="#000000" />
          <rect width="24" height="6" y="6" fill="#DD0000" />
          <rect width="24" height="6" y="12" fill="#FFCE00" />
        </svg>
      );
    case "ES":
      return (
        <svg viewBox="0 0 24 18" className={wrapClass} aria-label="Spain" role="img">
          <rect width="24" height="4.5" y="0" fill="#AA151B" />
          <rect width="24" height="9" y="4.5" fill="#F1BF00" />
          <rect width="24" height="4.5" y="13.5" fill="#AA151B" />
        </svg>
      );
    case "IT":
      return (
        <svg viewBox="0 0 24 18" className={wrapClass} aria-label="Italy" role="img">
          <rect width="8" height="18" x="0" fill="#009246" />
          <rect width="8" height="18" x="8" fill="#FFFFFF" />
          <rect width="8" height="18" x="16" fill="#CE2B37" />
        </svg>
      );
    case "NL":
      return (
        <svg viewBox="0 0 24 18" className={wrapClass} aria-label="Netherlands" role="img">
          <rect width="24" height="6" y="0" fill="#AE1C28" />
          <rect width="24" height="6" y="6" fill="#FFFFFF" />
          <rect width="24" height="6" y="12" fill="#21468B" />
        </svg>
      );
    case "BE":
      return (
        <svg viewBox="0 0 24 18" className={wrapClass} aria-label="Belgium" role="img">
          <rect width="8" height="18" x="0" fill="#000000" />
          <rect width="8" height="18" x="8" fill="#FDDA24" />
          <rect width="8" height="18" x="16" fill="#EF3340" />
        </svg>
      );
    case "CH":
      return (
        <svg viewBox="0 0 24 18" className={wrapClass} aria-label="Switzerland" role="img">
          <rect width="24" height="18" fill="#D52B1E" />
          <rect x="10.2" y="4" width="3.6" height="10" fill="#FFFFFF" />
          <rect x="7" y="7.2" width="10" height="3.6" fill="#FFFFFF" />
        </svg>
      );
    case "AE":
      return (
        <svg viewBox="0 0 24 18" className={wrapClass} aria-label="United Arab Emirates" role="img">
          <rect width="24" height="6" y="0" fill="#00732F" />
          <rect width="24" height="6" y="6" fill="#FFFFFF" />
          <rect width="24" height="6" y="12" fill="#000000" />
          <rect width="6" height="18" x="0" fill="#FF0000" />
        </svg>
      );
    case "IN":
      return (
        <svg viewBox="0 0 24 18" className={wrapClass} aria-label="India" role="img">
          <rect width="24" height="6" y="0" fill="#FF9933" />
          <rect width="24" height="6" y="6" fill="#FFFFFF" />
          <rect width="24" height="6" y="12" fill="#138808" />
          <circle cx="12" cy="9" r="1.8" fill="none" stroke="#000080" strokeWidth="0.7" />
        </svg>
      );
    case "BR":
      return (
        <svg viewBox="0 0 24 18" className={wrapClass} aria-label="Brazil" role="img">
          <rect width="24" height="18" fill="#009B3A" />
          <polygon points="12,2.5 21,9 12,15.5 3,9" fill="#FEDF00" />
          <circle cx="12" cy="9" r="3.2" fill="#002776" />
        </svg>
      );
    case "JP":
      return (
        <svg viewBox="0 0 24 18" className={wrapClass} aria-label="Japan" role="img">
          <rect width="24" height="18" fill="#FFFFFF" />
          <circle cx="12" cy="9" r="4.5" fill="#BC002D" />
        </svg>
      );
    default:
      if (!cdnFailed) {
        return (
          <img
            src={`https://flagcdn.com/${code.toLowerCase()}.svg`}
            alt={code}
            loading="lazy"
            decoding="async"
            onError={() => setCdnFailed(true)}
            className={`${wrapClass} object-cover`}
          />
        );
      }
      return (
        <span
          className="inline-flex items-center justify-center px-1.5 h-[15px] rounded-[3px] bg-[#0f3d2e]/10 text-[#0f3d2e] text-[9px] font-bold tracking-tight shrink-0"
          title={code}
        >
          {code}
        </span>
      );
  }
}
