import { OnlineSongResult } from '@/types/worship';
import { WORSHIP_CATALOG, getCatalogLyricHooks } from '@/data/worshipCatalog';
import { matchLyricFragment } from '@/lib/lyricSearch';
import {
  containsInappropriateText,
  isBlockedSearchQuery,
  isSafeWorshipOnlineResult,
} from '@/lib/contentSafety';

interface LrcLibItem {
  id: number;
  name?: string;
  trackName?: string;
  artistName?: string;
  albumName?: string;
  duration?: number;
  instrumental?: boolean;
  plainLyrics?: string | null;
  syncedLyrics?: string | null;
}

interface LyricsOvhSuggestion {
  title?: string;
  artist?: { name?: string };
}

const WORSHIP_ARTIST_KEYWORDS = [
  'nikita',
  'jpcc',
  'true worshippers',
  'gms',
  'ndc',
  'sari simorangkir',
  'maria shandi',
  'sidney mohede',
  'symphony worship',
  'jeffry s. tjandra',
  'jacqlien celosse',
  'hosanna singers',
  'melitha sidabutar',
  'franky sihombing',
  'jonathan prawira',
  'giving my best',
  'gmb',
  'niko njotorahardjo',
  'welyar kauntu',
  'julita manik',
  'mike mohede',
  'edward chen',
  'gloria trio',
  'talenta singers',
  'regina pangkerego',
  'bezaliel',
  'hillsong',
  'bethel',
  'elevation',
  'planetshakers',
  'chris tomlin',
  'matt redman',
  'sinach',
  'phil wickham',
  'brandon lake',
  'maverick city',
  'cory asbury',
  'darlene zschech',
  'michael w. smith',
  'worship',
  'choir',
  'rohani',
  'kidung',
  'gospel',
  'praise',
  'gereja',
  'singers',
];

const WORSHIP_LYRICS_KEYWORDS = [
  'tuhan',
  'yesus',
  'bapa',
  'allah',
  'haleluya',
  'roh kudus',
  'anugerah',
  'anugrah',
  'salib',
  'sorga',
  'surga',
  'menyembah',
  'pujian',
  'mazmur',
  'jesus',
  'lord',
  'hallelujah',
  'savior',
  'saviour',
  'grace',
  'almighty',
  'holy',
  'worship',
];

// LRC metadata header lines like [ti:Title], [ar:Artist], [al:Album], [by:...], [length:...]
const LRC_META_LINE = /^\s*\[(?:ti|ar|al|au|by|length|offset|re|ve):[^\]]*\]\s*$/i;

