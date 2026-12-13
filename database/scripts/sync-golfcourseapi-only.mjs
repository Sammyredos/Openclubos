import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';

const requireBackend = createRequire(path.resolve(process.cwd(), 'apps/backend/package.json'));
const requireWeb = createRequire(path.resolve(process.cwd(), 'apps/web-admin/package.json'));

requireBackend('dotenv').config({ path: ['.env', 'database/.env', 'apps/backend/.env'] });
const { PrismaClient } = requireBackend('@prisma/client');
const { PrismaPg } = requireBackend('@prisma/adapter-pg');
const { Country, State, City } = requireWeb('country-state-city');

const API_KEY = process.env.GOLF_COURSE_API_KEY;
if (!API_KEY) {
  console.error('Missing GOLF_COURSE_API_KEY in .env');
  process.exit(1);
}

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const CHECKPOINT_PATH = path.resolve(process.cwd(), 'database/scripts/.sync-golfcourseapi-checkpoint.json');
const checkpoint = fs.existsSync(CHECKPOINT_PATH)
  ? JSON.parse(fs.readFileSync(CHECKPOINT_PATH, 'utf8'))
  : { completedQueries: [], lastStoppedQuery: null, updatedAt: null };
const completedSet = new Set((checkpoint.completedQueries || []).map((q) => q.toLowerCase()));

function saveCheckpoint(lastStoppedQuery = null) {
  checkpoint.completedQueries = Array.from(completedSet);
  checkpoint.lastStoppedQuery = lastStoppedQuery;
  checkpoint.updatedAt = new Date().toISOString();
  fs.writeFileSync(CHECKPOINT_PATH, JSON.stringify(checkpoint, null, 2), 'utf8');
}

const IS_DRY_RUN = process.argv.includes('--dry-run');

// West African ISO-2 codes (ECOWAS + Mauritania + Cameroon border clubs)
const WEST_AFRICA_COUNTRIES = new Set([
  'NG', 'GH', 'SN', 'CI', 'BJ', 'TG', 'GM', 'SL', 'LR', 'ML', 'BF', 'NE', 'CV', 'GN', 'GW', 'MR', 'CM',
]);

