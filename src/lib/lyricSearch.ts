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
    // Normalize common Indonesian worship apostrophe contractions BEFORE stripping punctuation
    .replace(/\bt['’`]?lah\b/g, 'telah')
    .replace(/\bs['’`]?gala\b/g, 'segala')
    .replace(/\bs['’`]?bab\b/g, 'sebab')
    .replace(/\bs['’`]?lalu\b/g, 'selalu')
    .replace(/\bs['’`]?lamanya\b/g, 'selamanya')
    .replace(/\bs['’`]?mua(?:nya)?\b/g, (m) => (m.endsWith('nya') ? 'semuanya' : 'semua'))
    .replace(/\bs['’`]?karang\b/g, 'sekarang')
    .replace(/\bs['’`]?perti\b/g, 'seperti')
    .replace(/\bkar['’`]?na\b/g, 'karena')
    .replace(/\bb['’`]?rikan\b/g, 'berikan')
    .replace(/\bb['’`]?ri\b/g, 'beri')
    .replace(/\bt['’`]?rima\b/g, 'terima')
    .replace(/\bkes['’`]?lamatan\b|\bkeselamatan\b/g, 'selamat')
    .replace(/\bs['’`]?lamat\b|\bselamat\b/g, 'selamat')
    .replace(/\bk['’`]?rajaan\b/g, 'kerajaan')
    .replace(/\bp['’`]?nuh\b/g, 'penuh')
    .replace(/\bd['’`]?ngan\b/g, 'dengan')
    .replace(/\bs['’`]?nang\b/g, 'senang')
    .replace(/['’`".,!?;:()[\]{}]/g, ' ')
    .replace(/-+/g, ' ')
    .replace(
      /\b(ku)\s+(kan|mau|masuk|percaya|tetap|hidup|bersyukur|sembah|tahu|ada|berserah|nyanyi|beri|datang|angkat|lihat|dengar|hilang|dapat|rindu|cinta|kasihi|menang|yakin|bawa|punya|tunggu|cari|berseru|menari|berdiri|memuji|tinggikan)\b/g,
      '$1$2'
    )
    .replace(/([a-z]{3,})\s+(ku|mu|nya)\b/g, '$1$2')
    .replace(/\bmaha\s+(besar|kuasa|kudus|tinggi|mulia|kasih|esa|adil|tahu)\b/g, 'maha$1')
    .replace(/\bkehidupan\b/g, 'hidup')
    .replace(/\s+/g, ' ')
    .trim();
}

function toSpaceless(normText: string): string {
  return normText.replace(/\s+/g, '');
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

function hasWordToken(hNorm: string, token: string, allowPrefix: boolean): boolean {
  const padded = ` ${hNorm} `;
  const stem = token.replace(/^([a-z]{3,})(ku|mu|nya)$/, '$1');
  // Exact word or Indonesian clitic variant ("suka" matches "suka", "sukamu", "sukanya", NOT "sukacita")
  if (
    padded.includes(` ${token} `) ||
    padded.includes(` ${token}ku `) ||
    padded.includes(` ${token}mu `) ||
    padded.includes(` ${token}nya `) ||
    (stem !== token && padded.includes(` ${stem} `))
  ) {
    return true;
  }
  // Allow prefix match only when typing a single word (live autocomplete) or long stems (>= 5 chars)
  if (allowPrefix && token.length >= 4) {
    if (padded.includes(` ${token}`) || (stem !== token && stem.length >= 4 && padded.includes(` ${stem}`))) {
      return true;
    }
  }
  return false;
}

/**
 * Returns a match score (0 = no match, higher = better match).
 * Ranks exact phrase > same-line all-words > multi-line word match,
 * and avoids false collisions like "suka" matching "sukacita".
 */
export function matchLyricFragment(haystack: string, query: string): number {
  const qNorm = normalizeForSearch(query);
  if (!qNorm || qNorm.length < 2) return 0;

  const hNorm = normalizeForSearch(haystack);
  if (!hNorm) return 0;

  // Strongest: exact normalized phrase match
  if (hNorm.includes(qNorm)) {
    return 130 + Math.min(40, qNorm.length);
  }

  // Space-insensitive phrase match: handles wrong/missing/extra spaces (e.g. "hariini hari yang telah", "suka suka mu tuhan", "ratakantanah")
  const qNoSpace = toSpaceless(qNorm);
  if (qNoSpace.length >= 5) {
    const hNoSpace = toSpaceless(hNorm);
    if (hNoSpace.includes(qNoSpace)) {
      return 120 + Math.min(35, qNoSpace.length);
    }
  }

  // Multi-word fragment matching (handles forgotten/extra words in a lyric line)
  const rawTokens = Array.from(new Set(qNorm.split(' ').filter((t) => t.length >= 2)));
  if (rawTokens.length === 0) return 0;

  const meaningfulTokens = rawTokens.filter((t) => !INDONESIAN_STOPWORDS.has(t));
  const tokens = meaningfulTokens.length >= 1 ? meaningfulTokens : rawTokens;
  const allowPrefix = tokens.length === 1;

  let matched = 0;
  for (const token of tokens) {
    if (hasWordToken(hNorm, token, allowPrefix)) {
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

  if (matched < required) return 0;

  // Big bonus if the matched words actually appear on the SAME lyric line (like Google snippet ranking!)
  let sameLineBonus = 0;
  if (tokens.length >= 2 && haystack.includes('\n')) {
    const lines = haystack.split(/\r?\n/);
    for (const line of lines) {
      const ln = normalizeForSearch(line);
      if (!ln) continue;
      let lineHits = 0;
      for (const t of tokens) {
        if (hasWordToken(ln, t, false)) lineHits += 1;
      }
      if (lineHits >= required) {
        sameLineBonus = 30;
        break;
      }
    }
  }

  return 50 + sameLineBonus + Math.round((matched / tokens.length) * 35);
}

export interface HighlightPart {
  text: string;
  matched: boolean;
}

/**
 * Splits a lyric snippet into Google-style highlighted parts so matched words
 * render in crisp bold while surrounding words stay muted.
 */
export function highlightSnippetParts(snippet: string, query: string): HighlightPart[] {
  const qNorm = normalizeForSearch(query);
  if (!snippet || !qNorm) return [{ text: snippet, matched: false }];

  const rawTokens = Array.from(new Set(qNorm.split(' ').filter((t) => t.length >= 2)));
  const meaningful = rawTokens.filter((t) => !INDONESIAN_STOPWORDS.has(t));
  const queryTokens = meaningful.length >= 1 ? meaningful : rawTokens;
  if (queryTokens.length === 0) return [{ text: snippet, matched: false }];

  const allowPrefix = queryTokens.length === 1;
  const qNoSpace = toSpaceless(qNorm);
  const snippetNoSpace = toSpaceless(normalizeForSearch(snippet));
  const isSpacelessPhraseHit = qNoSpace.length >= 5 && snippetNoSpace.includes(qNoSpace);

  // Tokenize preserving whitespace and punctuation cleanly
  const chunks = snippet.split(/(\s+)/);
  const parts: HighlightPart[] = [];

  for (const chunk of chunks) {
    if (!chunk) continue;
    if (/^\s+$/.test(chunk)) {
      parts.push({ text: chunk, matched: false });
      continue;
    }

    // Check if this display word (including hyphenated Indonesian words like "Suka-suka-Mu") matches any query token
    const chunkNorm = normalizeForSearch(chunk);
    const chunkNoSpace = toSpaceless(chunkNorm);
    const subWords = chunk
      .toLowerCase()
      .replace(/['’`".,!?;:()[\]{}]/g, '')
      .split(/-+/)
      .filter(Boolean);

    let isMatch = false;
    if (isSpacelessPhraseHit && chunkNoSpace.length >= 3 && qNoSpace.includes(chunkNoSpace)) {
      isMatch = true;
    }
    if (!isMatch) {
      for (const qt of queryTokens) {
        const qtStem = qt.replace(/^([a-z]{3,})(ku|mu|nya)$/, '$1');
        if (
          hasWordToken(chunkNorm, qt, allowPrefix) ||
          subWords.some(
            (sw) =>
              sw === qt ||
              sw === qtStem ||
              sw === `${qt}ku` ||
              sw === `${qt}mu` ||
              sw === `${qt}nya` ||
              (allowPrefix && qt.length >= 4 && sw.startsWith(qt))
          )
        ) {
          isMatch = true;
          break;
        }
      }
    }

    parts.push({ text: chunk, matched: isMatch });
  }

  return parts;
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
  maxLength = 104
): string | null {
  const qNorm = normalizeForSearch(query);
  if (!qNorm || qNorm.length < 2 || !text) return null;

  const rawTokens = Array.from(new Set(qNorm.split(' ').filter((t) => t.length >= 2)));
  const meaningful = rawTokens.filter((t) => !INDONESIAN_STOPWORDS.has(t));
  const tokens = meaningful.length >= 1 ? meaningful : rawTokens;
  const allowPrefix = tokens.length === 1;

  const lines = text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !/^\[[^\]]+\]$/.test(l));

  let bestIdx = -1;
  let bestLine = '';
  let bestScore = 0;

  const qNoSpace = toSpaceless(qNorm);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNorm = normalizeForSearch(line);
    if (lineNorm.includes(qNorm) || (qNoSpace.length >= 5 && toSpaceless(lineNorm).includes(qNoSpace))) {
      bestIdx = i;
      bestLine = line;
      bestScore = 1000;
      break;
    }
    let hits = 0;
    for (const t of tokens) {
      if (hasWordToken(lineNorm, t, allowPrefix)) hits += 1;
    }
    if (hits > bestScore) {
      bestScore = hits;
      bestIdx = i;
      bestLine = line;
    }
  }

  // Check 2-line joined pairs in case user typed a fragment spanning two lines
  if (bestScore < 1000 && lines.length > 1) {
    for (let i = 0; i < lines.length - 1; i++) {
      const pair = `${lines[i]} — ${lines[i + 1]}`;
      const pairNorm = normalizeForSearch(pair);
      if (pairNorm.includes(qNorm) || (qNoSpace.length >= 5 && toSpaceless(pairNorm).includes(qNoSpace))) {
        bestLine = pair;
        bestScore = 999;
        break;
      }
    }
  }

  // If the best single line is short and there's a neighboring line, include it Google-style for context!
  if (bestIdx >= 0 && bestScore < 999 && bestLine.length < 44 && lines[bestIdx + 1]) {
    bestLine = `${bestLine} ${lines[bestIdx + 1]}`;
  }

  if (!bestLine || bestScore === 0) return null;

  if (bestLine.length <= maxLength) return bestLine;
  return `${bestLine.slice(0, maxLength - 1).trimEnd()}…`;
}