function stripLrcTimestamps(synced: string): string {
  return synced
    .split('\n')
    .filter((line) => !LRC_META_LINE.test(line))
    .map((line) => line.replace(/\[\d{1,2}:\d{2}(?:[.:]\d{1,3})?\]\s*/g, '').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function chooseFullestLyrics(item: LrcLibItem): string {
  const plain = (item.plainLyrics || '').replace(/\r\n/g, '\n').trim();
  const synced = item.syncedLyrics ? stripLrcTimestamps(item.syncedLyrics) : '';

  if (!plain) return synced;
  if (!synced) return plain;

  const plainLines = plain.split('\n').filter((l) => l.trim().length > 0).length;
  const syncedLines = synced.split('\n').filter((l) => l.trim().length > 0).length;

  // Pick whichever version has strictly more lyric lines/content so nothing is ever cut off
  if (syncedLines > plainLines + 1 || synced.length > plain.length * 1.15) {
    return synced;
  }
  return plain;
}

function normalizeLyricsSpacing(text: string): string {
  const cleaned = text.replace(/\r\n/g, '\n').trim();
  const lines = cleaned.split('\n');
  const hasBlankLines = lines.some((l) => l.trim() === '');
  if (!hasBlankLines && lines.length > 6) {
    const grouped: string[] = [];
    for (let i = 0; i < lines.length; i += 4) {
      grouped.push(lines.slice(i, i + 4).join('\n'));
    }
    return grouped.join('\n\n');
  }
  return cleaned.replace(/\n{3,}/g, '\n\n');
}

function computeWorshipScore(item: OnlineSongResult, query: string): number {
  let score = 0;
  const artistLower = item.artist.toLowerCase();
  const titleLower = item.title.toLowerCase();
  const lyricsLower = item.rawLyrics.toLowerCase();
  const qLower = query.toLowerCase();

  if (titleLower === qLower) score += 25;
  else if (titleLower.includes(qLower)) score += 14;

  let hasWorshipArtist = false;
  for (const kw of WORSHIP_ARTIST_KEYWORDS) {
    if (artistLower.includes(kw)) {
      score += 36;
      hasWorshipArtist = true;
      break;
    }
  }

  let lyricHits = 0;
  for (const kw of WORSHIP_LYRICS_KEYWORDS) {
    if (lyricsLower.includes(kw)) {
      lyricHits += 1;
      if (lyricHits >= 5) break;
    }
  }
  score += lyricHits * 11;

  // Strongly penalize secular songs that happen to share a title when worship versions exist
  if (!hasWorshipArtist && lyricHits === 0) {
    score -= 30;
  }

  // Prefer fuller, complete lyrics over short snippets
  const nonEmptyLines = item.rawLyrics.split('\n').filter((l) => l.trim().length > 0).length;
  if (nonEmptyLines >= 12) score += 14;
  else if (nonEmptyLines >= 8) score += 8;
  else if (nonEmptyLines < 5) score -= 18;

  return score;
}

export async function fetchLrcLibById(
  lrclibId: string | number,
  signal?: AbortSignal
): Promise<OnlineSongResult | null> {
  try {
    const res = await fetch(`https://lrclib.net/api/get/${encodeURIComponent(String(lrclibId))}`, {
      signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const item = (await res.json()) as LrcLibItem;
    if (!item || item.instrumental) return null;
    const raw = chooseFullestLyrics(item);
    if (!raw || raw.length < 15) return null;

    const title = (item.trackName || item.name || 'Tanpa Judul').trim();
    const artist = (item.artistName || 'Unknown Artist').trim();
    const normalizedLyrics = normalizeLyricsSpacing(raw);
    if (
      containsInappropriateText(title) ||
      containsInappropriateText(artist) ||
      containsInappropriateText(normalizedLyrics)
    ) {
      return null;
    }

    return {
      id: `lrclib-${item.id}`,
      title,
      artist,
      album: item.albumName?.trim() || undefined,
      duration: item.duration,
      rawLyrics: normalizedLyrics,
      provider: 'LRCLIB',
    };
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    return null;
  }
}

async function fetchLrcLib(query: string, signal?: AbortSignal): Promise<LrcLibItem[]> {
  const url = `https://lrclib.net/api/search?q=${encodeURIComponent(query)}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(url, {
      signal,
      headers: { Accept: 'application/json' },
    });
    if (res.status === 429 && attempt === 0) {
      await new Promise((r) => setTimeout(r, 700));
      continue;
    }
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? (data as LrcLibItem[]) : [];
  }
  return [];
}

function buildQueryVariants(rawQuery: string): string[] {
  const trimmed = rawQuery.trim();
  const variants: string[] = [trimmed];

  // Expand hymn codes like "KJ 40", "NKB 138", "PKJ 15", "KK 10", "NP 64", "PPK 12", "KPRI 5", "KPKA 1"
  const hymnMatch = trimmed.match(/^(kj|nkb|pkj|kk|np|ppk|kpri|kpka)\s*[-.]?\s*(\d+[a-z]?)$/i);
  if (hymnMatch) {
    const code = `${hymnMatch[1].toUpperCase()} ${hymnMatch[2]}`;
    const catalogMatch = WORSHIP_CATALOG.find(
      (c) => c.hymnCode?.toUpperCase() === code
    );
    if (catalogMatch) {
      variants.unshift(catalogMatch.searchQuery);
    }
  }

  // Strip Indonesian apostrophes/hyphens: "S'bab" -> "Sbab", "Kasih-Mu" -> "KasihMu"
  const cleaned = trimmed
    .replace(/['’`]/g, '')
    .replace(/-([a-z])/gi, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned && cleaned.toLowerCase() !== trimmed.toLowerCase()) {
    variants.push(cleaned);
  }

  // Indonesian "Ku ..." join/split variants: "Ku Kan" <-> "Kukan", "Ku Mau" <-> "Kumau"
  const joinedKu = cleaned.replace(/\bKu\s+(kan|mau|masuk|percaya|tetap|hidup|bersyukur|sembah|tahu|ada|berserah|nyanyi)\b/gi, 'Ku$1');
  if (joinedKu.toLowerCase() !== cleaned.toLowerCase()) {
    variants.push(joinedKu);
  }
  const splitKu = cleaned.replace(/\bKu(kan|mau|masuk|percaya|tetap|hidup|bersyukur|sembah|tahu|ada|berserah|nyanyi)\b/gi, 'Ku $1');
  if (splitKu.toLowerCase() !== cleaned.toLowerCase()) {
    variants.push(splitKu);
  }

  // Space before "mu"/"nya"/"ku" (case-insensitive!) so "Serukan NamaNya" -> "Serukan Nama Nya" & "Serukan Nama-Nya"
  const spacedSuffix = cleaned.replace(/([a-z]{3,})(mu|nya)\b/gi, '$1 $2').trim();
  if (spacedSuffix && !variants.some((v) => v.toLowerCase() === spacedSuffix.toLowerCase())) {
    variants.push(spacedSuffix);
  }
  const hyphenSuffix = cleaned.replace(/([a-z]{3,})(mu|nya)\b/gi, '$1-$2').trim();
  if (hyphenSuffix && !variants.some((v) => v.toLowerCase() === hyphenSuffix.toLowerCase())) {
    variants.push(hyphenSuffix);
  }

  // For long lyric lines (4+ words), also query the first 3 meaningful words so LRCLIB matches shorter titles
  const words = cleaned.split(/\s+/).filter((w) => w.length >= 2);
  if (words.length >= 4) {
    const shortPrefix = words.slice(0, 3).join(' ');
    if (shortPrefix && !variants.some((v) => v.toLowerCase() === shortPrefix.toLowerCase())) {
      variants.push(shortPrefix);
    }
  }

  return Array.from(new Set(variants));
}

export interface KidungFragmentResult {
  pageId: number;
  title: string;
  hymnCode?: string;
  snippet: string;
  referenceUrl: string;
  searchQuery: string;
}

const NON_SONG_WIKI_TITLE =
  /^(?:top\s+|daftar\s+|kategori|halaman|indeks|kidung\s+jemaat\/|pelengkap\s+kidung|nyanyikanlah\s+kidung|templat|portal|beranda)/i;

function cleanWikiSnippet(rawSnippet: string): string {
  return rawSnippet
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;br\s*\/?&gt;?/gi, ' / ')
    .replace(/&lt;[^&]*&gt;?/gi, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/\[\[[^\]|]+\|([^\]]+)\]\]/g, '$1')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/\|\s*(?:title|B\d+|Reff|Ref|judul|syair|lagu|nada)[^=]*=\s*/gi, '')
    .replace(/\{\{[^}]*\}\}/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Full-text lyric fragment search on kidung.co MediaWiki API (CORS enabled via origin=*).
 * Filters out non-song list/category pages (e.g. "Top Lagu Natal") so only real hymns appear.
 */
