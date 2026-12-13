import path from 'path';
import { createRequire } from 'module';

const requireBackend = createRequire(path.resolve(process.cwd(), 'apps/backend/package.json'));
requireBackend('dotenv').config({ path: ['.env', 'database/.env', 'apps/backend/.env'] });

const { PrismaClient } = requireBackend('@prisma/client');
const { PrismaPg } = requireBackend('@prisma/adapter-pg');
const sharp = createRequire(path.resolve(process.cwd(), 'package.json'))('sharp');

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

// Official domains for each unique club currently missing a coverImage/logo
const CLUB_DOMAINS = [
  { match: /lakowe lakes/i, domains: ['lakowelakes.com', 'www.lakowelakes.com'], fallbackPages: ['https://www.top100golfcourses.com/golf-course/lakowe-lakes'] },
  { match: /ibb international golf/i, domains: ['theibbgolfclub.com', 'www.theibbgolfclub.com', 'ibbgolfclub.org', 'www.ibbgolfclub.org'], fallbackPages: ['https://www.top100golfcourses.com/golf-course/ibb-international'] },
  { match: /ibadan golf club/i, domains: ['ibadangolfclub.org', 'www.ibadangolfclub.org', 'ibadangolfclub.com', 'www.ibadangolfclub.com'], fallbackPages: ['https://www.golfpass.com/travel-advisor/courses/25614-ibadan-golf-club'] },
  { match: /ibom golf club/i, domains: ['ibomgolfclub.com', 'www.ibomgolfclub.com', 'ibomhotelandgolfresort.com', 'www.ibomhotelandgolfresort.com'], fallbackPages: ['https://www.top100golfcourses.com/golf-course/ibom'] },
  { match: /abeokuta golf club/i, domains: ['abeokutagolfclub.com', 'www.abeokutagolfclub.com'], fallbackPages: ['https://www.hole19golf.com/courses/abeokuta-golf-club'] },
  { match: /limuru country club/i, domains: ['limurucountryclub.co.ke', 'www.limurucountryclub.co.ke'] },
  { match: /sigona golf club/i, domains: ['sigonagolfclub.com', 'www.sigonagolfclub.com'] },
  { match: /windhoek golf/i, domains: ['windhoekcountryclubresort.com', 'www.windhoekcountryclubresort.com', 'wgcc.com.na', 'legacyhotels.co.za'] },
  { match: /lusaka golf club/i, domains: ['lusakagolfclub.com', 'www.lusakagolfclub.com'], fallbackPages: ['https://www.top100golfcourses.com/golf-course/lusaka', 'https://www.hole19golf.com/courses/lusaka-golf-club'] },
  { match: /arabella country estate/i, domains: ['arabellacountryestate.co.za', 'www.arabellacountryestate.co.za'] },
  { match: /atlantic beach links/i, domains: ['atlanticbeachlinks.com', 'www.atlanticbeachlinks.com'] },
  { match: /blair atholl/i, domains: ['blairatholl.co.za', 'www.blairatholl.co.za'] },
  { match: /champagne sports resort/i, domains: ['www.champagnesportsresort.com', 'champagnesportsresort.com'], fallbackPages: ['https://www.top100golfcourses.com/golf-course/champagne-sports', 'https://www.champagnesportsresort.com'] },
  { match: /clovelly country club/i, domains: ['clovelly.co.za', 'www.clovelly.co.za'] },
  { match: /country club johannesburg/i, domains: ['thecountryclub.co.za', 'www.thecountryclub.co.za'] },
  { match: /de zalze golf club/i, domains: ['dezalzegolf.com', 'www.dezalzegolf.com'] },
  { match: /devonvale golf estate/i, domains: ['devonvale.co.za', 'www.devonvale.co.za'] },
  { match: /durban country club/i, domains: ['durbancountryclub.co.za', 'www.durbancountryclub.co.za'] },
  { match: /erinvale golf club/i, domains: ['erinvalegolfclub.com', 'www.erinvalegolfclub.com'] },
  { match: /glendower golf club/i, domains: ['glendower.co.za', 'www.glendower.co.za'] },
  { match: /hermanus golf club/i, domains: ['hgc.co.za', 'www.hgc.co.za'] },
  { match: /houghton golf club/i, domains: ['houghton.co.za', 'www.houghton.co.za', 'www.houghtongolfclub.co.za'] },
  { match: /humewood golf club/i, domains: ['humewoodgolf.co.za', 'www.humewoodgolf.co.za'] },
  { match: /king david mowbray/i, domains: ['playkdm.co.za', 'www.playkdm.co.za'] },
  { match: /leopard creek/i, domains: ['leopardcreek.co.za', 'www.leopardcreek.co.za'] },
  { match: /milnerton golf club/i, domains: ['milnertongolf.co.za', 'www.milnertongolf.co.za'] },
  { match: /mount edgecombe country club/i, domains: ['mountedgecombe.com', 'www.mountedgecombe.com'] },
  { match: /pearl valley/i, domains: ['pearlvalley.co.za', 'www.pearlvalley.co.za'] },
  { match: /pezula championship/i, domains: ['pezulagolf.com', 'www.pezulagolf.com'] },
  { match: /pinnacle point/i, domains: ['pinnaclepointestate.co.za', 'www.pinnaclepointestate.co.za'] },
  { match: /pretoria country club/i, domains: ['ptacc.co.za', 'www.ptacc.co.za'] },
  { match: /royal cape golf club/i, domains: ['royalcapegolf.co.za', 'www.royalcapegolf.co.za'] },
  { match: /royal johannesburg/i, domains: ['royaljhb.com', 'www.royaljhb.com', 'royaljhb.co.za'] },
  { match: /san lameer/i, domains: ['sanlameer.co.za', 'www.sanlameer.co.za'] },
  { match: /silver lakes/i, domains: ['silverlakes.co.za', 'www.silverlakes.co.za'] },
  { match: /simola golf/i, domains: ['simola.co.za', 'www.simola.co.za', 'simolagolf.co.za'] },
  { match: /st francis links/i, domains: ['stfrancislinks.com', 'www.stfrancislinks.com'] },
  { match: /steenberg golf club/i, domains: ['steenberggolfclub.co.za', 'www.steenberggolfclub.co.za'] },
  { match: /wild coast sun/i, domains: ['suninternational.com', 'www.suninternational.com'] },
  { match: /woodhill country club/i, domains: ['woodhillgolfestate.co.za', 'www.woodhillgolfestate.co.za', 'woodhill.co.za'] },
  { match: /zimbali country club/i, domains: ['zimbalicountryclub.co.za', 'www.zimbalicountryclub.co.za', 'zimbali.co.za'] },
  { match: /somabay golf/i, domains: ['somabaygolf.com', 'www.somabaygolf.com', 'somabay.com'], fallbackPages: ['https://www.top100golfcourses.com/golf-course/cascades-at-soma-bay'] },
  { match: /ile aux cerfs/i, domains: ['ileauxcerfsgolfclub.com', 'www.ileauxcerfsgolfclub.com', 'ileauxcerfsleisureisland.com', 'www.ileauxcerfsleisureisland.com'], fallbackPages: ['https://www.top100golfcourses.com/golf-course/ile-aux-cerfs'] },
  { match: /kigali golf/i, domains: ['kigaligolf.rw', 'www.kigaligolf.rw', 'kigaligolfresort.com', 'www.kigaligolfresort.com'], fallbackPages: ['https://www.allsquaregolf.com/golf-courses/rwanda/kigali-golf-club', 'https://www.top100golfcourses.com/golf-course/kigali', 'https://www.hole19golf.com/courses/kigali-golf-club'] },
  { match: /bonny island golf/i, domains: ['nigerialng.com', 'www.nigerialng.com'], fallbackPages: ['https://www.golfpass.com/travel-advisor/courses/25610-bonny-island-golf-club', 'https://www.allsquaregolf.com/golf-courses/nigeria/bonny-island-golf-club'] },
  { match: /phakalane/i, domains: ['phakalanehotel.com', 'www.phakalanehotel.com', 'phakalane.com', 'www.phakalane.com'], fallbackPages: ['https://www.top100golfcourses.com/golf-course/phakalane'] },
  { match: /polana golf/i, domains: ['fmg.org.mz', 'www.fmg.org.mz'], fallbackPages: ['https://www.top100golfcourses.com/golf-course/polana', 'https://www.allsquaregolf.com/golf-courses/mozambique/polana-golf-club', 'https://www.golfpass.com/travel-advisor/courses/25563-polana-golf-club'] },
  // West Africa additions
  { match: /royal golf club kumasi|kumasi/i, domains: ['royalgolfclubkumasi.com', 'www.royalgolfclubkumasi.com', 'royalgolfkumasi.com'], fallbackPages: ['https://www.top100golfcourses.com/golf-course/royal-golf-club-kumasi', 'https://www.allsquaregolf.com/golf-courses/ghana/royal-golf-club-kumasi', 'https://www.hole19golf.com/courses/royal-golf-club-kumasi'] },
  { match: /nsuta golf/i, domains: ['nsutagolfclub.com', 'www.nsutagolfclub.com'], fallbackPages: ['https://www.hole19golf.com/courses/nsuta-golf-club', 'https://www.allsquaregolf.com/golf-courses/ghana/nsuta-golf-club', 'https://www.golfpass.com/travel-advisor/courses/25517-nsuta-golf-club'] },
  { match: /celebrity golf/i, domains: ['celebritygolfclub.com', 'www.celebritygolfclub.com', 'celebritygolfclubgh.com'], fallbackPages: ['https://www.top100golfcourses.com/golf-course/celebrity', 'https://www.hole19golf.com/courses/celebrity-golf-club'] },
  { match: /tema country/i, domains: ['temacountrygolfclub.com', 'www.temacountrygolfclub.com'], fallbackPages: ['https://www.top100golfcourses.com/golf-course/tema-country', 'https://www.hole19golf.com/courses/tema-country-golf-club'] },
  { match: /bok nam kim/i, domains: ['boknamkimgolfclub.com', 'www.boknamkimgolfclub.com'], fallbackPages: ['https://www.hole19golf.com/courses/bok-nam-kim-golf-club'] },
  { match: /saly/i, domains: ['golfdesaly.com', 'www.golfdesaly.com'], fallbackPages: ['https://www.top100golfcourses.com/golf-course/saly', 'https://www.allsquaregolf.com/golf-courses/senegal/golf-de-saly'] },
  { match: /almadies|king fahd|dakar technopole/i, domains: ['kingfahdpalacehotels.com', 'www.kingfahdpalacehotels.com', 'golfdesalmadies.com'], fallbackPages: ['https://www.top100golfcourses.com/golf-course/les-almadies'] },
  { match: /ivoire golf/i, domains: ['ivoiregolfclub.ci', 'www.ivoiregolfclub.ci', 'ivoiregolfclub.com'], fallbackPages: ['https://www.top100golfcourses.com/golf-course/ivoire', 'https://www.allsquaregolf.com/golf-courses/ivory-coast/ivoire-golf-club'] },
  { match: /president golf|yamoussoukro/i, domains: ['presidentgolfclub.ci', 'www.presidentgolfclub.ci'], fallbackPages: ['https://www.top100golfcourses.com/golf-course/president'] },
  { match: /fajara/i, domains: ['fajaraclub.gm', 'www.fajaraclub.gm', 'fajaraclub.com'], fallbackPages: ['https://www.top100golfcourses.com/golf-course/fajara'] },
  { match: /lome/i, domains: ['golfclubdelome.tg', 'www.golfclubdelome.tg'], fallbackPages: ['https://www.allsquaregolf.com/golf-courses/togo/golf-club-de-lome'] },
  { match: /yaound[eé]/i, domains: ['yaoundegolfclub.cm', 'www.yaoundegolfclub.cm'], fallbackPages: ['https://www.top100golfcourses.com/golf-course/yaounde', 'https://www.hole19golf.com/courses/golf-club-de-yaounde'] },
  { match: /pr[eé]sident golf|yamoussoukro/i, domains: ['presidentgolfclub.ci', 'www.presidentgolfclub.ci'], fallbackPages: ['https://www.top100golfcourses.com/golf-course/president', 'https://www.hole19golf.com/courses/president-golf-club'] },
  { match: /dolphin golf/i, domains: ['dolphingolfclub.org', 'www.dolphingolfclub.org'], fallbackPages: ['https://www.hole19golf.com/courses/dolphin-golf-club', 'https://www.golfcore.org/courses/dolphin-golf-club/'] },
  { match: /tyb golf/i, domains: ['tybgolfclub.com', 'www.tybgolfclub.com'], fallbackPages: ['https://www.hole19golf.com/courses/tyb-golf-club', 'https://www.golfcore.org/courses/tyb-golf-club/'] },
  { match: /benin club/i, domains: ['beninclub1931.com', 'www.beninclub1931.com'], fallbackPages: ['https://www.hole19golf.com/courses/benin-club-golf-course', 'https://www.golfcore.org/courses/benin-club-golf-course/'] },
  { match: /port harcourt golf/i, domains: ['phclub1928.com', 'www.phclub1928.com'], fallbackPages: ['https://www.hole19golf.com/courses/port-harcourt-golf-club', 'https://www.golfcore.org/courses/port-harcourt-golf-club/'] },
  { match: /ibori golf/i, domains: ['iborigolfclub.com', 'www.iborigolfclub.com'], fallbackPages: ['https://www.hole19golf.com/courses/ibori-golf-and-country-club', 'https://www.golfcore.org/courses/ibori-golf-and-country-club/'] },
  { match: /lamingo golf/i, domains: ['lamingogolfclub.com', 'www.lamingogolfclub.com'], fallbackPages: ['https://www.hole19golf.com/courses/lamingo-golf-club', 'https://www.golfcore.org/courses/lamingo-golf-club/'] },
  { match: /iita golf/i, domains: ['iita.org', 'www.iita.org'], fallbackPages: ['https://www.golfcore.org/courses/iita-golf-course/'] },
];

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

