/**
 * Church-Safe Content Moderation & Worship Relevance Filter for Worshell.
 * Blocks explicit/NSFW, anatomical vulgarity, profanity, gambling, drugs,
 * and non-worship secular garbage across search queries, online lyrics, and YouTube results.
 */

// Unambiguous explicit/NSFW/profanity stems (checked both with word boundaries and de-spaced/de-obfuscated text)
const STRICT_EXPLICIT_STEMS: string[] = [
  // Indonesian explicit / sexual / anatomical vulgarity
  'bokep',
  'bokeps',
  'porno',
  'pornografi',
  'ngentot',
  'entot',
  'ngewe',
  'ewean',
  'colmek',
  'coli',
  'onani',
  'masturbasi',
  'sange',
  'sangean',
  'mesum',
  'cabul',
  'bugil',
  'memek',
  'kontol',
  'pepek',
  'peler',
  'titit',
  'jembut',
  'toket',
  'tetek',
  'nenen',
  'pentil',
  'clitoris',
  'klitoris',
  'vagina',
  'penis',
  'orgasme',
  'ejakulasi',
  'sperma',
  'perkosa',
  'pemerkosaan',
  'sodomi',
  'pelacur',
  'lonte',
  'perek',
  'openbo',
  'simontok',
  'nekopoi',
  'bokepindo',
  'kamasutra',
  // Indonesian harsh profanity & regional slurs
  'bangsat',
  'bajingan',
  'brengsek',
  'kampret',
  'keparat',
  'jancok',
  'jancuk',
  'dancok',
  'goblok',
  'goblog',
  'tolol',
  'pukimak',
  'pantek',
  'panteq',
  'sundala',
  'telaso',
  'lanciau',
  'lancau',
  'cibai',
  'chibai',
  'kimak',
  'anjing',
  'anjir',
  'anjay',
  // Gambling / drugs inappropriate for church apps
  'judol',
  'slotgacor',
  'togel',
  'narkoba',
  'kokain',
  'heroin',
  'ekstasi',
  // English explicit / NSFW / profanity
  'porn',
  'pornhub',
  'xvideos',
  'xnxx',
  'redtube',
  'brazzers',
  'onlyfans',
  'chaturbate',
  'hentai',
  'ecchi',
  'doujin',
  'nsfw',
  'blowjob',
  'handjob',
  'boobjob',
  'deepthroat',
  'gangbang',
  'threesome',
  'bdsm',
  'fetish',
  'incest',
  'masturbate',
  'orgasm',
  'cumshot',
  'dildo',
  'vibrator',
  'boobs',
  'titties',
  'pussy',
  'dickhead',
  'motherfucker',
  'fucker',
  'fucking',
  'bullshit',
  'asshole',
  'bastard',
  'bitch',
  'slut',
  'whore',
  'prostitute',
  'stripper',
  'horny',
  'erotic',
  'erotis',
  'nigga',
  'nigger',
  'faggot',
  'satanic',
  'satanism',
];

// Short / ambiguous terms that MUST only match as whole words (prevents false positives like "masuk", "santai", "seksama", "passion", "tithe", "classic")
const WHOLE_WORD_BLOCKED: string[] = [
  'xxx',
  'jav',
  'psk',
  'vcs',
  'sex',
  'seks',
  'sexy',
  'seksi',
  'nude',
  'nudes',
  'naked',
  'telanjang',
  'payudara',
  'selangkangan',
  'kelamin',
  'kemaluan',
  'alat kelamin',
  'open bo',
  'fuck',
  'fuk',
  'fck',
  'shit',
  'cunt',
  'cock',
  'dick',
  'tits',
  'cum',
  'rape',
  'milf',
  'dilf',
  'slut',
  'wtf',
  'stfu',
  'asu',
  'tai',
  'taik',
  'cok',
  'puki',
  'bego',
  'judi',
  'ganja',
  'sabu',
  'miras',
  'mabuk',
  'slot gacor',
  'bunuh diri',
  'suicide',
  '666',
];