export async function searchKidungByLyricFragment(
  query: string,
  signal?: AbortSignal
): Promise<KidungFragmentResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 3 || isBlockedSearchQuery(trimmed)) return [];

  try {
    const url = `https://www.kidung.co/api.php?action=query&list=search&srwhat=text&srlimit=15&srsearch=${encodeURIComponent(
      trimmed
    )}&format=json&origin=*`;

    const res = await fetch(url, { signal });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      query?: {
        search?: { pageid: number; title: string; snippet?: string }[];
      };
    };

    const hits = data.query?.search || [];
    const results: KidungFragmentResult[] = [];
    const seenTitles = new Set<string>();

    for (const hit of hits) {
      const rawSnippet = hit.snippet || '';
      const title = hit.title.trim();

      // Skip redirect wrappers, category lists, "Top Lagu..." index pages, and raw link lists
      if (rawSnippet.includes('{{:')) continue;
      if (rawSnippet.includes('#[[')) continue;
      if (NON_SONG_WIKI_TITLE.test(title)) continue;

      const codeMatch = title.match(/\((KJ|PKJ|NKB|KK|NP|PPK|KPRI|KPKA|NRM|NR|DSL|KLIK)\)\s*(\d+[a-z]?)/i);
      // Require either a hymn code or standard "Book - Title" format so index pages don't leak in
      if (!codeMatch && !title.includes(' - ')) continue;

      const key = title.toLowerCase();
      if (seenTitles.has(key)) continue;
      seenTitles.add(key);

      const hymnCode = codeMatch ? `${codeMatch[1].toUpperCase()} ${codeMatch[2]}` : undefined;
      const cleanTitlePart = title.includes(' - ')
        ? title.split(' - ').slice(1).join(' - ').trim()
        : title;
      const snippet = cleanWikiSnippet(rawSnippet);
      const slug = encodeURIComponent(title.replace(/ /g, '_'));

      results.push({
        pageId: hit.pageid,
        title: hymnCode ? `${hymnCode} — ${cleanTitlePart}` : title,
        hymnCode,
        snippet,
        referenceUrl: `https://www.kidung.co/${slug}`,
        searchQuery: cleanTitlePart,
      });

      if (results.length >= 6) break;
    }

    return results;
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    return [];
  }
}