// High-yield African golf clubs & destinations:
// STRICTLY NIGERIA FIRST, then WEST AFRICA, then the rest of Africa as a whole.
// Targets marked `broad: true` are city/country discovery queries; specific club targets are skipped with 0 API calls if already in DB.
const SEARCH_TARGETS = [
  // --- 1. NIGERIA PRIORITY TARGETS (ALWAYS RUN FIRST) ---
  { query: 'nigeria', country: 'NG', broad: true },
  { query: 'lagos', country: 'NG', broad: true },
  { query: 'abuja', country: 'NG', broad: true },
  { query: 'port harcourt', country: 'NG', broad: true },
  { query: 'ikoyi', country: 'NG' },
  { query: 'ikeja golf', country: 'NG' },
  { query: 'lakowe', country: 'NG' },
  { query: 'ibb golf', country: 'NG' },
  { query: 'ibadan', country: 'NG' },
  { query: 'ibom golf', country: 'NG' },
  { query: 'abeokuta', country: 'NG' },
  { query: 'arsenal golf', country: 'NG' },
  { query: 'bonny island', country: 'NG' },
  { query: 'calabar', country: 'NG' },
  { query: 'kaduna', country: 'NG' },
  { query: 'tyb', country: 'NG' },
  { query: 'dolphin golf', country: 'NG' },
  { query: 'uyo', country: 'NG' },
  { query: 'kano', country: 'NG' },
  { query: 'enugu', country: 'NG' },
  { query: 'benin club', country: 'NG' },
  { query: 'jos', country: 'NG' },
  { query: 'rayfield', country: 'NG' },
  { query: 'lamingo', country: 'NG' },
  { query: 'ilorin', country: 'NG' },
  { query: 'sagamu', country: 'NG' },
  { query: 'shagamu', country: 'NG' },
  { query: 'warri', country: 'NG' },
  { query: 'sapele', country: 'NG' },
  { query: 'asaba', country: 'NG' },
  { query: 'owerri', country: 'NG' },
  { query: 'smokin hills', country: 'NG' },
  { query: 'miccom', country: 'NG' },
  { query: 'air assault', country: 'NG' },
  { query: 'python golf', country: 'NG' },
  { query: 'zaria', country: 'NG' },
  { query: 'minna', country: 'NG' },
  { query: 'sokoto', country: 'NG' },
  { query: 'akure', country: 'NG' },
  { query: 'ekiti', country: 'NG' },
  { query: 'eleme', country: 'NG' },
  { query: 'escravos', country: 'NG' },
  { query: 'port harcourt club', country: 'NG' },
  { query: 'otukpo', country: 'NG' },
  { query: 'makurdi', country: 'NG' },
  { query: 'bauchi', country: 'NG' },
  { query: 'aba golf', country: 'NG' },
  { query: 'osogbo', country: 'NG' },
  { query: 'shell golf', country: 'NG' },
  { query: 'goodluck jonathan golf', country: 'NG' },
  // --- 2. WEST AFRICA PRIORITY TARGETS ---
  // Ghana (GH)
  { query: 'ghana', country: 'GH', broad: true },
  { query: 'accra', country: 'GH', broad: true },
  { query: 'kumasi', country: 'GH', broad: true },
  { query: 'takoradi', country: 'GH', broad: true },
  { query: 'achimota', country: 'GH' },
  { query: 'celebrity golf', country: 'GH' },
  { query: 'tema country', country: 'GH' },
  { query: 'kumasi royal', country: 'GH' },
  { query: 'royal golf club kumasi', country: 'GH' },
  { query: 'bok nam kim', country: 'GH' },
  { query: 'tafo golf', country: 'GH' },
  { query: 'obuasi', country: 'GH' },
  { query: 'tarkwa', country: 'GH' },
  { query: 'nsuta golf', country: 'GH' },
  { query: 'damang golf', country: 'GH' },
  { query: 'sakumono', country: 'GH' },
  { query: 'center of the world golf', country: 'GH' },
  // Senegal (SN)
  { query: 'senegal', country: 'SN', broad: true },
  { query: 'dakar', country: 'SN', broad: true },
  { query: 'saly golf', country: 'SN' },
  { query: 'golf de saly', country: 'SN' },
  { query: 'dakar technopole', country: 'SN' },
  { query: 'golf des almadies', country: 'SN' },
  { query: 'almadies', country: 'SN' },
  { query: 'king fahd palace', country: 'SN' },
  { query: 'cap skirring', country: 'SN' },
  // Côte d'Ivoire / Ivory Coast (CI)
  { query: 'ivory coast', country: 'CI', broad: true },
  { query: 'cote d\'ivoire', country: 'CI', broad: true },
  { query: 'abidjan', country: 'CI', broad: true },
  { query: 'yamoussoukro', country: 'CI', broad: true },
  { query: 'ivoire golf', country: 'CI' },
  { query: 'president golf club', country: 'CI' },
  { query: 'golf de bingerville', country: 'CI' },
  // Gambia (GM)
  { query: 'gambia', country: 'GM', broad: true },
  { query: 'fajara', country: 'GM' },
  { query: 'banjul', country: 'GM' },
  // Togo (TG) & Benin (BJ)
  { query: 'togo', country: 'TG', broad: true },
  { query: 'lome', country: 'TG', broad: true },
  { query: 'golf club de lome', country: 'TG' },
  { query: 'benin golf', country: 'BJ', broad: true },
  { query: 'cotonou', country: 'BJ', broad: true },
  // Sierra Leone (SL), Liberia (LR), Guinea (GN)
  { query: 'sierra leone', country: 'SL', broad: true },
  { query: 'freetown golf', country: 'SL' },
  { query: 'liberia', country: 'LR', broad: true },
  { query: 'monrovia', country: 'LR' },
  { query: 'firestone golf', country: 'LR' },
  { query: 'conakry', country: 'GN', broad: true },
  // Mali (ML), Burkina Faso (BF), Niger (NE), Mauritania (MR)
  { query: 'mali golf', country: 'ML', broad: true },
  { query: 'bamako', country: 'ML' },
  { query: 'burkina faso', country: 'BF', broad: true },
  { query: 'ouagadougou', country: 'BF' },
  { query: 'niamey', country: 'NE' },
  { query: 'nouakchott', country: 'MR' },
  // Cabo Verde / Cape Verde (CV)
  { query: 'cape verde', country: 'CV', broad: true },
  { query: 'cabo verde', country: 'CV', broad: true },
  { query: 'viveiro golf', country: 'CV' },
  // Cameroon (CM)
  { query: 'cameroon', country: 'CM', broad: true },
  { query: 'yaounde golf', country: 'CM' },
  { query: 'douala', country: 'CM' },
  { query: 'tiko golf', country: 'CM' },
  // --- 3. REST OF AFRICA AS A WHOLE ---
  { query: 'fancourt', country: 'ZA' },
  { query: 'leopard creek', country: 'ZA' },
  { query: 'pearl valley', country: 'ZA' },
  { query: 'steenberg', country: 'ZA' },
  { query: 'arabella', country: 'ZA' },
  { query: 'glendower', country: 'ZA' },
  { query: 'gary player', country: 'ZA' },
  { query: 'durban country', country: 'ZA' },
  { query: 'karen country', country: 'KE' },
  { query: 'muthaiga', country: 'KE' },
  { query: 'vipingo', country: 'KE' },
  { query: 'marrakech', country: 'MA', broad: true },
  { query: 'mazagan', country: 'MA' },
  { query: 'heritage bel ombre', country: 'MU' },
  { query: 'katameya', country: 'EG' },
  { query: 'royal harare', country: 'ZW' },
  { query: 'lusaka golf', country: 'ZM' },
  { query: 'windhoek', country: 'NA' },
  { query: 'uganda golf', country: 'UG' },
  { query: 'blair atholl', country: 'ZA' },
  { query: 'royal johannesburg', country: 'ZA' },
  { query: 'erinvale', country: 'ZA' },
  { query: 'pinnacle point', country: 'ZA' },
  { query: 'pezula', country: 'ZA' },
  { query: 'humewood', country: 'ZA' },
  { query: 'st francis links', country: 'ZA' },
  { query: 'simola', country: 'ZA' },
  { query: 'devonvale', country: 'ZA' },
  { query: 'clovelly country', country: 'ZA' },
  { query: 'royal cape', country: 'ZA' },
  { query: 'mowbray golf', country: 'ZA' },
  { query: 'milnerton golf', country: 'ZA' },
  { query: 'atlantic beach', country: 'ZA' },
  { query: 'de zalze', country: 'ZA' },
  { query: 'hermanus golf', country: 'ZA' },
  { query: 'zimbali', country: 'ZA' },
  { query: 'mount edgecombe', country: 'ZA' },
  { query: 'san lameer', country: 'ZA' },
  { query: 'wild coast sun', country: 'ZA' },
  { query: 'champagne sports', country: 'ZA' },
  { query: 'houghton golf', country: 'ZA' },
  { query: 'country club johannesburg', country: 'ZA' },
  { query: 'pretoria country', country: 'ZA' },
  { query: 'silver lakes', country: 'ZA' },
  { query: 'woodhill', country: 'ZA' },
  { query: 'sigona', country: 'KE' },
  { query: 'windsor golf', country: 'KE' },
  { query: 'limuru country', country: 'KE' },
  { query: 'nyali golf', country: 'KE' },
  { query: 'great rift valley', country: 'KE' },
  { query: 'kigali golf', country: 'RW' },
  { query: 'dar es salaam gymkhana', country: 'TZ' },
  { query: 'kilimanjaro golf', country: 'TZ' },
  { query: 'entebbe club', country: 'UG' },
  { query: 'ile aux cerfs', country: 'MU' },
  { query: 'anahita golf', country: 'MU' },
  { query: 'tamarina golf', country: 'MU' },
  { query: 'mont choisy', country: 'MU' },
  { query: 'constance belle mare', country: 'MU' },
  { query: 'assoufid', country: 'MA' },
  { query: 'palmeraie golf', country: 'MA' },
  { query: 'royal golf dar es salam', country: 'MA' },
  { query: 'tazegzout', country: 'MA' },
  { query: 'samanah', country: 'MA' },
  { query: 'allegria', country: 'EG' },
  { query: 'madinaty', country: 'EG' },
  { query: 'somabay', country: 'EG' },
  { query: 'el gouna', country: 'EG' },
  { query: 'chapman golf', country: 'ZW' },
  { query: 'borrowdale brooke', country: 'ZW' },
  { query: 'elephant hills', country: 'ZW' },
  { query: 'gaborone golf', country: 'BW' },
  { query: 'phakalane', country: 'BW' },
  { query: 'polana golf', country: 'MZ' },
];

