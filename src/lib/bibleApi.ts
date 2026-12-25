import { BibleTranslationId, getBibleBookById } from '@/data/bibleBooks';

export interface BibleVerse {
  verse: number;
  text: string;
}

export interface BibleSearchHit {
  bookId: number;
  bookName: string;
  chapter: number;
  verse: number;
  text: string;
  translation: BibleTranslationId;
}

const CHAPTER_CACHE_PREFIX = 'worshell-bible-ch-v1:';
const memoryCache = new Map<string, BibleVerse[]>();

function cleanBibleText(raw: string): string {
  return raw
    .replace(/<S>\d+<\/S>/gi, '') // Strip Strong's numbers if present
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function fetchBibleChapter(
  translation: BibleTranslationId,
  bookId: number,
  chapter: number,
  signal?: AbortSignal
): Promise<BibleVerse[]> {
  const cacheKey = `${translation}:${bookId}:${chapter}`;
  const inMem = memoryCache.get(cacheKey);
  if (inMem) return inMem;

  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem(CHAPTER_CACHE_PREFIX + cacheKey);
      if (stored) {
        const parsed = JSON.parse(stored) as BibleVerse[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          memoryCache.set(cacheKey, parsed);
          return parsed;
        }
      }
    } catch {
      // Ignore storage read errors
    }
  }

  const url = `https://bolls.life/get-text/${encodeURIComponent(translation)}/${bookId}/${chapter}/`;
  const res = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  if (!res.ok) {
    throw new Error(`Gagal memuat pasal (${res.status})`);
  }

  const rawList = (await res.json()) as { verse?: number; text?: string }[];
  if (!Array.isArray(rawList)) return [];

  const verses: BibleVerse[] = rawList
    .filter((v) => typeof v.verse === 'number' && typeof v.text === 'string')
    .map((v) => ({
      verse: v.verse as number,
      text: cleanBibleText(v.text as string),
    }))
    .filter((v) => v.text.length > 0)
    .sort((a, b) => a.verse - b.verse);

  if (verses.length > 0) {
    memoryCache.set(cacheKey, verses);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(CHAPTER_CACHE_PREFIX + cacheKey, JSON.stringify(verses));
      } catch {
        // Ignore quota error — memory cache still works
      }
    }
  }

  return verses;
}

export async function searchBibleVerses(
  translation: BibleTranslationId,
  query: string,
  signal?: AbortSignal
): Promise<BibleSearchHit[]> {
  const trimmed = query.trim();
  if (trimmed.length < 3) return [];

  const runFind = async (matchWhole: boolean) => {
    const url = `https://bolls.life/v2/find/${encodeURIComponent(
      translation
    )}?search=${encodeURIComponent(trimmed)}&match_case=false&match_whole=${
      matchWhole ? 'true' : 'false'
    }&limit=25&page=1`;
    const res = await fetch(url, { signal, headers: { Accept: 'application/json' } });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      results?: { book: number; chapter: number; verse: number; text: string }[];
    };
    return Array.isArray(data.results) ? data.results : [];
  };

  // First try exact phrase search (match_whole=true) so exact quotes like "begitu besar kasih Allah" rank #1!
  let items = await runFind(true);

  // If fewer than 3 exact matches, supplement with broader keyword matches (match_whole=false)
  if (items.length < 3 && !signal?.aborted) {
    const broader = await runFind(false);
    const seen = new Set(items.map((x) => `${x.book}:${x.chapter}:${x.verse}`));
    for (const b of broader) {
      const k = `${b.book}:${b.chapter}:${b.verse}`;
      if (!seen.has(k)) {
        seen.add(k);
        items.push(b);
      }
      if (items.length >= 25) break;
    }
  }

  return items.slice(0, 25).map((item) => {
    const book = getBibleBookById(item.book);
    return {
      bookId: item.book,
      bookName: book?.name || `Kitab ${item.book}`,
      chapter: item.chapter,
      verse: item.verse,
      text: cleanBibleText(item.text || ''),
      translation,
    };
  });
}
