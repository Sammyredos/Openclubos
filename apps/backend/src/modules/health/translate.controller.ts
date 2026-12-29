import { BadRequestException, Body, Controller, Post } from '@nestjs/common';
import { SkipClubGuard } from '../../common/guards/club.guard';

const ALLOWED_LANGS = new Set(['fr', 'es', 'pt', 'ar', 'en']);
const translationCache = new Map<string, string>();
const MAX_CACHE_ENTRIES = 1000;

@Controller('translate')
@SkipClubGuard()
export class TranslateController {
  @Post()
  async translateText(
    @Body() body: { text?: string; targetLang?: string },
  ): Promise<{ translatedText: string; cached: boolean }> {
    const text = String(body?.text || '').trim();
    const targetLang = String(body?.targetLang || '')
      .trim()
      .toLowerCase()
      .slice(0, 2);

    if (!text) {
      return { translatedText: '', cached: true };
    }
    if (text.length > 2000) {
      throw new BadRequestException('Text exceeds 2,000 character limit.');
    }
    if (!ALLOWED_LANGS.has(targetLang)) {
      throw new BadRequestException('Unsupported target language.');
    }
    if (targetLang === 'en') {
      return { translatedText: text, cached: true };
    }

    const cacheKey = `${targetLang}:::${text}`;
    const cached = translationCache.get(cacheKey);
    if (cached) {
      return { translatedText: cached, cached: true };
    }

    let translated: string | null = null;

    // 1. Primary: Google Translate public endpoint (fast, accurate, no key required)
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(text)}`;
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);
      if (res.ok) {
        const data: any = await res.json();
        if (Array.isArray(data?.[0])) {
          const joined = data[0]
            .map((seg: any) => (Array.isArray(seg) ? String(seg[0] || '') : ''))
            .join('')
            .trim();
          if (joined) translated = joined;
        }
      }
    } catch {
      // Fall through to secondary provider
    }

    // 2. Fallback: MyMemory public translation API
    if (!translated) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5000);
        const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text.slice(0, 500))}&langpair=en|${encodeURIComponent(targetLang)}`;
        const res = await fetch(url, { signal: controller.signal });
        clearTimeout(timeout);
        if (res.ok) {
          const data: any = await res.json();
          const candidate = String(data?.responseData?.translatedText || '').trim();
          if (candidate && !candidate.toUpperCase().includes('MYMEMORY WARNING')) {
            translated = candidate;
          }
        }
      } catch {
        // Ignore fallback error
      }
    }

    if (!translated) {
      return { translatedText: text, cached: false };
    }

    if (translationCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = translationCache.keys().next().value;
      if (oldestKey) translationCache.delete(oldestKey);
    }
    translationCache.set(cacheKey, translated);

    return { translatedText: translated, cached: false };
  }
}