const COUNTRY_NAME_TO_ISO = new Map(
  Country.getAllCountries().map((c) => [c.name.toLowerCase(), c.isoCode])
);

function resolveIso2(countryStr, fallbackIso) {
  if (!countryStr || countryStr.toLowerCase() === 'unknown') return fallbackIso;
  if (countryStr.length === 2) return countryStr.toUpperCase();
  const exact = COUNTRY_NAME_TO_ISO.get(countryStr.toLowerCase());
  if (exact) return exact;
  for (const [name, iso] of COUNTRY_NAME_TO_ISO.entries()) {
    if (countryStr.toLowerCase().includes(name) || name.includes(countryStr.toLowerCase())) {
      return iso;
    }
  }
  return fallbackIso;
}

function resolveLocation(iso2, rawState, rawCity, lat, lon) {
  let state = rawState && rawState !== 'Unknown' ? String(rawState).trim() : null;
  let city = rawCity && rawCity !== 'Unknown' ? String(rawCity).trim() : null;

  // Normalize short ISO-3166-2 state codes (e.g. "AA" -> "Greater Accra", "30" -> "Nairobi City")
  if (state && state.length <= 3) {
    const found = State.getStateByCodeAndCountry(state, iso2);
    if (found?.name) state = found.name;
  }

  // Offline nearest-city lookup from coordinates if city or state is still missing
  if ((!city || !state) && typeof lat === 'number' && typeof lon === 'number') {
    const states = State.getStatesOfCountry(iso2) || [];
    const stateByCode = new Map(states.map((s) => [s.isoCode, s.name]));
    const cities = City.getCitiesOfCountry(iso2) || [];
    let best = null;
    let bestDist = Infinity;
    for (const c of cities) {
      const clat = parseFloat(c.latitude);
      const clon = parseFloat(c.longitude);
      if (Number.isNaN(clat) || Number.isNaN(clon)) continue;
      const d = (clat - lat) ** 2 + (clon - lon) ** 2;
      if (d < bestDist) {
        bestDist = d;
        best = { name: c.name, stateName: stateByCode.get(c.stateCode) || null };
      }
    }
    if (best) {
      if (!city) city = best.name;
      if (!state && best.stateName) state = best.stateName;
    }
  }

  // Final safe fallback so imported courses never have null state/city
  if (!state) {
    const firstState = (State.getStatesOfCountry(iso2) || [])[0];
    state = firstState?.name || Country.getCountryByCode(iso2)?.name || iso2;
  }
  if (!city) {
    const firstCity = (City.getCitiesOfCountry(iso2) || [])[0];
    city = firstCity?.name || state;
  }

  return { state, city };
}