export interface KidungLyricsData {
  rawLyrics: string;
  musicalKey?: string;
}

function cleanWikitextValue(raw: string): string {
  return raw
    .replace(/<!--[\s\S]*?-->/g, '')
    // Strip Aksara Jawa <span lang="jv"...>...</span> blocks in KPKA so clean Latin text displays
    .replace(/<span[^>]*lang=["']?jv["']?[^>]*>[\s\S]*?<\/span>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?(?:poem|i|em|b|strong|span|div|p|small|sup|sub)[^>]*>/gi, '')
    .replace(/'''([^']+)'''/g, '$1')
    .replace(/''([^']+)''/g, '$1')
    .replace(/\[\[[^\]|]+\|([^\]]+)\]\]/g, '$1')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !/^(?:kembali ke reff\.?|ulang reff\.?|reff\.?)$/i.test(line))
    .join('\n')
    .trim();
}

function extractMusicalKey(nadaDasar?: string): string | undefined {
  if (!nadaDasar) return undefined;
  const m = nadaDasar.match(/(?:do|1)\s*=\s*([A-Ga-g][#b]?)/i);
  if (!m) return undefined;
  return m[1].charAt(0).toUpperCase() + m[1].slice(1);
}

function parseKidungWikitext(wikitext: string): KidungLyricsData | null {
  if (!wikitext || wikitext.length < 20) return null;

  // Parse MediaWiki template fields: |Key = Value (multiline until next |Key= or }})
  // Use [ \t]* after "=" so an empty field (e.g. "|penerjemah =\n\n|B1 =") never swallows |B1!
  const fields = new Map<string, string>();
  const fieldRegex = /^\|\s*([A-Za-z0-9_]+)\s*=[ \t]*([\s\S]*?)(?=\n\|\s*[A-Za-z0-9_]+\s*=|\n\}\}|$)/gm;
  let match: RegExpExecArray | null;
  while ((match = fieldRegex.exec(wikitext)) !== null) {
    const key = match[1].trim();
    const val = match[2].replace(/\}\}\s*$/, '').trim();
    if (val) {
      fields.set(key.toLowerCase(), val);
    }
  }

  const verses: { num: number; label: string; text: string }[] = [];
  const refrains: { num: number; label: string; text: string }[] = [];

  for (const [key, rawVal] of fields.entries()) {
    const bMatch = key.match(/^b(\d+)([a-z]?)$/i);
    if (bMatch) {
      const cleaned = cleanWikitextValue(rawVal);
      if (cleaned) {
        const num = parseInt(bMatch[1], 10);
        const suffix = bMatch[2] ? bMatch[2].toUpperCase() : '';
        verses.push({ num, label: `Bait ${num}${suffix}`, text: cleaned });
      }
      continue;
    }

    const rMatch = key.match(/^(?:r|ref|reff)(\d*)$/i);
    if (rMatch) {
      const cleaned = cleanWikitextValue(rawVal);
      if (cleaned) {
        const num = rMatch[1] ? parseInt(rMatch[1], 10) : 0;
        refrains.push({
          num,
          label: num > 0 ? `Reff ${num}` : 'Reff',
          text: cleaned,
        });
      }
    }
  }

  verses.sort((a, b) => a.num - b.num || a.label.localeCompare(b.label));
  refrains.sort((a, b) => a.num - b.num);

  const sections: string[] = [];
  if (verses.length > 0) {
    // Put Bait 1 first, then Reff (if any), then remaining verses (Bait 2, 3, ...)
    sections.push(`[${verses[0].label}]\n${verses[0].text}`);
    for (const r of refrains) {
      sections.push(`[${r.label}]\n${r.text}`);
    }
    for (const v of verses.slice(1)) {
      sections.push(`[${v.label}]\n${v.text}`);
    }
  } else if (refrains.length > 0) {
    for (const r of refrains) {
      sections.push(`[${r.label}]\n${r.text}`);
    }
  }

  if (sections.length === 0) return null;

  return {
    rawLyrics: sections.join('\n\n'),
    musicalKey: extractMusicalKey(fields.get('nada_dasar')),
  };
}

/**
 * Fetches full structured verses & chorus directly from kidung.co MediaWiki API (CORS enabled via origin=*).
 * Supports all 478 KJ, 308 PKJ, 230 NKB, plus NP, KK, PPK songs automatically!
 */
export async function fetchKidungLyrics(
  options: { referenceUrl?: string; pageId?: number },
  signal?: AbortSignal
): Promise<KidungLyricsData | null> {
  try {
    let apiUrl = '';
    if (options.pageId) {
      apiUrl = `https://www.kidung.co/api.php?action=parse&pageid=${options.pageId}&prop=wikitext&format=json&origin=*`;
    } else if (options.referenceUrl) {
      const parsed = new URL(options.referenceUrl);
      const pageTitle = decodeURIComponent(parsed.pathname.replace(/^\/+/, ''));
      if (!pageTitle) return null;
      apiUrl = `https://www.kidung.co/api.php?action=parse&page=${encodeURIComponent(
        pageTitle
      )}&redirects=1&prop=wikitext&format=json&origin=*`;
    } else {
      return null;
    }

    const res = await fetch(apiUrl, { signal });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      parse?: { wikitext?: { '*'?: string } };
    };
    const wikitext = data?.parse?.wikitext?.['*'];
    if (!wikitext) return null;

    return parseKidungWikitext(wikitext);
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    return null;
  }
}

