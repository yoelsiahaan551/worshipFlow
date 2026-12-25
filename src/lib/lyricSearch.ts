/**
 * Fuzzy Indonesian/English text normalization & lyric-fragment matching utilities.
 * Allows operators to find songs even when they only remember a partial lyric line
 * or spell words slightly differently (e.g. "kasihmu" vs "kasih-Mu", "ku hilang" vs "'ku hilang").
 */

export function normalizeForSearch(text: string): string {
  return text
    .toLowerCase()
    .replace(/['’`".,!?;:()[\]{}]/g, ' ')
    .replace(/-+/g, '')
    .replace(/\b(ku)\s+(kan|mau|masuk|percaya|tetap|hidup|bersyukur|sembah|tahu|ada|berserah|nyanyi|bri|beri|datang|angkat|lihat|dengar|hilang|dapat|rindu|cinta|kasihi)\b/g, '$1$2')
    .replace(/([a-z])\s+(mu|nya)\b/g, '$1$2')
    .replace(/\s+/g, ' ')
    .trim();
}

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

  // Multi-word fragment matching (handles forgotten words in the middle of a lyric line)
  const tokens = qNorm.split(' ').filter((t) => t.length >= 2);
  if (tokens.length === 0) return 0;

  let matched = 0;
  for (const token of tokens) {
    if (hNorm.includes(token)) {
      matched += 1;
    }
  }

  // Require all tokens for 1-3 words; allow missing 1 word for 4+ word fragments
  const required = tokens.length <= 3 ? tokens.length : tokens.length - 1;
  if (matched >= required) {
    return 50 + Math.round((matched / tokens.length) * 40);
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
  maxLength = 92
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

  // Also check 2-line joined pairs in case user typed a fragment spanning two lines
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