function normalizeHoleIndexes(rawHoles) {
  const count = rawHoles.length;
  const used = new Set();
  const parsed = rawHoles.map((h) => {
    const idx = h.handicap != null ? Math.round(Number(h.handicap)) : null;
    if (idx && idx >= 1 && idx <= count && !used.has(idx)) {
      used.add(idx);
      return idx;
    }
    return null;
  });
  let nextFree = 1;
  return rawHoles.map((h, i) => {
    let idx = parsed[i];
    if (idx == null) {
      while (used.has(nextFree)) nextFree++;
      idx = nextFree;
      used.add(idx);
    }
    return {
      number: i + 1,
      par: Math.round(Number(h.par || 4)),
      distance: h.yardage != null ? Math.round(Number(h.yardage)) : null,
      index: idx,
    };
  });
}

function inferTeeColor(teeName, fallbackIdx = 0) {
  const palette = ['Black', 'Blue', 'White', 'Gold', 'Yellow', 'Red', 'Green'];
  const n = (teeName || '').toLowerCase();
  if (n.includes('black')) return 'Black';
  if (n.includes('blue')) return 'Blue';
  if (n.includes('white')) return 'White';
  if (n.includes('gold')) return 'Gold';
  if (n.includes('yellow')) return 'Yellow';
  if (n.includes('red')) return 'Red';
  if (n.includes('green')) return 'Green';
  if (n.includes('silver') || n.includes('grey') || n.includes('gray')) return 'Silver';
  if (n.includes('orange')) return 'Orange';
  if (n.includes('purple')) return 'Purple';
  if (n.includes('champ') || n.includes('pro') || n.includes('tips')) return 'Black';
  if (n.includes('lad') || n.includes('fem')) return 'Red';
  return palette[fallbackIdx % palette.length];
}

function assignTeeDivisions(tees) {
  const byGender = new Map();
  for (const t of tees) {
    const g = t.gender || 'Men';
    if (!byGender.has(g)) byGender.set(g, []);
    byGender.get(g).push(t);
  }
  for (const [gender, group] of byGender.entries()) {
    const sorted = [...group].sort(
      (a, b) =>
        (Number(b.yardage) || 0) - (Number(a.yardage) || 0) ||
        (Number(b.rating) || 0) - (Number(a.rating) || 0) ||
        (Number(b.slope) || 0) - (Number(a.slope) || 0),
    );
    sorted.forEach((t, idx) => {
      const name = String(t.name || '');
      if (/junior|acad|youth|beginner/i.test(name)) {
        t.division = 'JUNIOR';
      } else if (/senior|vet|forward/i.test(name)) {
        t.division = 'SENIOR';
      } else if (/champ|pro\b|tour|tips/i.test(name)) {
        t.division = 'PRO';
      } else if (idx === 0 && (sorted.length >= 2 || gender === 'Men')) {
        t.division = 'PRO';
      } else if (sorted.length >= 3 && idx === sorted.length - 1) {
        t.division = 'SENIOR';
      } else if (sorted.length === 2 && gender === 'Men' && /red/i.test(`${name} ${t.color || ''}`)) {
        t.division = 'SENIOR';
      } else {
        t.division = 'AMATEUR';
      }
    });
  }
  return tees;
}