function normalizeLeetAndNoise(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    // Common leetspeak substitutions
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/7/g, 't')
    .replace(/@/g, 'a')
    .replace(/\$/g, 's')
    .replace(/!/g, 'i')
    // Collapse 3+ repeated letters ("bokeeppp" -> "bokep", "fuuuuck" -> "fuck")
    .replace(/([a-z])\1{2,}/g, '$1$1')
    .trim();
}

function collapseAllRepeats(input: string): string {
  return input.replace(/([a-z])\1+/g, '$1');
}

const WHOLE_WORD_REGEXES = WHOLE_WORD_BLOCKED.map(
  (term) => new RegExp(`(?:^|[^a-z0-9])${term.replace(/\s+/g, '\\s+')}(?:$|[^a-z0-9])`, 'i')
);

const STRICT_WORD_REGEXES = STRICT_EXPLICIT_STEMS.map(
  (term) => new RegExp(`(?:^|[^a-z0-9])${term}`, 'i')
);

/**
 * Returns true if text contains explicit, NSFW, vulgar, profane, or church-inappropriate content.
 */
export function containsInappropriateText(text: string): boolean {
  if (!text || text.trim().length < 2) return false;

  const rawLower = text.toLowerCase();
  const normalized = normalizeLeetAndNoise(text);
  const spacedClean = normalized.replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const singleLetterCollapsed = collapseAllRepeats(spacedClean);

  // 1. Check whole-word blocked list (safe against substrings like "seksama", "masuk", "santai")
  for (const rx of WHOLE_WORD_REGEXES) {
    if (rx.test(rawLower) || rx.test(spacedClean)) {
      return true;
    }
  }

  // 2. Check strict explicit stems on word starts
  for (const rx of STRICT_WORD_REGEXES) {
    if (rx.test(rawLower) || rx.test(spacedClean) || rx.test(singleLetterCollapsed)) {
      return true;
    }
  }

  // 3. Catch obfuscated spacing / symbols like "b.o.k.e.p", "b o k e p", "k-o-n-t-o-l", "p*rn"
  const compact = normalized.replace(/[^a-z]/g, '');
  const compactCollapsed = collapseAllRepeats(compact);
  if (compact.length >= 4) {
    for (const stem of STRICT_EXPLICIT_STEMS) {
      if (stem.length < 5) continue;
      if (compact.includes(stem) || compactCollapsed.includes(collapseAllRepeats(stem))) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Checks whether a user's search query should be blocked immediately before hitting online APIs.
 */
export function isBlockedSearchQuery(query: string): boolean {
  const trimmed = query.trim();
  if (trimmed.length < 2) return false;
  return containsInappropriateText(trimmed);
}

// Spiritual / Worship / Hymnal relevance signals so general pop/rap/punk songs from LRCLIB don't leak into church search
const CHURCH_RELEVANCE_ARTISTS = [
  'worship',
  'praise',
  'gospel',
  'choir',
  'rohani',
  'kidung',
  'gereja',
  'singers',
  'ministry',
  'ministries',
  'hillsong',
  'bethel',
  'elevation',
  'planetshakers',
  'maverick city',
  'jesus culture',
  'passion',
  'jpcc',
  'true worshippers',
  'gms',
  'ndc',
  'symphony worship',
  'giving my best',
  'gmb',
  'nikita',
  'sari simorangkir',
  'maria shandi',
  'sidney mohede',
  'melitha sidabutar',
  'franky sihombing',
  'jonathan prawira',
  'jeffry s. tjandra',
  'jacqlien celosse',
  'hosanna',
  'niko njotorahardjo',
  'welyar kauntu',
  'julita manik',
  'mike mohede',
  'edward chen',
  'gloria trio',
  'talenta',
  'regina pangkerego',
  'bezaliel',
  'chris tomlin',
  'matt redman',
  'sinach',
  'phil wickham',
  'brandon lake',
  'cory asbury',
  'darlene zschech',
  'michael w. smith',
  'don moen',
  'ron kenoly',
  'cece winans',
  'kirk franklin',
  'casting crowns',
  'mercyme',
  'lauren daigle',
  'tobymac',
  'for king',
  'kari jobe',
  'brooke ligertwood',
  'tasha cobbs',
  'maranatha',
  'hkbp',
  'gki',
  'gbi',
  'gpib',
  'gkj',
];

const CHURCH_RELEVANCE_WORDS = [
  // Indonesian & Regional Christian Worship
  'tuhan',
  'yesus',
  'kristus',
  'bapa',
  'allah',
  'haleluya',
  'hosana',
  'hosanna',
  'roh kudus',
  'anugerah',
  'anugrah',
  'salib',
  'sorga',
  'surga',
  'surgawi',
  'menyembah',
  'penyembahan',
  'pujian',
  'memuji',
  'mazmur',
  'gereja',
  'jemaat',
  'juruselamat',
  'juruslamat',
  'kudus',
  'mulia',
  'kemuliaan',
  'kasih karunia',
  'firman',
  'injil',
  'iman',
  'pengharapan',
  'berkat',
  'memberkati',
  'bersyukur',
  'syukur',
  'doa',
  'berdoa',
  'amin',
  'amen',
  'natal',
  'betlehem',
  'bethlehem',
  'paskah',
  'immanuel',
  'emmanuel',
  'elohim',
  'adonai',
  'yahweh',
  'jehovah',
  'khalik',
  'pencipta',
  'gembala',
  'domba',
  'anak domba',
  'raja segala raja',
  'tuhanku',
  'bapaku',
  'debata',
  'tuhanta',
  'gusti',
  'kidung',
  'nyanyian',
  'kemenangan',
  'keselamatan',
  'penebus',
  'menebus',
  'darah yesus',
  'ajaib',
  'mahabesar',
  'mahakuasa',
  'mahakudus',
  // English Christian Worship
  'jesus',
  'christ',
  'lord',
  'hallelujah',
  'alleluya',
  'savior',
  'saviour',
  'grace',
  'almighty',
  'holy',
  'worship',
  'praise',
  'heaven',
  'heavenly',
  'cross',
  'calvary',
  'golgotha',
  'redeemer',
  'messiah',
  'shepherd',
  'king of kings',
  'lamb of god',
  'glory',
  'blessing',
  'prayer',
  'christmas',
  'easter',
  'gospel',
  'psalm',
  'spirit',
  'father',
  'mercy',
  'faithful',
  'forevermore',
  'salvation',
  'resurrection',
];

const CHURCH_WORD_REGEXES = CHURCH_RELEVANCE_WORDS.map(
  (w) => new RegExp(`(?:^|[^a-z0-9])${w.replace(/\s+/g, '\\s+')}(?:$|[^a-z0-9])`, 'i')
);

/**
 * Validates that an online lyric result (from general databases like LRCLIB) is BOTH
 * 100% clean (zero profanity/NSFW/inappropriate words) AND relevant to Christian worship/hymns.
 */
export function isSafeWorshipOnlineResult(
  title: string,
  artist: string,
  rawLyrics: string,
  album?: string
): boolean {
  // Layer 1: Absolute zero-tolerance for explicit/profane/NSFW text in title, artist, album, or lyrics
  if (
    containsInappropriateText(title) ||
    containsInappropriateText(artist) ||
    (album && containsInappropriateText(album)) ||
    containsInappropriateText(rawLyrics)
  ) {
    return false;
  }

  // Layer 2: Require clear worship/hymnal/spiritual relevance so random secular pop/punk/rap tracks never appear
  const artistLower = artist.toLowerCase();
  const titleLower = title.toLowerCase();
  const combinedMeta = `${titleLower} ${artistLower} ${(album || '').toLowerCase()}`;

  if (CHURCH_RELEVANCE_ARTISTS.some((kw) => artistLower.includes(kw) || titleLower.includes(kw))) {
    return true;
  }

  if (CHURCH_WORD_REGEXES.some((rx) => rx.test(combinedMeta))) {
    return true;
  }

  // Check lyrics for at least 2 distinct spiritual/worship word matches (avoids accidental 1-word secular songs)
  const lyricsLower = rawLyrics.toLowerCase();
  let spiritualHits = 0;
  for (const rx of CHURCH_WORD_REGEXES) {
    if (rx.test(lyricsLower)) {
      spiritualHits += 1;
      if (spiritualHits >= 2) return true;
    }
  }

  return false;
}
