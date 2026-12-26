import JSZip from 'jszip';
import { Song } from '@/types/worship';

export interface EasyWorshipParseResult {
  songs: Song[];
  warnings: string[];
  detectedFormats: string[];
}

interface SqlJsDatabase {
  exec(sql: string): { columns: string[]; values: unknown[][] }[];
  close(): void;
}

interface SqlJsStatic {
  Database: new (data?: Uint8Array) => SqlJsDatabase;
}

let sqlJsPromise: Promise<SqlJsStatic> | null = null;

async function getSqlJs(): Promise<SqlJsStatic> {
  if (!sqlJsPromise) {
    sqlJsPromise = (async () => {
      // Dynamically load browser-only sql.js build so Next.js static export never bundles Node fs/path
      const mod = await import('sql.js/dist/sql-wasm-browser.js');
      const initSqlJs = (mod.default || mod) as (cfg?: {
        locateFile?: (file: string) => string;
      }) => Promise<SqlJsStatic>;
      return initSqlJs({
        locateFile: () => '/sql-wasm.wasm',
      });
    })();
  }
  return sqlJsPromise;
}

// Windows-1252 high-byte decoding table (0x80..0x9F)
const WIN1252_MAP: Record<number, string> = {
  0x80: '\u20AC',
  0x82: '\u201A',
  0x83: '\u0192',
  0x84: '\u201E',
  0x85: '\u2026',
  0x86: '\u2020',
  0x87: '\u2021',
  0x88: '\u02C6',
  0x89: '\u2030',
  0x8a: '\u0160',
  0x8b: '\u2039',
  0x8c: '\u0152',
  0x8e: '\u017D',
  0x91: '\u2018',
  0x92: '\u2019',
  0x93: '\u201C',
  0x94: '\u201D',
  0x95: '\u2022',
  0x96: '\u2013',
  0x97: '\u2014',
  0x98: '\u02DC',
  0x99: '\u2122',
  0x9a: '\u0161',
  0x9b: '\u203A',
  0x9c: '\u0153',
  0x9e: '\u017E',
  0x9f: '\u0178',
};

function decodeWin1252Byte(byte: number): string {
  if (byte >= 0x80 && byte <= 0x9f && WIN1252_MAP[byte]) {
    return WIN1252_MAP[byte];
  }
  return String.fromCharCode(byte);
}

function decodeWin1252Bytes(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if (b === 0) break;
    out += decodeWin1252Byte(b);
  }
  return out;
}

const SKIP_RTF_DESTINATIONS = new Set([
  'fonttbl',
  'colortbl',
  'stylesheet',
  'info',
  'pict',
  'object',
  'header',
  'footer',
  'headerl',
  'headerr',
  'headerf',
  'footerl',
  'footerr',
  'footerf',
  'listtable',
  'listoverridetable',
  'revtbl',
  'rsidtbl',
  'generator',
  'mmathPr',
  'xmlnstbl',
  'fldinst',
  'sgridtbl',
  'themedata',
  'colorschememapping',
  'latentstyles',
  'datastore',
  'pnseclvl',
]);

/**
 * Convert EasyWorship RTF lyrics payload into clean, Worshell-ready multi-slide lyrics.
 */
