import { SectionType, SlideSection } from '@/types/worship';

const SECTION_KEYWORDS =
  '(?:verse|bait|chorus|reff|refrain|pre-?chorus|bridge|jembatan|intro|outro|ending|coda|tag|interlude|bagian|reprise|vamp)';

// Matches either a standalone header "[Bait 1]" / "Reff:" OR an inline header "[Reff] KasihMu..."
const HEADER_LINE_REGEX = new RegExp(
  `^\\s*(?:\\[(${SECTION_KEYWORDS}[^\\]]*)\\]|(${SECTION_KEYWORDS}\\s*\\d*)\\s*:)(?:\\s+(.*))?$`,
  'i'
);

// Standalone header without colon like "Verse 1" or "Chorus" or "Reff"
const BARE_HEADER_REGEX = new RegExp(`^\\s*(${SECTION_KEYWORDS}(?:\\s*\\d*)?)\\s*$`, 'i');

// Bracketed metadata/instrumental tags to ignore ONLY if explicitly non-lyric markers
const PURE_INSTRUMENTAL_TAG = /^\s*\[(?:instrumental|musik|music|interlude|solo|intro\s*musik)\]\s*$/i;

function detectSectionType(label: string): SectionType {
  const lower = label.toLowerCase();
  if (lower.includes('pre-chorus') || lower.includes('pre chorus') || lower.includes('prechorus')) {
    return 'pre-chorus';
  }
  if (lower.includes('chorus') || lower.includes('reff') || lower.includes('refrain')) {
    return 'chorus';
  }
  if (lower.includes('bridge') || lower.includes('jembatan') || lower.includes('tag') || lower.includes('vamp')) {
    return 'bridge';
  }
  if (lower.includes('intro')) {
    return 'intro';
  }
  if (lower.includes('outro') || lower.includes('ending') || lower.includes('coda')) {
    return 'outro';
  }
  if (lower.includes('verse') || lower.includes('bait') || lower.includes('bagian')) {
    return 'verse';
  }
  return 'custom';
}

function parseHeaderLine(line: string): { label: string; remainder: string } | null {
  const m = line.match(HEADER_LINE_REGEX);
  if (m) {
    return {
      label: (m[1] || m[2] || '').trim(),
      remainder: (m[3] || '').trim(),
    };
  }
  const bare = line.match(BARE_HEADER_REGEX);
  if (bare) {
    return {
      label: bare[1].trim(),
      remainder: '',
    };
  }
  return null;
}

function chunkLines(lines: string[], maxLines = 4): string[][] {
  if (lines.length <= maxLines) return [lines];
  const chunks: string[][] = [];
  if (lines.length === 5) {
    return [lines.slice(0, 3), lines.slice(3)];
  }
  if (lines.length === 6) {
    return [lines.slice(0, 3), lines.slice(3)];
  }
  for (let i = 0; i < lines.length; i += maxLines) {
    const remaining = lines.length - i;
    if (remaining === 5) {
      chunks.push(lines.slice(i, i + 3));
      chunks.push(lines.slice(i + 3));
      break;
    }
    chunks.push(lines.slice(i, i + maxLines));
  }
  return chunks;
}

/**
 * Lossless worship lyrics parser:
 * - Splits cleanly on blank lines AND before inline section headers (e.g. [Reff], Verse 2)
 * - Keeps text written on the same line after a section tag (e.g. "[Reff] Haleluya")
 * - Never silently drops any sung lyric line, including parenthetical/bracketed lines
 */
export function parseLyricsToSlides(rawLyrics: string, maxLinesPerSlide = 4): SlideSection[] {
  const cleaned = rawLyrics.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!cleaned) return [];

  const allLines = cleaned.split('\n');
  const rawBlocks: { label: string; lines: string[] }[] = [];
  let currentBlock: { label: string; lines: string[] } | null = null;

  const flushBlock = () => {
    if (currentBlock && currentBlock.lines.length > 0) {
      rawBlocks.push(currentBlock);
    }
    currentBlock = null;
  };

  for (const originalLine of allLines) {
    const line = originalLine.trim();

    if (!line) {
      flushBlock();
      continue;
    }

    if (PURE_INSTRUMENTAL_TAG.test(line)) {
      continue;
    }

    const header = parseHeaderLine(line);
    if (header) {
      flushBlock();
      currentBlock = {
        label: header.label,
        lines: header.remainder ? [header.remainder] : [],
      };
      continue;
    }

    if (!currentBlock) {
      currentBlock = { label: '', lines: [] };
    }
    currentBlock.lines.push(line);
  }
  flushBlock();

  const slides: SlideSection[] = [];
  let autoCounter = 1;

  for (const block of rawBlocks) {
    if (block.lines.length === 0) continue;
    const label = block.label || `Slide ${autoCounter}`;
    const type = detectSectionType(label);
    const chunks = chunkLines(block.lines, maxLinesPerSlide);

    chunks.forEach((chunk, idx) => {
      const slideLabel = chunks.length > 1 ? `${label} (${idx + 1}/${chunks.length})` : label;
      slides.push({
        id: `slide-${slides.length}-${autoCounter}`,
        label: slideLabel,
        lines: chunk,
        type,
      });
    });

    autoCounter += 1;
  }

  return slides;
}

export function getSectionBadgeClasses(type: SectionType): string {
  switch (type) {
    case 'chorus':
      return 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40';
    case 'verse':
      return 'bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-500/20 dark:text-sky-300 dark:border-sky-500/40';
    case 'pre-chorus':
      return 'bg-violet-100 text-violet-800 border-violet-300 dark:bg-violet-500/20 dark:text-violet-300 dark:border-violet-500/40';
    case 'bridge':
      return 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-500/20 dark:text-rose-300 dark:border-rose-500/40';
    case 'intro':
    case 'outro':
      return 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/40';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-500/20 dark:text-slate-300 dark:border-slate-500/40';
  }
}

export function getSectionAccentBorder(type: SectionType): string {
  switch (type) {
    case 'chorus':
      return 'border-l-amber-500 dark:border-l-amber-400';
    case 'verse':
      return 'border-l-sky-500 dark:border-l-sky-400';
    case 'pre-chorus':
      return 'border-l-violet-500 dark:border-l-violet-400';
    case 'bridge':
      return 'border-l-rose-500 dark:border-l-rose-400';
    case 'intro':
    case 'outro':
      return 'border-l-emerald-500 dark:border-l-emerald-400';
    default:
      return 'border-l-slate-400';
  }
}
