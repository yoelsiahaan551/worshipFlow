export type BibleTestament = 'PL' | 'PB';

export type BibleTranslationId = 'TB' | 'NKJV' | 'NLT';

export interface BibleTranslationMeta {
  id: BibleTranslationId;
  label: string;
  fullName: string;
}

export const BIBLE_TRANSLATIONS: BibleTranslationMeta[] = [
  { id: 'TB', label: 'TB (Indonesia)', fullName: 'Terjemahan Baru' },
  { id: 'NKJV', label: 'NKJV (English)', fullName: 'New King James Version' },
  { id: 'NLT', label: 'NLT (English)', fullName: 'New Living Translation' },
];

export interface BibleBook {
  id: number; // 1..66 standard Bible book numbering (matches bolls.life)
  name: string; // Indonesian name (LAI TB)
  englishName: string;
  abbr: string;
  chapters: number;
  testament: BibleTestament;
  aliases: string[];
}

export const BIBLE_BOOKS: BibleBook[] = [
  // PERJANJIAN LAMA (1 - 39)
  { id: 1, name: 'Kejadian', englishName: 'Genesis', abbr: 'Kej', chapters: 50, testament: 'PL', aliases: ['kej', 'gen', 'genesis'] },
  { id: 2, name: 'Keluaran', englishName: 'Exodus', abbr: 'Kel', chapters: 40, testament: 'PL', aliases: ['kel', 'exo', 'exodus'] },
  { id: 3, name: 'Imamat', englishName: 'Leviticus', abbr: 'Im', chapters: 27, testament: 'PL', aliases: ['im', 'ima', 'lev', 'leviticus'] },
  { id: 4, name: 'Bilangan', englishName: 'Numbers', abbr: 'Bil', chapters: 36, testament: 'PL', aliases: ['bil', 'num', 'numbers'] },
  { id: 5, name: 'Ulangan', englishName: 'Deuteronomy', abbr: 'Ul', chapters: 34, testament: 'PL', aliases: ['ul', 'ula', 'deut', 'deuteronomy'] },
  { id: 6, name: 'Yosua', englishName: 'Joshua', abbr: 'Yos', chapters: 24, testament: 'PL', aliases: ['yos', 'josh', 'joshua'] },
  { id: 7, name: 'Hakim-hakim', englishName: 'Judges', abbr: 'Hak', chapters: 21, testament: 'PL', aliases: ['hak', 'hakim', 'judg', 'judges'] },
  { id: 8, name: 'Rut', englishName: 'Ruth', abbr: 'Rut', chapters: 4, testament: 'PL', aliases: ['rut', 'ruth'] },
  { id: 9, name: '1 Samuel', englishName: '1 Samuel', abbr: '1Sam', chapters: 31, testament: 'PL', aliases: ['1sam', '1 sam', '1samuel', 'i samuel'] },
  { id: 10, name: '2 Samuel', englishName: '2 Samuel', abbr: '2Sam', chapters: 24, testament: 'PL', aliases: ['2sam', '2 sam', '2samuel', 'ii samuel'] },
  { id: 11, name: '1 Raja-raja', englishName: '1 Kings', abbr: '1Raj', chapters: 22, testament: 'PL', aliases: ['1raj', '1 raj', '1raja', '1 raja', '1kings', '1 kings'] },
  { id: 12, name: '2 Raja-raja', englishName: '2 Kings', abbr: '2Raj', chapters: 25, testament: 'PL', aliases: ['2raj', '2 raj', '2raja', '2 raja', '2kings', '2 kings'] },
  { id: 13, name: '1 Tawarikh', englishName: '1 Chronicles', abbr: '1Taw', chapters: 29, testament: 'PL', aliases: ['1taw', '1 taw', '1tawarikh', '1chr', '1 chronicles'] },
  { id: 14, name: '2 Tawarikh', englishName: '2 Chronicles', abbr: '2Taw', chapters: 36, testament: 'PL', aliases: ['2taw', '2 taw', '2tawarikh', '2chr', '2 chronicles'] },
  { id: 15, name: 'Ezra', englishName: 'Ezra', abbr: 'Ezr', chapters: 10, testament: 'PL', aliases: ['ezr', 'ezra'] },
  { id: 16, name: 'Nehemia', englishName: 'Nehemiah', abbr: 'Neh', chapters: 13, testament: 'PL', aliases: ['neh', 'nehemiah'] },
  { id: 17, name: 'Ester', englishName: 'Esther', abbr: 'Est', chapters: 10, testament: 'PL', aliases: ['est', 'esther'] },
  { id: 18, name: 'Ayub', englishName: 'Job', abbr: 'Ayb', chapters: 42, testament: 'PL', aliases: ['ayb', 'ayu', 'ayub', 'job'] },
  { id: 19, name: 'Mazmur', englishName: 'Psalms', abbr: 'Mzm', chapters: 150, testament: 'PL', aliases: ['mzm', 'maz', 'mazmur', 'ps', 'psa', 'psalm', 'psalms'] },
  { id: 20, name: 'Amsal', englishName: 'Proverbs', abbr: 'Ams', chapters: 31, testament: 'PL', aliases: ['ams', 'amsal', 'prov', 'proverbs'] },
  { id: 21, name: 'Pengkhotbah', englishName: 'Ecclesiastes', abbr: 'Pkh', chapters: 12, testament: 'PL', aliases: ['pkh', 'pengkhotbah', 'eccl', 'ecclesiastes'] },
  { id: 22, name: 'Kidung Agung', englishName: 'Song of Solomon', abbr: 'Kid', chapters: 8, testament: 'PL', aliases: ['kid', 'kidung', 'song', 'sos'] },
  { id: 23, name: 'Yesaya', englishName: 'Isaiah', abbr: 'Yes', chapters: 66, testament: 'PL', aliases: ['yes', 'yesaya', 'isa', 'isaiah'] },
  { id: 24, name: 'Yeremia', englishName: 'Jeremiah', abbr: 'Yer', chapters: 52, testament: 'PL', aliases: ['yer', 'yeremia', 'jer', 'jeremiah'] },
  { id: 25, name: 'Ratapan', englishName: 'Lamentations', abbr: 'Rat', chapters: 5, testament: 'PL', aliases: ['rat', 'ratapan', 'lam', 'lamentations'] },
  { id: 26, name: 'Yehezkiel', englishName: 'Ezekiel', abbr: 'Yeh', chapters: 48, testament: 'PL', aliases: ['yeh', 'yehezkiel', 'ezek', 'ezekiel'] },
  { id: 27, name: 'Daniel', englishName: 'Daniel', abbr: 'Dan', chapters: 12, testament: 'PL', aliases: ['dan', 'daniel'] },
  { id: 28, name: 'Hosea', englishName: 'Hosea', abbr: 'Hos', chapters: 14, testament: 'PL', aliases: ['hos', 'hosea'] },
  { id: 29, name: 'Yoel', englishName: 'Joel', abbr: 'Yoe', chapters: 3, testament: 'PL', aliases: ['yoe', 'yoel', 'joel'] },
  { id: 30, name: 'Amos', englishName: 'Amos', abbr: 'Am', chapters: 9, testament: 'PL', aliases: ['am', 'amo', 'amos'] },
  { id: 31, name: 'Obaja', englishName: 'Obadiah', abbr: 'Ob', chapters: 1, testament: 'PL', aliases: ['ob', 'oba', 'obaja', 'obadiah'] },
  { id: 32, name: 'Yunus', englishName: 'Jonah', abbr: 'Yun', chapters: 4, testament: 'PL', aliases: ['yun', 'yunus', 'jon', 'jonah'] },
  { id: 33, name: 'Mikha', englishName: 'Micah', abbr: 'Mi', chapters: 7, testament: 'PL', aliases: ['mi', 'mik', 'mikha', 'mic', 'micah'] },
  { id: 34, name: 'Nahum', englishName: 'Nahum', abbr: 'Nah', chapters: 3, testament: 'PL', aliases: ['nah', 'nahum'] },
  { id: 35, name: 'Habakuk', englishName: 'Habakkuk', abbr: 'Hab', chapters: 3, testament: 'PL', aliases: ['hab', 'habakuk', 'habakkuk'] },
  { id: 36, name: 'Zefanya', englishName: 'Zephaniah', abbr: 'Zef', chapters: 3, testament: 'PL', aliases: ['zef', 'zefanya', 'zeph', 'zephaniah'] },
  { id: 37, name: 'Hagai', englishName: 'Haggai', abbr: 'Hag', chapters: 2, testament: 'PL', aliases: ['hag', 'hagai', 'haggai'] },
  { id: 38, name: 'Zakharia', englishName: 'Zechariah', abbr: 'Zak', chapters: 14, testament: 'PL', aliases: ['zak', 'zakharia', 'zech', 'zechariah'] },
  { id: 39, name: 'Maleakhi', englishName: 'Malachi', abbr: 'Mal', chapters: 4, testament: 'PL', aliases: ['mal', 'maleakhi', 'malachi'] },

  // PERJANJIAN BARU (40 - 66)
  { id: 40, name: 'Matius', englishName: 'Matthew', abbr: 'Mat', chapters: 28, testament: 'PB', aliases: ['mat', 'matius', 'matt', 'matthew'] },
  { id: 41, name: 'Markus', englishName: 'Mark', abbr: 'Mrk', chapters: 16, testament: 'PB', aliases: ['mrk', 'mar', 'markus', 'mark'] },
  { id: 42, name: 'Lukas', englishName: 'Luke', abbr: 'Luk', chapters: 24, testament: 'PB', aliases: ['luk', 'lukas', 'luke'] },
  { id: 43, name: 'Yohanes', englishName: 'John', abbr: 'Yoh', chapters: 21, testament: 'PB', aliases: ['yoh', 'yohanes', 'joh', 'john'] },
  { id: 44, name: 'Kisah Para Rasul', englishName: 'Acts', abbr: 'Kis', chapters: 28, testament: 'PB', aliases: ['kis', 'kisah', 'kpr', 'acts'] },
  { id: 45, name: 'Roma', englishName: 'Romans', abbr: 'Rm', chapters: 16, testament: 'PB', aliases: ['rm', 'rom', 'roma', 'romans'] },
  { id: 46, name: '1 Korintus', englishName: '1 Corinthians', abbr: '1Kor', chapters: 16, testament: 'PB', aliases: ['1kor', '1 kor', '1korintus', '1cor', '1 corinthians'] },
  { id: 47, name: '2 Korintus', englishName: '2 Corinthians', abbr: '2Kor', chapters: 13, testament: 'PB', aliases: ['2kor', '2 kor', '2korintus', '2cor', '2 corinthians'] },
  { id: 48, name: 'Galatia', englishName: 'Galatians', abbr: 'Gal', chapters: 6, testament: 'PB', aliases: ['gal', 'galatia', 'galatians'] },
  { id: 49, name: 'Efesus', englishName: 'Ephesians', abbr: 'Ef', chapters: 6, testament: 'PB', aliases: ['ef', 'efe', 'efesus', 'eph', 'ephesians'] },
  { id: 50, name: 'Filipi', englishName: 'Philippians', abbr: 'Flp', chapters: 4, testament: 'PB', aliases: ['flp', 'fil', 'filipi', 'phil', 'philippians'] },
  { id: 51, name: 'Kolose', englishName: 'Colossians', abbr: 'Kol', chapters: 4, testament: 'PB', aliases: ['kol', 'kolose', 'col', 'colossians'] },
  { id: 52, name: '1 Tesalonika', englishName: '1 Thessalonians', abbr: '1Tes', chapters: 5, testament: 'PB', aliases: ['1tes', '1 tes', '1tesalonika', '1thess'] },
  { id: 53, name: '2 Tesalonika', englishName: '2 Thessalonians', abbr: '2Tes', chapters: 3, testament: 'PB', aliases: ['2tes', '2 tes', '2tesalonika', '2thess'] },
  { id: 54, name: '1 Timotius', englishName: '1 Timothy', abbr: '1Tim', chapters: 6, testament: 'PB', aliases: ['1tim', '1 tim', '1timotius', '1 timothy'] },
  { id: 55, name: '2 Timotius', englishName: '2 Timothy', abbr: '2Tim', chapters: 4, testament: 'PB', aliases: ['2tim', '2 tim', '2timotius', '2 timothy'] },
  { id: 56, name: 'Titus', englishName: 'Titus', abbr: 'Tit', chapters: 3, testament: 'PB', aliases: ['tit', 'titus'] },
  { id: 57, name: 'Filemon', englishName: 'Philemon', abbr: 'Flm', chapters: 1, testament: 'PB', aliases: ['flm', 'filemon', 'phlm', 'philemon'] },
  { id: 58, name: 'Ibrani', englishName: 'Hebrews', abbr: 'Ibr', chapters: 13, testament: 'PB', aliases: ['ibr', 'ibrani', 'heb', 'hebrews'] },
  { id: 59, name: 'Yakobus', englishName: 'James', abbr: 'Yak', chapters: 5, testament: 'PB', aliases: ['yak', 'yakobus', 'jas', 'james'] },
  { id: 60, name: '1 Petrus', englishName: '1 Peter', abbr: '1Ptr', chapters: 5, testament: 'PB', aliases: ['1ptr', '1pet', '1 ptr', '1 pet', '1petrus', '1 peter'] },
  { id: 61, name: '2 Petrus', englishName: '2 Peter', abbr: '2Ptr', chapters: 3, testament: 'PB', aliases: ['2ptr', '2pet', '2 ptr', '2 pet', '2petrus', '2 peter'] },
  { id: 62, name: '1 Yohanes', englishName: '1 John', abbr: '1Yoh', chapters: 5, testament: 'PB', aliases: ['1yoh', '1 yoh', '1yohanes', '1joh', '1 john'] },
  { id: 63, name: '2 Yohanes', englishName: '2 John', abbr: '2Yoh', chapters: 1, testament: 'PB', aliases: ['2yoh', '2 yoh', '2yohanes', '2joh', '2 john'] },
  { id: 64, name: '3 Yohanes', englishName: '3 John', abbr: '3Yoh', chapters: 1, testament: 'PB', aliases: ['3yoh', '3 yoh', '3yohanes', '3joh', '3 john'] },
  { id: 65, name: 'Yudas', englishName: 'Jude', abbr: 'Yud', chapters: 1, testament: 'PB', aliases: ['yud', 'yudas', 'jude'] },
  { id: 66, name: 'Wahyu', englishName: 'Revelation', abbr: 'Why', chapters: 22, testament: 'PB', aliases: ['why', 'wah', 'wahyu', 'rev', 'revelation'] },
];

