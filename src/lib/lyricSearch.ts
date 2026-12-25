/**
 * Fuzzy Indonesian/English text normalization & lyric-fragment matching utilities.
 * Handles common Indonesian spelling variations:
 * - Prefix clitics: "ku kan" <-> "kukan", "ku mau" <-> "kumau", "'ku hilang" <-> "kuhilang"
 * - Suffix clitics: "tuhan ku" <-> "tuhanku", "kasih mu" <-> "kasihmu", "nama nya" <-> "namanya"
 * - Compound words: "maha besar" <-> "mahabesar", "maha kuasa" <-> "mahakuasa", "maha kudus" <-> "mahakudus"
 */

export function normalizeForSearch(text: string): string {
  return text
    .toLowerCase()
    .replace(/['’`".,!?;:()[\]{}]/g, ' ')
    .replace(/-+/g, '')
    .replace(
      /\b(ku)\s+(kan|mau|masuk|percaya|tetap|hidup|bersyukur|sembah|tahu|ada|berserah|nyanyi|bri|beri|datang|angkat|lihat|dengar|hilang|dapat|rindu|cinta|kasihi|menang|yakin|bawa|punya|tunggu|cari|berseru|menari|berdiri|memuji|tinggikan)\b/g,
      '$1$2'
    )
    .replace(/([a-z]{3,})\s+(ku|mu|nya)\b/g, '$1$2')
    .replace(/\bmaha\s+(besar|kuasa|kudus|tinggi|mulia|kasih|esa|adil|tahu)\b/g, 'maha$1')
    .replace(/\bkehidupan\b/g, 'hidup')
    .replace(/\bkeselamatan\b|\bkeslamatan\b|\bslamat\b/g, 'selamat')
    .replace(/\s+/g, ' ')
    .trim();
}

const INDONESIAN_STOPWORDS = new Set([
  'dan',
  'yang',
  'di',
  'ke',
  'dari',
  'itu',
  'ini',
  'pada',
  'dalam',
  'untuk',
  'bagi',
  'oleh',
  'dengan',
  'lah',
  'pun',
  'the',
  'and',
  'of',
  'to',
  'in',
  'is',
  'for',
]);

export function tokenizeQuery(query: string): string[] {
  const norm = normalizeForSearch(query);
  if (!norm) return [];
  return norm.split(' ').filter((w) => w.length > 0);
}

/**
 * Returns a match score (0 = no match, higher = better match).
 * Supports both exact phrase matching and all-words / high-overlap partial fragment matching.
 */
export function matchLyricFragment(haystack: string, query: string): number {
  const qNorm = normalizeForSearch(query);
  if (!qNorm || qNorm.length < 2) return 0;

  const hNorm = normalizeForSearch(haystack);
  if (!hNorm) return 0;

  // Strongest: exact normalized phrase match
  if (hNorm.includes(qNorm)) {
    return 100 + Math.min(40, qNorm.length);
  }

  // Multi-word fragment matching (handles forgotten/extra words in a lyric line)
  const rawTokens = Array.from(new Set(qNorm.split(' ').filter((t) => t.length >= 2)));
  if (rawTokens.length === 0) return 0;

  const meaningfulTokens = rawTokens.filter((t) => !INDONESIAN_STOPWORDS.has(t));
  const tokens = meaningfulTokens.length >= 2 ? meaningfulTokens : rawTokens;

  let matched = 0;
  for (const token of tokens) {
    if (hNorm.includes(token)) {
      matched += 1;
    }
  }

  // Require all tokens for 1-3 words; allow >= 65% meaningful word overlap for 4+ word lyric lines
  const required =
    tokens.length <= 2
      ? tokens.length
      : tokens.length === 3
      ? 3
      : Math.max(2, Math.ceil(tokens.length * 0.65));

  if (matched >= required) {
    return 50 + Math.round((matched / tokens.length) * 40);
  }

  return 0;
}

/**
 * Matches 1-word or multi-word queries against an alphabetical unique word-set index
 * (covering every word in Bait, Pre-Chorus, Reff/Chorus, Bridge, and Outro of a song).
 * Supports single-word prefix/substring matching AND multi-word Bait/Reff matching.
 */
export function matchWordIndex(wordSet: string, query: string): number {
  const qNorm = normalizeForSearch(query);
  if (!qNorm || qNorm.length < 2 || !wordSet) return 0;

  const rawTokens = Array.from(new Set(qNorm.split(' ').filter((t) => t.length >= 2)));
  if (rawTokens.length === 0) return 0;

  const meaningful = rawTokens.filter((t) => !INDONESIAN_STOPWORDS.has(t));
  const tokens = meaningful.length >= 1 ? meaningful : rawTokens;

  // Pad with spaces for fast whole-word / word-prefix boundary checks
  const padded = ` ${wordSet} `;
  let exactWordHits = 0;
  let prefixOrSubHits = 0;

  for (const token of tokens) {
    // Also check stem without Indonesian clitic suffix (ku/mu/nya)
    const stem = token.replace(/^([a-z]{3,})(ku|mu|nya)$/, '$1');
    if (padded.includes(` ${token} `) || (stem !== token && padded.includes(` ${stem} `))) {
      exactWordHits += 1;
      prefixOrSubHits += 1;
    } else if (
      padded.includes(` ${token}`) ||
      (token.length >= 4 && padded.includes(token)) ||
      (stem !== token && stem.length >= 3 && padded.includes(` ${stem}`))
    ) {
      prefixOrSubHits += 1;
    }
  }

  // Require all tokens for 1-3 words; allow >= 65% overlap for 4+ word queries
  const required =
    tokens.length <= 2
      ? tokens.length
      : tokens.length === 3
      ? 3
      : Math.max(2, Math.ceil(tokens.length * 0.65));

  if (prefixOrSubHits >= required) {
    return 45 + Math.round((exactWordHits / tokens.length) * 35) + Math.round((prefixOrSubHits / tokens.length) * 15);
  }

  return 0;
}

/**
 * Extracts the best matching lyric line/snippet from raw lyrics or lyric hooks
 * so the operator immediately sees WHY this song matched their fragment.
 */
export function extractMatchingSnippet(
  text: string,
  query: string,
  maxLength = 96
): string | null {
  const qNorm = normalizeForSearch(query);
  if (!qNorm || qNorm.length < 2 || !text) return null;

  const tokens = qNorm.split(' ').filter((t) => t.length >= 2);
  const lines = text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !/^\[[^\]]+\]$/.test(l));

  let bestLine = '';
  let bestScore = 0;

  for (const line of lines) {
    const lineNorm = normalizeForSearch(line);
    if (lineNorm.includes(qNorm)) {
      bestLine = line;
      bestScore = 1000;
      break;
    }
    let hits = 0;
    for (const t of tokens) {
      if (lineNorm.includes(t)) hits += 1;
    }
    if (hits > bestScore) {
      bestScore = hits;
      bestLine = line;
    }
  }

  // Check 2-line joined pairs in case user typed a fragment spanning two lines
  if (bestScore < 1000 && lines.length > 1) {
    for (let i = 0; i < lines.length - 1; i++) {
      const pair = `${lines[i]} / ${lines[i + 1]}`;
      const pairNorm = normalizeForSearch(pair);
      if (pairNorm.includes(qNorm)) {
        bestLine = pair;
        bestScore = 999;
        break;
      }
    }
  }

  if (!bestLine || bestScore === 0) return null;

  if (bestLine.length <= maxLength) return bestLine;
  return `${bestLine.slice(0, maxLength - 1).trimEnd()}…`;
}