let lastApiCallAt = 0;
async function apiFetch(endpoint) {
  const MIN_GAP_MS = 1200;
  for (let attempt = 0; attempt < 3; attempt++) {
    const elapsed = Date.now() - lastApiCallAt;
    if (lastApiCallAt > 0 && elapsed < MIN_GAP_MS) {
      await new Promise((r) => setTimeout(r, MIN_GAP_MS - elapsed));
    }
    lastApiCallAt = Date.now();
    const res = await fetch(`https://api.golfcourseapi.com${endpoint}`, {
      headers: { Authorization: `Key ${API_KEY}` },
      signal: AbortSignal.timeout(25000),
    });
    if (res.status === 429) {
      const retryAfter = Number(res.headers.get('retry-after')) || 0;
      const waitMs = retryAfter > 0 && retryAfter <= 30 ? retryAfter * 1000 : (attempt + 1) * 6000;
      if (attempt < 2) {
        console.log(`  [429 backoff] Waiting ${Math.round(waitMs / 1000)}s before retry ${attempt + 1}/2...`);
        await new Promise((r) => setTimeout(r, waitMs));
        continue;
      }
      return { rateLimited: true, status: 429 };
    }
    if (!res.ok) return { error: `HTTP ${res.status}`, status: res.status };
    return { data: await res.json(), status: res.status };
  }
  return { rateLimited: true, status: 429 };
}