export function rtfToCleanLyrics(input: string): string {
  if (!input) return '';
  const trimmed = input.trim();
  if (!trimmed) return '';

  // Not RTF: normalize line endings directly
  if (!trimmed.startsWith('{\\rtf') && !trimmed.includes('\\rtf1')) {
    return normalizeLyricsText(trimmed);
  }

  let output = '';
  const stack: { skip: boolean; uc: number }[] = [{ skip: false, uc: 1 }];
  let skipChars = 0;
  const len = trimmed.length;
  let i = 0;

  while (i < len) {
    const ch = trimmed[i];
    const current = stack[stack.length - 1] || { skip: false, uc: 1 };

    if (ch === '{') {
      stack.push({ skip: current.skip, uc: current.uc });
      i++;
      continue;
    }

    if (ch === '}') {
      if (stack.length > 1) stack.pop();
      i++;
      continue;
    }

    if (ch === '\r' || ch === '\n') {
      i++;
      continue;
    }

    if (ch === '\\') {
      i++;
      if (i >= len) break;
      const next = trimmed[i];

      // Ignorable destination group: {\*\...}
      if (next === '*') {
        if (stack.length > 0) {
          stack[stack.length - 1].skip = true;
        }
        i++;
        continue;
      }

      // Escaped literal characters
      if (next === '\\' || next === '{' || next === '}') {
        if (!current.skip) {
          if (skipChars > 0) {
            skipChars--;
          } else {
            output += next;
          }
        }
        i++;
        continue;
      }

      // Non-breaking space / hyphen / soft line break
      if (next === '~') {
        if (!current.skip) output += ' ';
        i++;
        continue;
      }
      if (next === '_') {
        if (!current.skip) output += '-';
        i++;
        continue;
      }
      if (next === '-') {
        i++;
        continue;
      }
      if (next === '\r' || next === '\n') {
        if (!current.skip) output += '\n';
        i++;
        continue;
      }

      // Hex escape \'xx
      if (next === "'") {
        const hex = trimmed.slice(i + 1, i + 3);
        const code = parseInt(hex, 16);
        i += 3;
        if (!current.skip && !Number.isNaN(code)) {
          if (skipChars > 0) {
            skipChars--;
          } else {
            output += decodeWin1252Byte(code);
          }
        }
        continue;
      }

      // Control word: [a-zA-Z]+ followed by optional signed integer and optional single space delimiter
      if (/[a-zA-Z]/.test(next)) {
        let word = '';
        while (i < len && /[a-zA-Z]/.test(trimmed[i])) {
          word += trimmed[i++];
        }
        let paramStr = '';
        if (i < len && (trimmed[i] === '-' || /[0-9]/.test(trimmed[i]))) {
          if (trimmed[i] === '-') {
            paramStr += trimmed[i++];
          }
          while (i < len && /[0-9]/.test(trimmed[i])) {
            paramStr += trimmed[i++];
          }
        }
        // Single space immediately after control word is a delimiter
        if (i < len && trimmed[i] === ' ') {
          i++;
        }

        if (SKIP_RTF_DESTINATIONS.has(word)) {
          stack[stack.length - 1].skip = true;
          continue;
        }

        if (word === 'uc' && paramStr) {
          const n = parseInt(paramStr, 10);
          if (!Number.isNaN(n) && n >= 0) {
            stack[stack.length - 1].uc = n;
          }
          continue;
        }

        if (current.skip) continue;

        if (word === 'u' && paramStr) {
          let codePoint = parseInt(paramStr, 10);
          if (!Number.isNaN(codePoint)) {
            if (codePoint < 0) codePoint += 65536;
            output += String.fromCharCode(codePoint);
            skipChars = current.uc;
          }
        } else if (word === 'par' || word === 'line') {
          output += '\n';
        } else if (word === 'page' || word === 'column') {
          output += '\n\n';
        } else if (word === 'tab') {
          output += ' ';
        } else if (word === 'lquote') {
          output += '\u2018';
        } else if (word === 'rquote') {
          output += '\u2019';
        } else if (word === 'ldblquote') {
          output += '\u201C';
        } else if (word === 'rdblquote') {
          output += '\u201D';
        } else if (word === 'endash') {
          output += '\u2013';
        } else if (word === 'emdash') {
          output += '\u2014';
        }
        continue;
      }

      i++;
      continue;
    }

    // Normal character
    if (!current.skip) {
      if (skipChars > 0) {
        skipChars--;
      } else {
        output += ch;
      }
    }
    i++;
  }

  return normalizeLyricsText(output);
}

const SECTION_HEADING_RE =
  /^(?:verse|bait|chorus|reff|refrain|pre-?chorus|bridge|jembatan|intro|outro|ending|tag|interlude|coda|koor)(?:\s+\d+[a-z]?)?:?$/i;

function normalizeLyricsText(raw: string): string {
  const lines = raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\u0000/g, '')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, '').trimStart());

  // Normalize standalone EasyWorship section headers (e.g. "Verse 1" -> "[Verse 1]")
  const formatted = lines.map((line) => {
    const clean = line.trim();
    if (!clean) return '';
    if (SECTION_HEADING_RE.test(clean)) {
      return `[${clean.replace(/:$/, '')}]`;
    }
    return clean;
  });

  return formatted
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function detectLanguage(title: string, lyrics: string): 'ID' | 'EN' {
  const sample = `${title} ${lyrics}`.toLowerCase();
  const idWords = [
    'tuhan',
    'yesus',
    'allah',
    'kasih',
    'hatiku',
    'ku',
    'yang',
    'engkau',
    'kudus',
    'sembah',
    'puji',
    'bapa',
    'hidupku',
    'selamanya',
    'raja',
  ];
  const enWords = [
    'lord',
    'jesus',
    'god',
    'praise',
    'worship',
    'holy',
    'grace',
    'heart',
    'forever',
    'your',
    'the',
    'you',
    'my',
    'we',
  ];

  let idScore = 0;
  let enScore = 0;
  for (const w of idWords) {
    if (new RegExp(`\\b${w}\\b`, 'i').test(sample)) idScore++;
  }
  for (const w of enWords) {
    if (new RegExp(`\\b${w}\\b`, 'i').test(sample)) enScore++;
  }
  return enScore > idScore + 1 ? 'EN' : 'ID';
}

