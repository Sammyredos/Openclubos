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

  execSync('pnpm --filter @openclubos/web-admin build', {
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

  // 5. Inject ES5 runtime polyfills + boot-guard diagnostics into www/index.html
  // Ensures Android 10 (Samsung S9) & Android 12 older WebViews get missing ES2021-2024
  // prototype methods and NEVER sit on a silent blank screen if a WebView error occurs.
  const indexHtmlPath = path.join(wwwDir, 'index.html');
  if (fs.existsSync(indexHtmlPath)) {
    const bootGuardScript = `<script>
(function () {
  // 1. Lightweight ES5 polyfills for Android System WebView 80-118
  if (!Array.prototype.at) {
    Array.prototype.at = function (n) {
      n = Math.trunc(n) || 0;
      if (n < 0) n += this.length;
      if (n < 0 || n >= this.length) return undefined;
      return this[n];
    };
  }
  if (!String.prototype.at) {
    String.prototype.at = function (n) {
      n = Math.trunc(n) || 0;
      if (n < 0) n += this.length;
      if (n < 0 || n >= this.length) return undefined;
      return String(this).charAt(n);
    };
  }
  if (!Object.hasOwn) {
    Object.hasOwn = function (obj, prop) {
      return Object.prototype.hasOwnProperty.call(obj, prop);
    };
  }
  if (!String.prototype.replaceAll) {
    String.prototype.replaceAll = function (search, replacement) {
      if (search instanceof RegExp) {
        if (!search.global) throw new TypeError('replaceAll called with non-global RegExp');
        return this.replace(search, replacement);
      }
      return this.split(String(search)).join(String(replacement));
    };
  }
  if (!Array.prototype.toSorted) {
    Array.prototype.toSorted = function (cmp) {
      return this.slice().sort(cmp);
    };
  }
  if (!Array.prototype.toReversed) {
    Array.prototype.toReversed = function () {
      return this.slice().reverse();
    };
  }
  if (!Array.prototype.findLast) {
    Array.prototype.findLast = function (fn, thisArg) {
      for (var i = this.length - 1; i >= 0; i--) {
        if (fn.call(thisArg, this[i], i, this)) return this[i];
      }
      return undefined;
    };
  }
  if (typeof Promise !== 'undefined' && !Promise.withResolvers) {
    Promise.withResolvers = function () {
      var resolve, reject;
      var promise = new Promise(function (res, rej) { resolve = res; reject = rej; });
      return { promise: promise, resolve: resolve, reject: reject };
    };
  }
  if (typeof window.structuredClone !== 'function') {
    window.structuredClone = function (val) {
      return val === undefined ? undefined : JSON.parse(JSON.stringify(val));
    };
  }

  // 2. Boot watchdog & diagnostics overlay (pure ES5, zero CSS framework dependency)
  var bootErrors = [];
  var overlayShown = false;

  function getChromeVersion() {
    var m = (navigator.userAgent || '').match(/Chrome\\/(\\d+)/i);
    return m ? parseInt(m[1], 10) : null;
  }

  function appHasMounted() {
    if (window.__OPENCLUB_APP_MOUNTED__ === true) return true;
    if (!document.body) return false;
    var root = document.querySelector('.mobile-preview-editorial');
    if (root && root.children && root.children.length > 0) return true;
    var txt = (document.body.innerText || '').trim();
    return txt.length > 20 && !document.getElementById('oc-boot-guard');
  }

  function dismissBootGuardIfMounted() {
    if (!overlayShown) return;
    if (appHasMounted()) {
      var existing = document.getElementById('oc-boot-guard');
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
      overlayShown = false;
    }
  }

  function showBootGuard(reason) {
    if (overlayShown || appHasMounted()) return;
    var ver = getChromeVersion();
    var isOutdatedWebView = ver !== null && ver < 111;
    // Never show a scary error screen on a healthy modern device unless an actual fatal error occurred
    if (!isOutdatedWebView && bootErrors.length === 0) return;
    overlayShown = true;
    var isAndroid = /Android/i.test(navigator.userAgent || '');
    var box = document.createElement('div');
    box.id = 'oc-boot-guard';
    box.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#f5f1e6;color:#0f3d2e;font-family:-apple-system,BlinkMacSystemFont,sans-serif;display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box;overflow:auto;';
    var heading = isOutdatedWebView
      ? 'WebView Update Required'
      : 'Unable to Launch OpenClubOS';
    var msg = isOutdatedWebView
      ? 'Your phone is using an older Android WebView (v' + ver + '). Please update Google Chrome or Android System WebView to v111+ to run OpenClubOS smoothly.'
      : 'Something interrupted startup on this device. Tap Retry below to reload.';
    var updateBtns = (isAndroid && isOutdatedWebView)
      ? '<a href="https://play.google.com/store/apps/details?id=com.android.chrome" style="display:block;text-align:center;background:#0f3d2e;color:#fff;text-decoration:none;font-weight:600;font-size:14px;padding:13px 16px;border-radius:14px;margin-bottom:10px;">Update Google Chrome</a>' +
        '<a href="https://play.google.com/store/apps/details?id=com.google.android.webview" style="display:block;text-align:center;background:#fffdf7;color:#0f3d2e;border:1px solid rgba(15,61,46,0.2);text-decoration:none;font-weight:600;font-size:14px;padding:12px 16px;border-radius:14px;margin-bottom:10px;">Update Android System WebView</a>'
      : '';
    var diagText = 'WebView/Chrome: ' + (ver || 'unknown') + '\\nReason: ' + (reason || 'Boot error') + '\\nErrors: ' + (bootErrors.length ? bootErrors.join(' | ') : 'None');
    box.innerHTML =
      '<div style="width:100%;max-width:360px;background:#fffdf7;border:1px solid rgba(15,61,46,0.12);border-radius:24px;padding:24px;box-shadow:0 10px 30px rgba(15,61,46,0.08);">' +
        '<div style="width:48px;height:48px;border-radius:16px;background:#c9f26b;color:#0f3d2e;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:20px;margin-bottom:16px;">!</div>' +
        '<h1 style="margin:0 0 8px;font-size:20px;line-height:1.25;color:#0f3d2e;">' + heading + '</h1>' +
        '<p style="margin:0 0 18px;font-size:14px;line-height:1.5;color:#335447;">' + msg + '</p>' +
        updateBtns +
        '<button type="button" onclick="window.location.reload()" style="width:100%;background:#0f3d2e;color:#fff;border:none;font-weight:600;font-size:14px;padding:13px 16px;border-radius:14px;cursor:pointer;">Retry Launch</button>' +
        '<details style="margin-top:16px;font-size:11px;color:#527265;"><summary style="cursor:pointer;font-weight:600;">Technical Details</summary><pre style="white-space:pre-wrap;word-break:break-word;background:#f5f1e6;padding:10px;border-radius:10px;margin-top:8px;font-size:10px;">' + diagText.replace(/</g, '&lt;') + '</pre></details>' +
      '</div>';
    if (document.body) {
      document.body.appendChild(box);
    } else {
      document.addEventListener('DOMContentLoaded', function () {
        if (!appHasMounted()) document.body.appendChild(box);
      });
    }
    var cleanupInterval = setInterval(function () {
      if (appHasMounted()) {
        dismissBootGuardIfMounted();
        clearInterval(cleanupInterval);
      }
    }, 500);
    setTimeout(function () { clearInterval(cleanupInterval); }, 30000);
  }

  window.addEventListener('error', function (ev) {
    var text = (ev && ev.message) ? ev.message : 'Script error';
    bootErrors.push(text);
    setTimeout(function () {
      if (!appHasMounted()) showBootGuard(text);
    }, 3000);
  });

  window.addEventListener('unhandledrejection', function (ev) {
    var reason = ev && ev.reason ? (ev.reason.message || String(ev.reason)) : 'Unhandled promise rejection';
    bootErrors.push(reason);
  });

  setTimeout(function () {
    if (!appHasMounted()) showBootGuard('App did not render within 20 seconds');
  }, 20000);
})();
</script>`;
    let html = fs.readFileSync(indexHtmlPath, 'utf8');
    if (!html.includes('oc-boot-guard')) {
      html = html.replace(/<head([^>]*)>/i, `<head$1>${bootGuardScript}`);
      fs.writeFileSync(indexHtmlPath, html, 'utf8');
      console.log('[capacitor-build] Injected ES5 polyfills & boot-guard into www/index.html');
    }
  }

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