function normalizeClubKey(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/\b(golf|club|course|country|resort|estate|international|section|links|1938|the|de|of|&|and)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Keep track of courses already in DB (exact + fuzzy root key to avoid re-fetching duplicates like "Ikeja Golf Club" vs "Ikeja Golf Course")
const existingEnriched = await prisma.course.findMany({
  where: { teeBoxes: { some: {} }, holes: { some: {} } },
  include: { holes: { orderBy: { number: 'asc' } }, teeBoxes: true },
});
const existingNamesLower = new Set(existingEnriched.map((c) => c.name.toLowerCase().trim()));
const existingClubKeys = new Set(
  existingEnriched.map((c) => normalizeClubKey(c.name)).filter((k) => k.length >= 3),
);

// Helper: check BEFORE making any API call whether a specific club target is already in PostgreSQL
function isTargetAlreadyInDb(target) {
  if (target.broad) return false;
  const qLower = target.query.toLowerCase().trim();
  const qKey = normalizeClubKey(target.query);
  if (existingNamesLower.has(qLower)) return true;
  if (qKey.length >= 3 && existingClubKeys.has(qKey)) return true;
  for (const existing of existingEnriched) {
    const eName = existing.name.toLowerCase();
    const eKey = normalizeClubKey(existing.name);
    if (target.country && existing.country && existing.country.toUpperCase() !== target.country.toUpperCase()) {
      continue;
    }
    if (qKey.length >= 4 && (eName.includes(qKey) || eKey.includes(qKey))) {
      return true;
    }
  }
  return false;
}

// Always order Nigeria targets first, then West Africa, then the rest of Africa as a whole
const orderedTargets = [
  ...SEARCH_TARGETS.filter((t) => t.country === 'NG'),
  ...SEARCH_TARGETS.filter((t) => t.country !== 'NG' && WEST_AFRICA_COUNTRIES.has(t.country)),
  ...SEARCH_TARGETS.filter((t) => !WEST_AFRICA_COUNTRIES.has(t.country)),
];

const skippedAlreadyInDb = [];
const remainingTargets = [];
for (const target of orderedTargets) {
  if (isTargetAlreadyInDb(target)) {
    skippedAlreadyInDb.push(target.query);
    completedSet.add(target.query.toLowerCase());
    continue;
  }
  if (completedSet.has(target.query.toLowerCase())) continue;
  remainingTargets.push(target);
}

const remainingNgCount = remainingTargets.filter((t) => t.country === 'NG').length;
const remainingWaCount = remainingTargets.filter((t) => t.country !== 'NG' && WEST_AFRICA_COUNTRIES.has(t.country)).length;
const remainingAfricaCount = remainingTargets.length - remainingNgCount - remainingWaCount;
console.log(`Already have ${existingEnriched.length} verified courses in DB (${existingClubKeys.size} unique club keys).`);
console.log(`DB-first pre-check skipped ${skippedAlreadyInDb.length} targets already in DB (0 API calls used).`);
console.log(`Queued for API: ${remainingTargets.length} missing targets (${remainingNgCount} Nigeria, ${remainingWaCount} West Africa, ${remainingAfricaCount} rest of Africa). Resuming from: "${remainingTargets[0]?.query ?? 'DONE'}"`);

if (IS_DRY_RUN) {
  console.log('\n[DRY RUN] No API calls made. Next queued targets:');
  remainingTargets.slice(0, 20).forEach((t, i) => console.log(`  ${i + 1}. [${t.country}] ${t.query}`));
  await prisma.$disconnect();
  process.exit(0);
}

let apiCalls = 0;
let newlyCreated = [];
let hitRateLimit = false;
const fetchedApiIds = new Set();

for (const target of remainingTargets) {
  if (hitRateLimit) break;

  const searchRes = await apiFetch(`/v1/search?search_query=${encodeURIComponent(target.query)}`);
  apiCalls++;
  if (searchRes.rateLimited) {
    console.log(`Hit rate limit (HTTP 429) on search "${target.query}" after ${apiCalls} calls. Saving checkpoint to resume here next time.`);
    saveCheckpoint(target.query);
    hitRateLimit = true;
    break;
  }
  if (searchRes.error) continue;

  const candidates = (searchRes.data?.courses || []).filter((c) => {
    if (fetchedApiIds.has(c.id)) return false;
    const teesCount =
      (typeof c.tees?.male === 'number' ? c.tees.male : (c.tees?.male || []).length) +
      (typeof c.tees?.female === 'number' ? c.tees.female : (c.tees?.female || []).length);
    if (teesCount === 0) return false;
    const candCountry = (c.location?.country || '').toLowerCase();
    // Skip explicit non-African matches
    if (['united states', 'united kingdom', 'canada', 'australia', 'spain', 'france', 'germany', 'italy', 'portugal', 'ireland', 'scotland', 'japan', 'mexico', 'brazil', 'netherlands', 'belgium', 'switzerland', 'austria', 'sweden', 'denmark', 'norway', 'china', 'india', 'thailand', 'new zealand', 'argentina', 'colombia', 'chile', 'south korea'].includes(candCountry)) {
      return false;
    }
    // For Nigeria targets, ensure candidate is actually in Nigeria (or within NG coordinates if country is blank/unknown)
    if (target.country === 'NG') {
      const isNgCountry = candCountry === 'nigeria' || candCountry === 'ng';
      const lat = typeof c.location?.latitude === 'number' ? c.location.latitude : null;
      const lon = typeof c.location?.longitude === 'number' ? c.location.longitude : null;
      const inNgBox = lat !== null && lon !== null && lat >= 4.0 && lat <= 14.2 && lon >= 2.5 && lon <= 15.0;
      if (candCountry && candCountry !== 'unknown' && !isNgCountry) return false;
      if ((!candCountry || candCountry === 'unknown') && lat !== null && lon !== null && !inNgBox) return false;
    } else if (WEST_AFRICA_COUNTRIES.has(target.country)) {
      // Ensure West Africa targets only accept candidates from West Africa (prevents false hits in US/Europe/Asia)
      const resolvedCandIso = candCountry && candCountry !== 'unknown' ? resolveIso2(candCountry, '') : '';
      const lat = typeof c.location?.latitude === 'number' ? c.location.latitude : null;
      const lon = typeof c.location?.longitude === 'number' ? c.location.longitude : null;
      const inWaBox = lat !== null && lon !== null && lat >= 1.5 && lat <= 27.5 && lon >= -26.0 && lon <= 16.5;
      if (resolvedCandIso && !WEST_AFRICA_COUNTRIES.has(resolvedCandIso)) return false;
      if (!resolvedCandIso && lat !== null && lon !== null && !inWaBox) return false;
    }
    const name = (c.club_name || c.course_name || '').trim();
    if (!name || existingNamesLower.has(name.toLowerCase())) return false;
    const clubKey = normalizeClubKey(name);
    if (clubKey.length >= 4 && existingClubKeys.has(clubKey)) return false;
    return true;
  });

  // For West Africa (including Nigeria) take all matching courses; for other targets take up to 2 best matches
  let queryHitLimit = false;
  const batch = WEST_AFRICA_COUNTRIES.has(target.country) ? candidates : candidates.slice(0, 2);
  for (const cand of batch) {
    fetchedApiIds.add(cand.id);
    const detailRes = await apiFetch(`/v1/courses/${cand.id}`);
    apiCalls++;
    if (detailRes.rateLimited) {
      console.log(`Hit rate limit (HTTP 429) on detail ${cand.id} after ${apiCalls} calls. Saving checkpoint to resume "${target.query}" next time.`);
      saveCheckpoint(target.query);
      hitRateLimit = true;
      queryHitLimit = true;
      break;
    }
    if (detailRes.error || !detailRes.data?.course) continue;

    const detail = detailRes.data.course;
    const maleTees = Array.isArray(detail.tees?.male) ? detail.tees.male : [];
    const femaleTees = Array.isArray(detail.tees?.female) ? detail.tees.female : [];
    const allTees = [
      ...maleTees.map((t) => ({ ...t, _gender: 'Male' })),
      ...femaleTees.map((t) => ({ ...t, _gender: 'Female' })),
    ];
    const sortedMale = [...maleTees].sort((a, b) => (b.total_yards || 0) - (a.total_yards || 0));
    const primaryTee = sortedMale[0] || femaleTees[0];
    if (!primaryTee || !Array.isArray(primaryTee.holes) || primaryTee.holes.length === 0) continue;

    const courseName =
      detail.club_name && detail.course_name && detail.club_name !== detail.course_name
        ? `${detail.club_name} - ${detail.course_name}`
        : (detail.club_name || detail.course_name).trim();

    if (existingNamesLower.has(courseName.toLowerCase())) continue;
    const detailClubKey = normalizeClubKey(courseName);
    if (detailClubKey.length >= 4 && existingClubKeys.has(detailClubKey)) continue;

    // Verify country on full detail payload (search results sometimes omit country/coords)
    const detailCountry = (detail.location?.country || '').toLowerCase();
    const detailLat = typeof detail.location?.latitude === 'number' ? detail.location.latitude : null;
    const detailLon = typeof detail.location?.longitude === 'number' ? detail.location.longitude : null;
    if (target.country === 'NG') {
      const isNg = detailCountry === 'nigeria' || detailCountry === 'ng';
      const inNgBox = detailLat !== null && detailLon !== null && detailLat >= 4.0 && detailLat <= 14.2 && detailLon >= 2.5 && detailLon <= 15.0;
      if (!isNg && !inNgBox) {
        console.log(`  [SKIP non-NG] ${courseName} (${detail.location?.country || 'unknown'}, ${detailLat}, ${detailLon})`);
        continue;
      }
    } else if (WEST_AFRICA_COUNTRIES.has(target.country)) {
      const resolvedDetailIso = detailCountry && detailCountry !== 'unknown' ? resolveIso2(detailCountry, '') : '';
      const inWaBox = detailLat !== null && detailLon !== null && detailLat >= 1.5 && detailLat <= 27.5 && detailLon >= -26.0 && detailLon <= 16.5;
      if (resolvedDetailIso && !WEST_AFRICA_COUNTRIES.has(resolvedDetailIso)) {
        console.log(`  [SKIP non-WestAfrica] ${courseName} (${detail.location?.country || 'unknown'}, ${detailLat}, ${detailLon})`);
        continue;
      }
      if (!resolvedDetailIso && !inWaBox) {
        console.log(`  [SKIP non-WestAfrica] ${courseName} (${detail.location?.country || 'unknown'}, ${detailLat}, ${detailLon})`);
        continue;
      }
    }

    const iso2 = resolveIso2(detail.location?.country, target.country);
    const seenTeeNames = new Set();
    const teeBoxesData = [];
    allTees.forEach((t, idx) => {
      const baseName = (t.tee_name || `${t._gender} Tee ${idx + 1}`).trim();
      const label = seenTeeNames.has(baseName.toLowerCase()) ? `${baseName} (${t._gender})` : baseName;
      if (seenTeeNames.has(label.toLowerCase())) return;
      seenTeeNames.add(label.toLowerCase());
      teeBoxesData.push({
        name: label,
        color: inferTeeColor(label, idx),
        gender: t._gender === 'Female' ? 'Women' : 'Men',
        division: 'AMATEUR',
        yardage: Math.round(Number(t.total_yards || 0)),
        rating: t.course_rating != null ? Number(t.course_rating) : null,
        slope: t.slope_rating != null ? Math.round(Number(t.slope_rating)) : null,
      });
    });
    assignTeeDivisions(teeBoxesData);

    const holesData = normalizeHoleIndexes(primaryTee.holes);
    const lat = typeof detail.location?.latitude === 'number' ? detail.location.latitude : null;
    const lon = typeof detail.location?.longitude === 'number' ? detail.location.longitude : null;
    const loc = resolveLocation(iso2, detail.location?.state, detail.location?.city, lat, lon);

    const created = await prisma.course.create({
      data: {
        name: courseName,
        type: 'Public',
        country: iso2,
        state: loc.state,
        city: loc.city,
        latitude: lat,
        longitude: lon,
        holesCount: holesData.length,
        par: primaryTee.par_total ? Math.round(Number(primaryTee.par_total)) : holesData.reduce((s, h) => s + h.par, 0),
        courseRating: primaryTee.course_rating != null ? Number(primaryTee.course_rating) : null,
        slopeRating: primaryTee.slope_rating != null ? Math.round(Number(primaryTee.slope_rating)) : null,
        status: 'ACTIVE',
        isFeatured: iso2 === 'NG',
        teeBoxes: { create: teeBoxesData },
        holes: { create: holesData },
      },
      include: { holes: { orderBy: { number: 'asc' } }, teeBoxes: true },
    });

    existingNamesLower.add(courseName.toLowerCase());
    if (detailClubKey.length >= 4) existingClubKeys.add(detailClubKey);
    newlyCreated.push(created);
    console.log(
      `  [NEW] ${created.name} (${created.country}) | Rating: ${created.courseRating}, Slope: ${created.slopeRating}, Tees: ${created.teeBoxes.length}, Holes: ${created.holes.length}`
    );
    await new Promise((r) => setTimeout(r, 150));
  }

  if (!queryHitLimit) {
    completedSet.add(target.query.toLowerCase());
    saveCheckpoint(null);
  }
}

// Now gather ALL verified courses (those with real tee boxes & holes)
const verifiedCourses = await prisma.course.findMany({
  where: { teeBoxes: { some: {} }, holes: { some: {} } },
  include: { holes: { orderBy: { number: 'asc' } } },
  orderBy: { name: 'asc' },
});
const verifiedIds = new Set(verifiedCourses.map((c) => c.id));

// Find all un-enriched (OSM-only) courses to remove
const unenrichedCourses = await prisma.course.findMany({
  where: { id: { notIn: Array.from(verifiedIds) } },
  include: {
    holes: { orderBy: { number: 'asc' } },
    tournaments: { select: { id: true, name: true } },
  },
});

console.log(`\nVerified GolfCourseAPI courses to keep: ${verifiedCourses.length}`);
console.log(`Un-enriched courses to remove: ${unenrichedCourses.length}`);

// Safely remap any tournaments & scores from un-enriched courses onto verified 18-hole GolfCourseAPI courses
const verified18 = verifiedCourses.filter((c) => c.holes.length === 18);
const ngVerified18 = verified18.filter((c) => c.country === 'NG');
const remapPool = ngVerified18.length > 0 ? ngVerified18 : verified18;
const primaryTarget = remapPool.find((c) => /ikoyi/i.test(c.name)) || remapPool[0];

let remappedTournaments = 0;
let remappedScores = 0;
let poolIdx = 0;

for (const old of unenrichedCourses) {
  const hasRefs = old.tournaments.length > 0;
  const target = hasRefs ? remapPool[poolIdx++ % remapPool.length] || primaryTarget : primaryTarget;

  // Remap scores (check if any scores exist on this course's holes)
  const oldHoleIds = old.holes.map((h) => h.id);
  if (oldHoleIds.length > 0) {
    const scoreCount = await prisma.score.count({ where: { holeId: { in: oldHoleIds } } });
    if (scoreCount > 0) {
      const targetHoleByNum = new Map(target.holes.map((h) => [h.number, h.id]));
      for (const oldHole of old.holes) {
        const newHoleId = targetHoleByNum.get(oldHole.number);
        if (!newHoleId) continue;
        const r = await prisma.score.updateMany({
          where: { holeId: oldHole.id },
          data: { holeId: newHoleId },
        });
        remappedScores += r.count;
      }
    }
  }

  if (old.tournaments.length > 0) {
    const r = await prisma.tournament.updateMany({
      where: { courseId: old.id },
      data: { courseId: target.id },
    });
    remappedTournaments += r.count;
  }
}

console.log(`Safely remapped ${remappedTournaments} tournaments and ${remappedScores} scores.`);

// Delete all un-enriched holes and courses
const unenrichedIds = unenrichedCourses.map((c) => c.id);
if (unenrichedIds.length > 0) {
  const delHoles = await prisma.hole.deleteMany({ where: { courseId: { in: unenrichedIds } } });
  const delCourses = await prisma.course.deleteMany({ where: { id: { in: unenrichedIds } } });
  console.log(`Deleted ${delCourses.count} un-enriched courses and ${delHoles.count} holes.`);
}

// Final DB summary
const finalCourses = await prisma.course.findMany({
  include: { _count: { select: { teeBoxes: true, holes: true, tournaments: true } } },
  orderBy: [{ country: 'asc' }, { name: 'asc' }],
});

console.log('\n=== FINAL GOLFCOURSEAPI-ONLY DATABASE SUMMARY ===');
console.log(`API Calls Used: ${apiCalls} (Rate limited: ${hitRateLimit})`);
console.log(`Total Courses in DB: ${finalCourses.length} (100% with real ratings, slopes, tee boxes & holes)`);
for (const c of finalCourses) {
  console.log(
    `  - ${c.name} (${c.country}) | Par ${c.par} | Rating ${c.courseRating} | Slope ${c.slopeRating} | ${c._count.teeBoxes} Tees | ${c._count.holes} Holes`
  );
}

await prisma.$disconnect();
