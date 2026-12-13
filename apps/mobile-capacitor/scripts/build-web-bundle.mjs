#!/usr/bin/env node
/**
 * Builds the single-source `apps/web-admin/app/mobile-preview` React app as a
 * self-contained offline static bundle (`apps/mobile-capacitor/www`) for
 * Capacitor Android & iOS binaries.
 *
 * Non-mobile admin/SSR routes in `apps/web-admin/app` are temporarily moved
 * aside during export and ALWAYS restored in `finally`, leaving `web-admin`
 * 100% untouched.
 */
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../../..');
const webAdminDir = path.join(repoRoot, 'apps/web-admin');
const appDir = path.join(webAdminDir, 'app');
const capDir = path.join(repoRoot, 'apps/mobile-capacitor');
const wwwDir = path.join(capDir, 'www');
const outDir = path.join(webAdminDir, 'out');
const stashDir = path.join(repoRoot, '.capacitor-route-stash');

function normalizeApiUrl(raw) {
  const trimmed = (raw || '').trim().replace(/\/+$/, '');
  if (!trimmed) return 'http://10.0.2.2:3001/api';
  return trimmed.endsWith('/api') ? trimmed : `${trimmed}/api`;
}

const KEEP_IN_APP = new Set([
  'layout.tsx',
  'globals.css',
  'providers.tsx',
  'mobile-preview',
  'favicon.ico',
  'icon.svg',
  'icon.png',
]);

const apiUrl = normalizeApiUrl(process.env.NEXT_PUBLIC_API_URL || process.env.API_URL);
console.log(`[capacitor-build] Exporting mobile-preview with NEXT_PUBLIC_API_URL=${apiUrl}`);

if (fs.existsSync(stashDir)) {
  fs.rmSync(stashDir, { recursive: true, force: true });
}
fs.mkdirSync(stashDir, { recursive: true });

const movedEntries = [];
const rootPagePath = path.join(appDir, 'page.tsx');

try {
  // 1. Temporarily stash non-mobile routes so Next.js static export only compiles mobile-preview
  for (const entry of fs.readdirSync(appDir)) {
    if (KEEP_IN_APP.has(entry)) continue;
    const src = path.join(appDir, entry);
    const dst = path.join(stashDir, entry);
    fs.renameSync(src, dst);
    movedEntries.push({ src, dst });
  }

  // 2. Mount mobile-preview directly at `/` (index.html) with Editorial layout wrapper
  fs.writeFileSync(
    rootPagePath,
    `import MobilePreviewLayout from "./mobile-preview/layout";\n` +
      `import MobilePreviewPage from "./mobile-preview/page";\n\n` +
      `export default function CapacitorEntryPage() {\n` +
      `  return (\n` +
      `    <MobilePreviewLayout>\n` +
      `      <MobilePreviewPage />\n` +
      `    </MobilePreviewLayout>\n` +
      `  );\n` +
      `}\n`,
    'utf8',
  );

  // 3. Clean previous Next.js build cache & export static bundle
  if (fs.existsSync(outDir)) fs.rmSync(outDir, { recursive: true, force: true });
  const nextCache = path.join(webAdminDir, '.next');
  if (fs.existsSync(nextCache)) fs.rmSync(nextCache, { recursive: true, force: true });

  execSync('pnpm --filter web-admin build', {
    cwd: repoRoot,
    stdio: 'inherit',
    env: {
      ...process.env,
      CAPACITOR_EXPORT: 'true',
      NEXT_PUBLIC_CAPACITOR_APP: 'true',
      NEXT_PUBLIC_API_URL: apiUrl,
    },
  });

  if (!fs.existsSync(outDir)) {
    throw new Error(`Expected Next.js static export at ${outDir}`);
  }

  // 4. Copy static bundle into apps/mobile-capacitor/www
  if (fs.existsSync(wwwDir)) fs.rmSync(wwwDir, { recursive: true, force: true });
  fs.cpSync(outDir, wwwDir, { recursive: true });
  console.log(`[capacitor-build] Exported static mobile bundle to ${wwwDir}`);
} finally {
  // 5. Always restore apps/web-admin/app cleanly
  if (fs.existsSync(rootPagePath)) {
    fs.rmSync(rootPagePath, { force: true });
  }
  for (const { src, dst } of movedEntries) {
    if (fs.existsSync(dst)) {
      fs.renameSync(dst, src);
    }
  }
  if (fs.existsSync(stashDir)) {
    fs.rmSync(stashDir, { recursive: true, force: true });
  }
  if (fs.existsSync(outDir)) {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
  console.log('[capacitor-build] Restored apps/web-admin/app cleanly.');
}