async function fetchWithTimeout(url, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': UA,
        Accept: 'text/html,application/xhtml+xml,image/avif,image/webp,image/png,image/jpeg,image/svg+xml,*/*;q=0.8',
      },
    });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

function resolveUrl(raw, baseUrl) {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/^['"]|['"]$/g, '');
  if (!cleaned || cleaned.startsWith('data:')) return null;
  try {
    return new URL(cleaned, baseUrl).href;
  } catch {
    return null;
  }
}

function extractCandidatesFromHtml(html, baseUrl) {
  const candidates = [];
  const push = (url, priority, kind) => {
    const resolved = resolveUrl(url, baseUrl);
    if (!resolved) return;
    if (/gravatar|facebook\.com|instagram\.com|twitter\.com|youtube\.com|doubleclick|pixel|tracking|spinner|loader/i.test(resolved)) {
      return;
    }
    candidates.push({ url: resolved, priority, kind });
  };

  // 1. Explicit logo <img> tags (src or data-src containing logo/crest, or class/alt/id containing logo)
  const imgRegex = /<img\b[^>]*>/gi;
  let m;
  while ((m = imgRegex.exec(html)) !== null) {
    const tag = m[0];
    const src =
      tag.match(/\b(?:src|data-src|data-lazy-src)\s*=\s*["']([^"']+)["']/i)?.[1] || '';
    const alt = tag.match(/\balt\s*=\s*["']([^"']*)["']/i)?.[1] || '';
    const cls = tag.match(/\bclass\s*=\s*["']([^"']*)["']/i)?.[1] || '';
    const id = tag.match(/\bid\s*=\s*["']([^"']*)["']/i)?.[1] || '';
    const combined = `${src} ${alt} ${cls} ${id}`;
    if (/(?:^|[^a-z])(logo|crest|emblem|brand|site-logo|custom-logo)(?:[^a-z]|$)/i.test(combined)) {
      const isSvgOrPng = /\.(png|svg|webp)(\?|$)/i.test(src);
      push(src, isSvgOrPng ? 1 : 2, 'img-logo');
    }
  }

  // 2. apple-touch-icon (clean square club crest)
  const linkRegex = /<link\b[^>]*>/gi;
  while ((m = linkRegex.exec(html)) !== null) {
    const tag = m[0];
    const rel = tag.match(/\brel\s*=\s*["']([^"']+)["']/i)?.[1] || '';
    const href = tag.match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1] || '';
    if (/apple-touch-icon/i.test(rel)) {
      push(href, 3, 'apple-touch-icon');
    } else if (/\bicon\b/i.test(rel) && /\.(png|svg|webp|jpg|jpeg)(\?|$)/i.test(href)) {
      push(href, 5, 'link-icon');
    }
  }

  // 3. og:image / twitter:image (fallback if no explicit logo)
  const metaRegex = /<meta\b[^>]*>/gi;
  while ((m = metaRegex.exec(html)) !== null) {
    const tag = m[0];
    const prop = tag.match(/\b(?:property|name)\s*=\s*["']([^"']+)["']/i)?.[1] || '';
    const content = tag.match(/\bcontent\s*=\s*["']([^"']+)["']/i)?.[1] || '';
    if (/^(og:image|twitter:image)$/i.test(prop)) {
      push(content, 4, 'og-image');
    }
  }

  // Deduplicate keeping best priority
  const byUrl = new Map();
  for (const c of candidates) {
    const prev = byUrl.get(c.url);
    if (!prev || c.priority < prev.priority) byUrl.set(c.url, c);
  }
  return Array.from(byUrl.values()).sort((a, b) => a.priority - b.priority);
}