function inferCategory(title: string, lyrics: string): string {
  const sample = `${title} ${lyrics}`.toLowerCase();
  if (/(natal|christmas|malam kudus|betlehem|palungan|silent night)/i.test(sample)) {
    return 'Natal';
  }
  if (/(paskah|salib|kalvari|kebangkitan|golgota|darah yesus)/i.test(sample)) {
    return 'Paskah';
  }
  return 'Pujian & Penyembahan';
}

function makeImportedSong(
  title: string,
  artist: string,
  rawLyrics: string,
  index: number,
  sourceTag = 'ew'
): Song | null {
  const cleanTitle = title.replace(/\s+/g, ' ').trim();
  const cleanLyrics = normalizeLyricsText(rawLyrics);
  if (!cleanTitle || cleanLyrics.length < 4) return null;

  const cleanArtist = (artist || '').replace(/\s+/g, ' ').trim() || 'EasyWorship';
  return {
    id: `${sourceTag}-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
    title: cleanTitle,
    artist: cleanArtist,
    language: detectLanguage(cleanTitle, cleanLyrics),
    category: inferCategory(cleanTitle, cleanLyrics),
    rawLyrics: cleanLyrics,
    source: 'custom',
    updatedAt: Date.now(),
  };
}

function isSqliteFile(bytes: Uint8Array): boolean {
  if (bytes.length < 16) return false;
  const header = String.fromCharCode(...bytes.slice(0, 15));
  return header === 'SQLite format 3';
}

function isZipFile(bytes: Uint8Array): boolean {
  return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
}

/**
 * Parse EasyWorship 6 / 7 SQLite database files (Songs.db + SongWords.db, or a combined .db).
 */
async function parseEasyWorship67Sqlite(
  sqliteFiles: { name: string; bytes: Uint8Array }[]
): Promise<{ songs: Song[]; warnings: string[] }> {
  const SQL = await getSqlJs();
  const warnings: string[] = [];
  const songsMeta = new Map<
    string,
    { id: string; title: string; author: string; uid?: string }
  >();
  const wordsBySongId = new Map<string, string>();
  const wordsByUid = new Map<string, string>();

  for (const file of sqliteFiles) {
    let db: SqlJsDatabase | null = null;
    try {
      db = new SQL.Database(file.bytes);
      const tablesRes = db.exec("SELECT name FROM sqlite_master WHERE type='table'");
      const tableNames = new Set(
        (tablesRes[0]?.values || []).map((row) => String(row[0] || '').toLowerCase())
      );

      if (tableNames.has('song')) {
        const colsRes = db.exec('PRAGMA table_info(song)');
        const cols = new Set(
          (colsRes[0]?.values || []).map((row) => String(row[1] || '').toLowerCase())
        );

        const selectParts = ['rowid'];
        if (cols.has('title')) selectParts.push('title');
        if (cols.has('author')) selectParts.push('author');
        if (cols.has('song_item_uid')) selectParts.push('song_item_uid');
        if (cols.has('words')) selectParts.push('words');

        const res = db.exec(`SELECT ${selectParts.join(', ')} FROM song`);
        if (res[0]) {
          const colIdx = Object.fromEntries(
            res[0].columns.map((c, idx) => [c.toLowerCase(), idx])
          );
          for (const row of res[0].values) {
            const id = String(row[colIdx['rowid']] ?? '');
            const title = String(row[colIdx['title']] ?? '').trim();
            const author =
              colIdx['author'] !== undefined ? String(row[colIdx['author']] ?? '').trim() : '';
            const uid =
              colIdx['song_item_uid'] !== undefined
                ? String(row[colIdx['song_item_uid']] ?? '').trim()
                : '';
            if (id && title) {
              songsMeta.set(id, { id, title, author, uid });
            }
            if (colIdx['words'] !== undefined) {
              const w = String(row[colIdx['words']] ?? '');
              if (id && w) wordsBySongId.set(id, w);
            }
          }
        }
      }

      if (tableNames.has('word')) {
        const colsRes = db.exec('PRAGMA table_info(word)');
        const cols = new Set(
          (colsRes[0]?.values || []).map((row) => String(row[1] || '').toLowerCase())
        );
        const idCol = cols.has('song_id') ? 'song_id' : 'rowid';
        const selectCols = [idCol, 'words'];
        if (cols.has('song_uid')) selectCols.push('song_uid');

        const res = db.exec(`SELECT ${selectCols.join(', ')} FROM word`);
        if (res[0]) {
          const colIdx = Object.fromEntries(
            res[0].columns.map((c, idx) => [c.toLowerCase(), idx])
          );
          for (const row of res[0].values) {
            const sid = String(row[colIdx[idCol]] ?? '');
            const wordsRaw = String(row[colIdx['words']] ?? '');
            if (sid && wordsRaw) {
              wordsBySongId.set(sid, wordsRaw);
            }
            if (colIdx['song_uid'] !== undefined) {
              const uid = String(row[colIdx['song_uid']] ?? '');
              if (uid && wordsRaw) wordsByUid.set(uid, wordsRaw);
            }
          }
        }
      }
    } catch (err) {
      warnings.push(
        `Gagal membaca SQLite "${file.name}": ${err instanceof Error ? err.message : 'format tidak dikenal'}`
      );
    } finally {
      try {
        db?.close();
      } catch {
        // Ignore
      }
    }
  }

  const parsedSongs: Song[] = [];

  if (songsMeta.size > 0 && wordsBySongId.size === 0 && wordsByUid.size === 0) {
    warnings.push(
      `Ditemukan ${songsMeta.size} judul di Songs.db, tetapi file SongWords.db belum ikut dipilih. Pilih kedua file (Songs.db DAN SongWords.db) sekaligus agar liriknya ikut terbaca.`
    );
    return { songs: [], warnings };
  }

  if (songsMeta.size === 0 && wordsBySongId.size > 0) {
    // Only SongWords.db uploaded — still recover songs by taking the first line as title!
    warnings.push(
      'Hanya SongWords.db yang dipilih (tanpa Songs.db). Judul lagu otomatis diambil dari baris pertama lirik — pilih Songs.db + SongWords.db sekaligus untuk judul & pencipta lengkap.'
    );
    let idx = 0;
    for (const [, rtf] of wordsBySongId.entries()) {
      const lyrics = rtfToCleanLyrics(rtf);
      const firstLine = lyrics
        .split('\n')
        .map((l) => l.trim())
        .find((l) => l.length > 2 && !l.startsWith('['));
      if (firstLine) {
        const song = makeImportedSong(firstLine.slice(0, 72), 'EasyWorship', lyrics, idx++, 'ew6');
        if (song) parsedSongs.push(song);
      }
    }
    return { songs: parsedSongs, warnings };
  }

  let idx = 0;
  for (const [id, meta] of songsMeta.entries()) {
    const rawRtf = wordsBySongId.get(id) || (meta.uid ? wordsByUid.get(meta.uid) : undefined);
    if (!rawRtf) continue;
    const lyrics = rtfToCleanLyrics(rawRtf);
    const song = makeImportedSong(meta.title, meta.author, lyrics, idx++, 'ew6');
    if (song) parsedSongs.push(song);
  }

  return { songs: parsedSongs, warnings };
}

/**
 * Extract embedded RTF blocks from binary EasyWorship 2009 .ews schedule or standalone .MB file.
 */
function extractRtfBlocksFromBinary(bytes: Uint8Array, sourceTag: string): Song[] {
  // Scan ASCII bytes for "{\rtf1"
  const songs: Song[] = [];
  const seenHashes = new Set<string>();
  const len = bytes.length;
  let i = 0;

  while (i < len - 6) {
    if (
      bytes[i] === 0x7b && // {
      bytes[i + 1] === 0x5c && // \
      bytes[i + 2] === 0x72 && // r
      bytes[i + 3] === 0x74 && // t
      bytes[i + 4] === 0x66 // f
    ) {
      let depth = 0;
      let end = i;
      const maxLen = Math.min(len, i + 120000);
      while (end < maxLen) {
        const b = bytes[end];
        if (b === 0x5c && end + 1 < maxLen) {
          end += 2;
          continue;
        }
        if (b === 0x7b) depth++;
        else if (b === 0x7d) {
          depth--;
          if (depth === 0) {
            end++;
            break;
          }
        }
        end++;
      }

      if (depth === 0 && end > i + 16) {
        const rawRtf = decodeWin1252Bytes(bytes.slice(i, end));
        const lyrics = rtfToCleanLyrics(rawRtf);
        const fingerprint = lyrics.slice(0, 120).toLowerCase();
        if (lyrics.length >= 12 && !seenHashes.has(fingerprint)) {
          seenHashes.add(fingerprint);
          const firstLine =
            lyrics
              .split('\n')
              .map((l) => l.trim())
              .find((l) => l.length > 2 && !l.startsWith('[')) || `Lagu ${songs.length + 1}`;
          const song = makeImportedSong(
            firstLine.slice(0, 72),
            'EasyWorship 2009',
            lyrics,
            songs.length,
            sourceTag
          );
          if (song) songs.push(song);
        }
        i = end;
        continue;
      }
    }
    i++;
  }

  return songs;
}

/**
 * Read a Paradox 7 .MB blob given the 10-byte blob descriptor from a .DB record.
 */
function readParadoxBlob(
  mbBytes: Uint8Array,
  descriptor: Uint8Array
): string {
  if (descriptor.length < 10) return '';
  const dv = new DataView(descriptor.buffer, descriptor.byteOffset, descriptor.byteLength);
  const offsetAndIndex = dv.getUint32(0, true);
  const blobSize = dv.getUint32(4, true);
  if (blobSize === 0 || blobSize > 500000) return '';

  const blockStart = offsetAndIndex & 0xffffff00;
  const subIndex = offsetAndIndex & 0xff;
  if (blockStart >= mbBytes.length) return '';

  const blockType = mbBytes[blockStart];

  // Type 2: Single blob block (9-byte header)
  if (blockType === 2 || subIndex === 0xff) {
    const start = blockStart + 9;
    const end = Math.min(mbBytes.length, start + blobSize);
    if (start >= end) return '';
    return decodeWin1252Bytes(mbBytes.slice(start, end));
  }

  // Type 3: Sub-allocated block (12-byte header + 64 x 5-byte pointer table)
  if (blockType === 3 && subIndex < 64) {
    const ptrPos = blockStart + 12 + subIndex * 5;
    if (ptrPos + 5 <= mbBytes.length) {
      const dataOffset = mbBytes[ptrPos] * 16;
      const dataStart = blockStart + dataOffset;
      const dataEnd = Math.min(mbBytes.length, dataStart + blobSize);
      if (dataStart < dataEnd) {
        return decodeWin1252Bytes(mbBytes.slice(dataStart, dataEnd));
      }
    }
  }

  return '';
}

/**
 * Parse EasyWorship 2009 Paradox database (Songs.DB + Songs.MB).
 */
function parseEasyWorship2009Paradox(
  dbBytes: Uint8Array,
  mbBytes: Uint8Array | null
): { songs: Song[]; warnings: string[] } {
  const warnings: string[] = [];
  if (dbBytes.length < 0x80) {
    return { songs: [], warnings: ['File Songs.DB terlalu kecil atau rusak.'] };
  }

  const dv = new DataView(dbBytes.buffer, dbBytes.byteOffset, dbBytes.byteLength);
  const recordSize = dv.getUint16(0x00, true);
  const headerSize = dv.getUint16(0x02, true);
  const maxTableSize = dbBytes[0x05];
  const numRecords = dv.getUint32(0x06, true);
  const numFields = dv.getUint16(0x21, true);

  if (
    recordSize === 0 ||
    headerSize < 0x80 ||
    headerSize >= dbBytes.length ||
    numFields === 0 ||
    numFields > 200 ||
    maxTableSize === 0
  ) {
    if (mbBytes) {
      const fallbackSongs = extractRtfBlocksFromBinary(mbBytes, 'ew2009');
      return {
        songs: fallbackSongs,
        warnings: [
          'Struktur header Songs.DB berbeda; lirik diekstrak langsung dari Songs.MB.',
        ],
      };
    }
    return { songs: [], warnings: ['Format file .DB tidak dikenali sebagai database EasyWorship.'] };
  }

  // Read field types & sizes at offset 0x78
  const fields: { type: number; size: number; offset: number; name: string }[] = [];
  let fieldOffset = 0;
  for (let f = 0; f < numFields; f++) {
    const type = dbBytes[0x78 + f * 2];
    const size = dbBytes[0x78 + f * 2 + 1];
    fields.push({ type, size, offset: fieldOffset, name: `field_${f}` });
    fieldOffset += size;
  }

  // Locate null-terminated field names inside header (after table name)
  // Scan header slice for known EasyWorship field names like "Title"
  const headerSlice = dbBytes.slice(0x78 + numFields * 2, headerSize);
  const headerAscii = decodeWin1252Bytes(
    new Uint8Array(headerSlice.map((b) => (b === 0 ? 0x0a : b)))
  );
  const tokens = headerAscii.split('\n').filter((t) => /^[A-Za-z][A-Za-z0-9 _-]{1,30}$/.test(t));
  const titleTokenIdx = tokens.findIndex((t) => t.toLowerCase() === 'title');
  if (titleTokenIdx >= 0) {
    // EasyWorship Songs.DB typically starts field list with RecID, Title, ...
    const startIdx = titleTokenIdx > 0 && /id|rec/i.test(tokens[titleTokenIdx - 1])
      ? titleTokenIdx - 1
      : titleTokenIdx;
    for (let f = 0; f < fields.length && startIdx + f < tokens.length; f++) {
      fields[f].name = tokens[startIdx + f];
    }
  }

  const titleField =
    fields.find((f) => f.name.toLowerCase() === 'title') ||
    fields.find((f) => f.type === 0x01 && f.size >= 40);
  const authorField = fields.find((f) => f.name.toLowerCase() === 'author');
  const wordsField =
    fields.find((f) => f.name.toLowerCase() === 'words') ||
    fields.find((f) => f.type === 0x0c || f.type === 0x0d);

  if (!mbBytes) {
    warnings.push(
      'File Songs.MB belum ikut dipilih. Untuk EasyWorship 2009, pilih kedua file (Songs.DB DAN Songs.MB) sekaligus agar lirik bisa dibaca.'
    );
    return { songs: [], warnings };
  }

  const blockSize = maxTableSize * 1024;
  const parsedSongs: Song[] = [];
  let blockPos = headerSize;
  let recordsRead = 0;

  while (blockPos + 6 <= dbBytes.length && recordsRead < numRecords) {
    const addDataSize = dv.getInt16(blockPos + 4, true);
    if (addDataSize >= 0) {
      const recCount = Math.floor(addDataSize / recordSize) + 1;
      for (let r = 0; r < recCount && recordsRead < numRecords; r++) {
        const recStart = blockPos + 6 + r * recordSize;
        if (recStart + recordSize > dbBytes.length) break;
        recordsRead++;

        const title = titleField
          ? decodeWin1252Bytes(
              dbBytes.slice(recStart + titleField.offset, recStart + titleField.offset + titleField.size)
            ).trim()
          : '';
        const author = authorField
          ? decodeWin1252Bytes(
              dbBytes.slice(recStart + authorField.offset, recStart + authorField.offset + authorField.size)
            ).trim()
          : '';

        let rawRtf = '';
        if (wordsField && wordsField.size >= 10) {
          const descOffset = recStart + wordsField.offset + wordsField.size - 10;
          const descriptor = dbBytes.slice(descOffset, descOffset + 10);
          rawRtf = readParadoxBlob(mbBytes, descriptor);
          // Fallback: some memos store inline prefix bytes before descriptor
          if (!rawRtf && wordsField.size > 10) {
            const inlineText = decodeWin1252Bytes(
              dbBytes.slice(recStart + wordsField.offset, descOffset)
            ).trim();
            if (inlineText.length > 10) rawRtf = inlineText;
          }
        }

        if (title && rawRtf) {
          const lyrics = rtfToCleanLyrics(rawRtf);
          const song = makeImportedSong(title, author, lyrics, parsedSongs.length, 'ew2009');
          if (song) parsedSongs.push(song);
        }
      }
    }
    blockPos += blockSize;
  }

  // Fallback: if Paradox field offsets didn't match, still salvage all RTF lyrics from Songs.MB!
  if (parsedSongs.length === 0 && mbBytes) {
    const salvaged = extractRtfBlocksFromBinary(mbBytes, 'ew2009');
    if (salvaged.length > 0) {
      warnings.push(
        `Berhasil mengekstrak ${salvaged.length} lagu langsung dari Songs.MB (judul diambil dari baris pertama lirik).`
      );
      return { songs: salvaged, warnings };
    }
  }

  return { songs: parsedSongs, warnings };
}

/**
 * Parse EasyWorship 6 / 7 .ewsx schedule ZIP archive.
 */
async function parseEwsxArchive(
  fileName: string,
  bytes: Uint8Array
): Promise<{ songs: Song[]; warnings: string[] }> {
  const warnings: string[] = [];
  try {
    const zip = await JSZip.loadAsync(bytes);
    const innerSqlite: { name: string; bytes: Uint8Array }[] = [];
    const directSongs: Song[] = [];

    for (const [entryPath, entry] of Object.entries(zip.files)) {
      if (entry.dir) continue;
      const lower = entryPath.toLowerCase();
      if (lower.endsWith('.db') || lower.endsWith('.sqlite') || lower.endsWith('.sqlite3')) {
        const data = await entry.async('uint8array');
        if (isSqliteFile(data)) {
          innerSqlite.push({ name: entryPath, bytes: data });
        }
      } else if (lower.endsWith('.rtf')) {
        const text = await entry.async('string');
        const lyrics = rtfToCleanLyrics(text);
        const title = entryPath.split('/').pop()?.replace(/\.rtf$/i, '') || 'Lagu EasyWorship';
        const song = makeImportedSong(title, 'EasyWorship', lyrics, directSongs.length, 'ewsx');
        if (song) directSongs.push(song);
      }
    }

    if (innerSqlite.length > 0) {
      const sqliteRes = await parseEasyWorship67Sqlite(innerSqlite);
      return {
        songs: [...sqliteRes.songs, ...directSongs],
        warnings: [...sqliteRes.warnings, ...warnings],
      };
    }

    if (directSongs.length > 0) {
      return { songs: directSongs, warnings };
    }

    warnings.push(`Tidak ditemukan lagu di dalam file jadwal "${fileName}".`);
    return { songs: [], warnings };
  } catch (err) {
    warnings.push(
      `Gagal membuka file .ewsx "${fileName}": ${err instanceof Error ? err.message : 'file rusak'}`
    );
    return { songs: [], warnings };
  }
}

/**
 * Parse OpenLyrics XML (.xml) format (common EasyWorship export format via OpenLP/SongSelect).
 */
function parseOpenLyricsXml(fileName: string, xmlText: string): Song[] {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlText, 'application/xml');
    const titleEl = doc.querySelector('title');
    const authorEl = doc.querySelector('author');
    const verseEls = Array.from(doc.querySelectorAll('verse'));
    if (verseEls.length === 0) return [];

    const blocks: string[] = [];
    for (const v of verseEls) {
      const nameAttr = (v.getAttribute('name') || '').trim();
      const label = nameAttr
        ? nameAttr
            .replace(/^v(\d+)/i, 'Verse $1')
            .replace(/^c(\d*)/i, (_, n) => (n ? `Chorus ${n}` : 'Chorus'))
            .replace(/^b(\d*)/i, (_, n) => (n ? `Bridge ${n}` : 'Bridge'))
        : '';
      const linesEls = Array.from(v.querySelectorAll('lines'));
      const verseText = (linesEls.length > 0 ? linesEls : [v])
        .map((el) => {
          // Convert <br/> tags inside <lines> into newlines
          const clone = el.cloneNode(true) as Element;
          clone.querySelectorAll('br').forEach((br) => br.replaceWith('\n'));
          return (clone.textContent || '').trim();
        })
        .filter(Boolean)
        .join('\n\n');
      if (verseText) {
        blocks.push(label ? `[${label}]\n${verseText}` : verseText);
      }
    }

    const title =
      (titleEl?.textContent || '').trim() || fileName.replace(/\.xml$/i, '').replace(/[_-]+/g, ' ');
    const author = (authorEl?.textContent || '').trim() || 'OpenLyrics Import';
    const song = makeImportedSong(title, author, blocks.join('\n\n'), 0, 'xml');
    return song ? [song] : [];
  } catch {
    return [];
  }
}

/**
 * Unified EasyWorship & multi-format worship library importer.
 * Accepts any combination of:
 * - EasyWorship 6/7: Songs.db + SongWords.db, or .ewsx schedule
 * - EasyWorship 2009: Songs.DB + Songs.MB, or .ews schedule
 * - Standalone .rtf, OpenLyrics .xml, .txt, .lrc, .json
 */
export async function parseEasyWorshipFiles(files: File[]): Promise<EasyWorshipParseResult> {
  const allSongs: Song[] = [];
  const warnings: string[] = [];
  const detectedFormats = new Set<string>();

  const sqliteGroup: { name: string; bytes: Uint8Array }[] = [];
  let paradoxDb: { name: string; bytes: Uint8Array } | null = null;
  let paradoxMb: { name: string; bytes: Uint8Array } | null = null;

  for (const file of files) {
    const lower = file.name.toLowerCase();
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);

    if (lower.endsWith('.ewsx') || (lower.endsWith('.zip') && isZipFile(bytes))) {
      detectedFormats.add('EasyWorship 6/7 Schedule (.ewsx)');
      const res = await parseEwsxArchive(file.name, bytes);
      allSongs.push(...res.songs);
      warnings.push(...res.warnings);
      continue;
    }

    if (lower.endsWith('.db') || lower.endsWith('.sqlite') || lower.endsWith('.sqlite3')) {
      if (isSqliteFile(bytes)) {
        detectedFormats.add('EasyWorship 6/7 Database (SQLite)');
        sqliteGroup.push({ name: file.name, bytes });
      } else {
        detectedFormats.add('EasyWorship 2009 Database (Paradox)');
        paradoxDb = { name: file.name, bytes };
      }
      continue;
    }

    if (lower.endsWith('.mb')) {
      detectedFormats.add('EasyWorship 2009 Lyrics (Songs.MB)');
      paradoxMb = { name: file.name, bytes };
      continue;
    }

    if (lower.endsWith('.ews')) {
      detectedFormats.add('EasyWorship 2009 Schedule (.ews)');
      const extracted = extractRtfBlocksFromBinary(bytes, 'ews');
      if (extracted.length > 0) {
        allSongs.push(...extracted);
      } else {
        warnings.push(`Tidak ditemukan lirik RTF di dalam "${file.name}".`);
      }
      continue;
    }

    if (lower.endsWith('.rtf')) {
      detectedFormats.add('Rich Text (.rtf)');
      const text = decodeWin1252Bytes(bytes);
      const lyrics = rtfToCleanLyrics(text);
      const title = file.name.replace(/\.rtf$/i, '').replace(/[_-]+/g, ' ').trim();
      const song = makeImportedSong(title, 'EasyWorship RTF', lyrics, allSongs.length, 'rtf');
      if (song) allSongs.push(song);
      continue;
    }

    if (lower.endsWith('.xml')) {
      detectedFormats.add('OpenLyrics (.xml)');
      const text = new TextDecoder('utf-8').decode(bytes);
      const parsed = parseOpenLyricsXml(file.name, text);
      allSongs.push(...parsed);
      continue;
    }

    if (lower.endsWith('.json') || lower.endsWith('.worshell')) {
      detectedFormats.add(
        lower.endsWith('.worshell') ? 'Paket Backup Worshell (.worshell)' : 'Worshell Backup (.json)'
      );
      try {
        const text = new TextDecoder('utf-8').decode(bytes);
        const parsed = JSON.parse(text);
        const arr: Song[] = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed?.songs)
          ? parsed.songs
          : [];
        for (const s of arr) {
          if (s?.title && s?.rawLyrics) {
            const song = makeImportedSong(s.title, s.artist || 'Import', s.rawLyrics, allSongs.length, 'json');
            if (song) allSongs.push(song);
          }
        }
      } catch {
        warnings.push(`File JSON "${file.name}" tidak valid.`);
      }
      continue;
    }

    if (lower.endsWith('.txt') || lower.endsWith('.lrc') || lower.endsWith('.md')) {
      detectedFormats.add('Teks Lirik (.txt)');
      const text = new TextDecoder('utf-8').decode(bytes);
      const cleaned = text.replace(/\[\d{1,2}:\d{2}(?:\.\d{1,3})?\]\s*/g, '').trim();
      const title = file.name.replace(/\.(txt|lrc|md)$/i, '').replace(/[_-]+/g, ' ').trim();
      const song = makeImportedSong(title, 'Import File', cleaned, allSongs.length, 'txt');
      if (song) allSongs.push(song);
      continue;
    }

    warnings.push(`Format file "${file.name}" belum didukung.`);
  }

  // Process EasyWorship 6/7 SQLite pair
  if (sqliteGroup.length > 0) {
    const res = await parseEasyWorship67Sqlite(sqliteGroup);
    allSongs.push(...res.songs);
    warnings.push(...res.warnings);
  }

  // Process EasyWorship 2009 Paradox DB + MB pair (or standalone MB)
  if (paradoxDb) {
    const res = parseEasyWorship2009Paradox(paradoxDb.bytes, paradoxMb?.bytes || null);
    allSongs.push(...res.songs);
    warnings.push(...res.warnings);
  } else if (paradoxMb) {
    const salvaged = extractRtfBlocksFromBinary(paradoxMb.bytes, 'ew2009');
    allSongs.push(...salvaged);
    warnings.push(
      'Hanya Songs.MB yang dipilih (tanpa Songs.DB). Judul otomatis diambil dari baris pertama lirik — pilih Songs.DB + Songs.MB sekaligus untuk judul asli.'
    );
  }

  return {
    songs: allSongs,
    warnings,
    detectedFormats: Array.from(detectedFormats),
  };
}