export async function searchOnlineLyrics(
  query: string,
  signal?: AbortSignal
): Promise<OnlineSongResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2 || isBlockedSearchQuery(trimmed)) return [];

  const results: OnlineSongResult[] = [];
  const seen = new Set<string>();

  const collectItems = (items: LrcLibItem[]) => {
    for (const item of items) {
      if (item.instrumental) continue;
      const raw = chooseFullestLyrics(item);
      if (!raw || raw.length < 15) continue;

      const title = (item.trackName || item.name || 'Tanpa Judul').trim();
      const artist = (item.artistName || 'Unknown Artist').trim();
      const album = item.albumName?.trim() || undefined;
      const normalizedLyrics = normalizeLyricsSpacing(raw);

      // Strict Church-Safe & Worship-Relevance Gate:
      // Rejects any NSFW/vulgar/profane content AND non-worship secular songs from LRCLIB
      if (!isSafeWorshipOnlineResult(title, artist, normalizedLyrics, album)) {
        continue;
      }

      const key = `${title.toLowerCase()}::${artist.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);

      results.push({
        id: `lrclib-${item.id}`,
        title,
        artist,
        album,
        duration: item.duration,
        rawLyrics: normalizedLyrics,
        provider: 'LRCLIB',
      });
    }
  };

  const variants = buildQueryVariants(trimmed);

  try {
    const primaryData = await fetchLrcLib(variants[0], signal);
    collectItems(primaryData);

    // Try Indonesian spelling / word-join variants if few results
    if (results.length < 3 && variants.length > 1) {
      for (const alt of variants.slice(1)) {
        if (signal?.aborted) break;
        const altData = await fetchLrcLib(alt, signal);
        collectItems(altData);
        if (results.length >= 8) break;
      }
    }

    // If query looks like a lyric fragment that matches our Worship Catalog hooks,
    // automatically resolve those song titles on LRCLIB too so full online versions appear!
    if (results.length < 2 && !signal?.aborted) {
      const hookMatches = WORSHIP_CATALOG.filter((entry) => {
        const hooks = getCatalogLyricHooks(entry);
        return hooks ? matchLyricFragment(hooks, trimmed) > 0 : false;
      }).slice(0, 2);

      for (const matchedEntry of hookMatches) {
        if (signal?.aborted) break;
        const resolvedData = await fetchLrcLib(matchedEntry.searchQuery, signal);
        collectItems(resolvedData);
      }
    }

    // Fallback: Use Lyrics.ovh suggest (Deezer resolver) to fix typos / find exact title+artist
    if (results.length === 0 && !signal?.aborted) {
      try {
        const suggestRes = await fetch(
          `https://api.lyrics.ovh/suggest/${encodeURIComponent(trimmed)}`,
          { signal }
        );
        if (suggestRes.ok) {
          const suggestJson = (await suggestRes.json()) as { data?: LyricsOvhSuggestion[] };
          const topSuggestions = (suggestJson.data || []).slice(0, 3);
          for (const s of topSuggestions) {
            if (signal?.aborted) break;
            const resolvedQuery = [s.title, s.artist?.name].filter(Boolean).join(' ').trim();
            if (!resolvedQuery || containsInappropriateText(resolvedQuery)) continue;
            const lrcData = await fetchLrcLib(resolvedQuery, signal);
            collectItems(lrcData);
            if (results.length >= 6) break;
          }
        }
      } catch (err) {
        if ((err as Error).name === 'AbortError') throw err;
      }
    }
  } catch (err) {
    if ((err as Error).name === 'AbortError') {
      throw err;
    }
  }

  // Sort so complete worship versions rank first
  results.sort((a, b) => computeWorshipScore(b, trimmed) - computeWorshipScore(a, trimmed));

  return results.slice(0, 25);
}