function detectMime(contentType, buf, url) {
  const ct = (contentType || '').split(';')[0].trim().toLowerCase();
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return 'image/png';
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    buf.length >= 12 &&
    buf.slice(0, 4).toString('ascii') === 'RIFF' &&
    buf.slice(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  const headText = buf.slice(0, 256).toString('utf8').trim();
  if (headText.startsWith('<svg') || (headText.startsWith('<?xml') && headText.includes('<svg'))) {
    return 'image/svg+xml';
  }
  if (ct.startsWith('image/') && !ct.includes('html')) {
    return ct;
  }
  if (/\.svg(\?|$)/i.test(url) && headText.includes('<svg')) return 'image/svg+xml';
  return null;
}

async function downloadImageAsDataUri(url, minBytes = 600, maxBytes = 480_000) {
  try {
    const res = await fetchWithTimeout(url, 10000);
    if (!res.ok) return null;
    const arrayBuf = await res.arrayBuffer();
    const buf = Buffer.from(arrayBuf);
    if (buf.length < minBytes || buf.length > maxBytes) return null;
    const mime = detectMime(res.headers.get('content-type'), buf, url);
    if (!mime) return null;
    return {
      dataUri: `data:${mime};base64,${buf.toString('base64')}`,
      mime,
      bytes: buf.length,
      sourceUrl: url,
    };
  } catch {
    return null;
  }
}

async function fetchClubLogo(domains, fallbackPages = []) {
  // Phase 1: Scrape official website HTML for real logo / apple-touch-icon / og:image
  for (const domain of domains) {
    for (const proto of ['https', 'http']) {
      const siteUrl = `${proto}://${domain}`;
      try {
        const res = await fetchWithTimeout(siteUrl, 12000);
        if (!res.ok) continue;
        const html = await res.text();
        if (!html || html.length < 200) continue;
        const candidates = extractCandidatesFromHtml(html, res.url || siteUrl);
        for (const cand of candidates.slice(0, 12)) {
          const img = await downloadImageAsDataUri(cand.url, 300, 1_500_000);
          if (img) return { ...img, kind: cand.kind };
        }
        break; // got HTML from https, don't retry http for same domain
      } catch {
        // try next proto/domain
      }
    }
  }

  // Phase 2: Fallback to Google S2 high-res (256px) site icon for each club domain
  for (const domain of domains) {
    const cleanDomain = domain.replace(/^www\./, '');
    const s2Url = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(cleanDomain)}&sz=256`;
    const s2Img = await downloadImageAsDataUri(s2Url, 300, 250_000);
    if (s2Img) return { ...s2Img, kind: 'google-s2-256' };
  }

  // Phase 3: Fallback course directory pages (og:image) if club site is offline or blocks bots
  for (const pageUrl of fallbackPages) {
    try {
      const res = await fetchWithTimeout(pageUrl, 12000);
      if (!res.ok) continue;
      const html = await res.text();
      if (!html || html.length < 200) continue;
      const metaTags = html.match(/<meta\b[^>]*>/gi) || [];
      for (const tag of metaTags) {
        const prop = tag.match(/\b(?:property|name)\s*=\s*["']([^"']+)["']/i)?.[1] || '';
        const content = tag.match(/\bcontent\s*=\s*["']([^"']+)["']/i)?.[1] || '';
        if (!/^(og:image|twitter:image)$/i.test(prop) || !content) continue;
        const resolved = resolveUrl(content, res.url || pageUrl);
        if (!resolved) continue;
        const img = await downloadImageAsDataUri(resolved, 1000, 1_500_000);
        if (img) return { ...img, kind: 'directory-og-image' };
      }
    } catch {
      // ignore
    }
  }

  return null;
}

async function main() {
  const missingCourses = await prisma.course.findMany({
    where: {
      OR: [{ coverImage: null }, { coverImage: '' }],
    },
    orderBy: [{ country: 'asc' }, { name: 'asc' }],
  });

  console.log(`Found ${missingCourses.length} courses without a logo/coverImage.`);
  if (missingCourses.length === 0) {
    await prisma.$disconnect();
    return;
  }

  // Cache fetched logo per domain group so sister courses share 1 fetch
  const domainCache = new Map();
  let updatedCount = 0;
  const failed = [];

  const ISO_COUNTRY_SLUG = {
    NG: 'nigeria', GH: 'ghana', SN: 'senegal', CI: 'ivory-coast', GM: 'gambia',
    TG: 'togo', BJ: 'benin', SL: 'sierra-leone', LR: 'liberia', CM: 'cameroon',
    CV: 'cape-verde', KE: 'kenya', ZA: 'south-africa', MA: 'morocco', EG: 'egypt',
  };
  const slugifyCourse = (name) =>
    String(name || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

  for (const course of missingCourses) {
    const entry = CLUB_DOMAINS.find((d) => d.match.test(course.name));
    const domains = [...(entry?.domains || [])];
    if (course.website) {
      try {
        const u = new URL(course.website.startsWith('http') ? course.website : `https://${course.website}`);
        const host = u.hostname.toLowerCase();
        if (host && !/facebook\.com|instagram\.com|twitter\.com|x\.com|linkedin\.com|youtube\.com/i.test(host)) {
          if (!domains.includes(host)) domains.unshift(host);
        }
      } catch {
        // ignore invalid website URL
      }
    }

    const slug = slugifyCourse(course.name);
    const countrySlug = ISO_COUNTRY_SLUG[(course.country || '').toUpperCase()];
    const fallbackPages = [
      ...(entry?.fallbackPages || []),
      `https://www.hole19golf.com/courses/${slug}`,
      ...(countrySlug ? [`https://www.allsquaregolf.com/golf-courses/${countrySlug}/${slug}`] : []),
      `https://www.golfcore.org/courses/${slug}/`,
    ];

    const cacheKey = domains[0] || `slug:${slug}`;
    let logoResult;
    if (domainCache.has(cacheKey)) {
      logoResult = domainCache.get(cacheKey);
    } else {
      logoResult = await fetchClubLogo(domains, Array.from(new Set(fallbackPages)));
      domainCache.set(cacheKey, logoResult);
    }

    if (!logoResult) {
      console.log(`  [FAIL] ${course.name} (${course.country}) — could not fetch logo`);
      failed.push({ name: course.name, reason: `fetch failed (${domains[0] || slug})` });
      continue;
    }

    let finalDataUri = logoResult.dataUri;
    let finalBytes = logoResult.bytes;
    let finalMime = logoResult.mime;
    if (finalDataUri && !/^data:image\/svg\+xml/i.test(finalDataUri)) {
      const b64Match = finalDataUri.match(/^data:image\/[a-z0-9.+-]+;base64,(.+)$/i);
      if (b64Match) {
        try {
          const inBuf = Buffer.from(b64Match[1], 'base64');
          let outBuf = await sharp(inBuf)
            .rotate()
            .resize(128, 128, { fit: 'inside', withoutEnlargement: true })
            .webp({ quality: 68, effort: 6 })
            .toBuffer();
          if (outBuf.length > 6 * 1024) {
            outBuf = await sharp(inBuf)
              .rotate()
              .resize(104, 104, { fit: 'inside', withoutEnlargement: true })
              .webp({ quality: 48, effort: 6 })
              .toBuffer();
          }
          const webpUri = `data:image/webp;base64,${outBuf.toString('base64')}`;
          if (webpUri.length < finalDataUri.length) {
            finalDataUri = webpUri;
            finalBytes = outBuf.length;
            finalMime = 'image/webp';
          }
        } catch {
          // keep original if sharp cannot decode
        }
      }
    }

    await prisma.course.update({
      where: { id: course.id },
      data: { coverImage: finalDataUri },
    });
    updatedCount++;
    console.log(
      `  [OK] ${course.name} (${course.country}) | ${logoResult.kind} | ${finalMime} | ${(finalBytes / 1024).toFixed(1)} KB`
    );
  }

  console.log(`\nUpdated ${updatedCount}/${missingCourses.length} courses with real logos.`);
  if (failed.length > 0) {
    console.log('Failed courses:');
    for (const f of failed) {
      console.log(`  - ${f.name}: ${f.reason}`);
    }
  }

  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await prisma.$disconnect();
  process.exit(1);
});