export function getBibleBookById(id: number): BibleBook | undefined {
  return BIBLE_BOOKS.find((b) => b.id === id);
}

export interface ParsedBibleReference {
  book: BibleBook;
  chapter: number;
  verseStart?: number;
  verseEnd?: number;
}

/**
 * Parses Indonesian & English Bible references like:
 * "Yoh 3:16", "Yohanes 3:16-18", "Mazmur 23", "1 Kor 13:4-7", "Filipi 4 13", "Rom 8:28"
 */
export function parseBibleReference(input: string): ParsedBibleReference | null {
  const cleaned = input.trim().replace(/\s+/g, ' ');
  if (cleaned.length < 2) return null;

  // Match: <book name> <chapter> (optional : or . or space <verseStart> (optional - <verseEnd>))
  const m = cleaned.match(/^([1-3]?\s*[a-zA-Z-]+(?:\s+[a-zA-Z-]+)*?)\s+(\d{1,3})(?:\s*[:., ]\s*(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?)?$/);
  if (!m) return null;

  const bookQuery = m[1].toLowerCase().replace(/\s+/g, ' ').trim();
  const bookCompact = bookQuery.replace(/\s+/g, '');
  const chapterNum = parseInt(m[2], 10);
  const verseStart = m[3] ? parseInt(m[3], 10) : undefined;
  const verseEnd = m[4] ? parseInt(m[4], 10) : undefined;

  if (Number.isNaN(chapterNum) || chapterNum < 1) return null;

  // Find matching book (exact alias/name first, then startsWith)
  const book =
    BIBLE_BOOKS.find(
      (b) =>
        b.name.toLowerCase() === bookQuery ||
        b.englishName.toLowerCase() === bookQuery ||
        b.abbr.toLowerCase() === bookCompact ||
        b.aliases.some((a) => a === bookQuery || a.replace(/\s+/g, '') === bookCompact)
    ) ||
    BIBLE_BOOKS.find(
      (b) =>
        b.name.toLowerCase().startsWith(bookQuery) ||
        b.englishName.toLowerCase().startsWith(bookQuery) ||
        b.name.toLowerCase().replace(/\s+/g, '').startsWith(bookCompact)
    );

  if (!book) return null;

  const safeChapter = Math.min(Math.max(1, chapterNum), book.chapters);
  return {
    book,
    chapter: safeChapter,
    verseStart,
    verseEnd: verseEnd && verseStart && verseEnd >= verseStart ? verseEnd : verseStart,
  };
}
