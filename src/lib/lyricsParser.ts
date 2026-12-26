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

function normalizeStanzaFingerprint(lines: string[]): string {
  return lines
    .join(' ')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function areStanzasSimilar(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.length >= 24 && b.length >= 24 && (a.includes(b) || b.includes(a))) return true;
  const wordsA = new Set(a.split(' ').filter((w) => w.length >= 2));
  const wordsB = new Set(b.split(' ').filter((w) => w.length >= 2));
  if (wordsA.size < 3 || wordsB.size < 3) return false;
  let shared = 0;
  for (const w of wordsA) {
    if (wordsB.has(w)) shared += 1;
  }
  const ratio = shared / Math.max(wordsA.size, wordsB.size);
  return ratio >= 0.72;
}

/**
 * Lossless worship lyrics parser:
 * - Splits cleanly on blank lines AND before inline section headers (e.g. [Reff], Verse 2)
 * - Keeps text written on the same line after a section tag (e.g. "[Reff] Haleluya")
 * - Smartly auto-detects Verse / Chorus (Reff) / Outro for unlabeled online songs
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

  // Smart auto-section inference when the song has unlabeled stanzas (e.g. fetched from LRCLIB)
  const hasAnyExplicitLabel = rawBlocks.some((b) => b.label.trim().length > 0);
  const inferredMeta: { label: string; type: SectionType }[] = [];

  if (!hasAnyExplicitLabel && rawBlocks.length > 1) {
    const fingerprints = rawBlocks.map((b) => normalizeStanzaFingerprint(b.lines));
    // Group similar stanzas into cluster IDs
    const clusterIds: number[] = [];
    const clusterRepresentatives: string[] = [];
    const clusterCounts: number[] = [];

    for (let i = 0; i < fingerprints.length; i++) {
      const fp = fingerprints[i];
      let matchedCluster = -1;
      for (let c = 0; c < clusterRepresentatives.length; c++) {
        if (areStanzasSimilar(fp, clusterRepresentatives[c])) {
          matchedCluster = c;
          break;
        }
      }
      if (matchedCluster === -1) {
        matchedCluster = clusterRepresentatives.length;
        clusterRepresentatives.push(fp);
        clusterCounts.push(1);
      } else {
        clusterCounts[matchedCluster] += 1;
      }
      clusterIds.push(matchedCluster);
    }

    // Identify which repeating clusters are Choruses (Reff)
    const repeatingClusters = clusterCounts
      .map((count, cId) => ({ cId, count, firstIdx: clusterIds.indexOf(cId) }))
      .filter((x) => x.count >= 2);

    const chorusClusterIds = new Set<number>();
    if (repeatingClusters.length === 1) {
      // Single repeating stanza -> definitely the Chorus / Reff!
      chorusClusterIds.add(repeatingClusters[0].cId);
    } else if (repeatingClusters.length >= 2) {
      // If block 0 is a repeating stanza AND there are later repeating stanzas,
      // treat block 0 as Verse 1 and the later repeating stanza(s) as Chorus/Reff
      for (const rc of repeatingClusters) {
        if (rc.firstIdx > 0) {
          chorusClusterIds.add(rc.cId);
        }
      }
      if (chorusClusterIds.size === 0) {
        chorusClusterIds.add(repeatingClusters[0].cId);
      }
    }

    const clusterAssignedLabel = new Map<number, { label: string; type: SectionType }>();
    let verseCounter = 0;
    let chorusCounter = 0;

    for (let i = 0; i < rawBlocks.length; i++) {
      const cId = clusterIds[i];
      const existing = clusterAssignedLabel.get(cId);
      if (existing) {
        inferredMeta.push(existing);
        continue;
      }

      if (chorusClusterIds.has(cId)) {
        chorusCounter += 1;
        const meta: { label: string; type: SectionType } = {
          label: chorusCounter === 1 ? 'Reff' : `Reff ${chorusCounter}`,
          type: 'chorus',
        };
        clusterAssignedLabel.set(cId, meta);
        inferredMeta.push(meta);
        continue;
      }

      // Very short final non-repeating stanza (1-2 lines) after a chorus -> Outro / Ending
      const isLast = i === rawBlocks.length - 1;
      const hadChorusBefore = inferredMeta.some((m) => m.type === 'chorus');
      if (isLast && hadChorusBefore && rawBlocks[i].lines.length <= 2) {
        const meta: { label: string; type: SectionType } = {
          label: 'Outro',
          type: 'outro',
        };
        clusterAssignedLabel.set(cId, meta);
        inferredMeta.push(meta);
        continue;
      }

      // Distinct stanza between two choruses near the second half -> Bridge
      const hasChorusAfter = rawBlocks
        .slice(i + 1)
        .some((_, offset) => chorusClusterIds.has(clusterIds[i + 1 + offset]));
      if (hadChorusBefore && hasChorusAfter && verseCounter >= 2) {
        const meta: { label: string; type: SectionType } = {
          label: 'Bridge',
          type: 'bridge',
        };
        clusterAssignedLabel.set(cId, meta);
        inferredMeta.push(meta);
        continue;
      }

      verseCounter += 1;
      const meta: { label: string; type: SectionType } = {
        label: `Bait ${verseCounter}`,
        type: 'verse',
      };
      clusterAssignedLabel.set(cId, meta);
      inferredMeta.push(meta);
    }
  }

  const slides: SlideSection[] = [];
  let autoCounter = 1;

  for (let bIdx = 0; bIdx < rawBlocks.length; bIdx++) {
    const block = rawBlocks[bIdx];
    if (block.lines.length === 0) continue;

    const inferred = inferredMeta[bIdx];
    const label = block.label || inferred?.label || `Bait ${autoCounter}`;
    const type = block.label ? detectSectionType(label) : inferred?.type || 'verse';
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

export interface SongSectionChip {
  id: string;
  code: string;
  label: string;
  type: SectionType;
  startIndex: number;
  endIndex: number;
}

function stripSlidePartSuffix(label: string): string {
  return label.replace(/\s*\(\d+\/\d+\)\s*$/, '').trim();
}

/**
 * Groups consecutive slides of the same section (e.g. "Bait 1 (1/2)" + "Bait 1 (2/2)")
 * into ONE clean jump chip per section — matching VanoWorship's V1 / C / C2 / B navigation bar
 * with zero duplicate codes like "V1 V1".
 */
export function buildSongSectionChips(slides: SlideSection[]): SongSectionChip[] {
  if (slides.length === 0) return [];

  // 1. Merge consecutive slides that share the same base section label (from multi-chunk splits)
  const groups: { baseLabel: string; type: SectionType; startIndex: number; endIndex: number }[] =
    [];

  for (let i = 0; i < slides.length; i++) {
    const slide = slides[i];
    const baseLabel = stripSlidePartSuffix(slide.label);
    const isPartContinuation = /\(\d+\/\d+\)\s*$/.test(slide.label);
    const prev = groups[groups.length - 1];

    if (
      prev &&
      prev.baseLabel.toLowerCase() === baseLabel.toLowerCase() &&
      prev.type === slide.type &&
      isPartContinuation
    ) {
      prev.endIndex = i;
    } else {
      groups.push({
        baseLabel,
        type: slide.type,
        startIndex: i,
        endIndex: i,
      });
    }
  }

  // 2. Keep unique sections (first occurrence of each distinct section label, like VanoWorship V1 | C | C2 | B)
  const seenBaseLabels = new Set<string>();
  const uniqueGroups: typeof groups = [];
  for (const g of groups) {
    const key = `${g.type}::${g.baseLabel.toLowerCase()}`;
    if (seenBaseLabels.has(key)) continue;
    seenBaseLabels.add(key);
    uniqueGroups.push(g);
  }

  // 3. Assign crisp short codes (V1, V2, C, C2, PC, B, IN, OUT)
  const typeCounts: Record<string, number> = {};
  return uniqueGroups.map((g, idx) => {
    const typeKey = g.type;
    typeCounts[typeKey] = (typeCounts[typeKey] || 0) + 1;
    const count = typeCounts[typeKey];

    let code = '';
    if (g.type === 'chorus') {
      code = count === 1 ? 'C' : `C${count}`;
    } else if (g.type === 'pre-chorus') {
      code = count === 1 ? 'PC' : `PC${count}`;
    } else if (g.type === 'bridge') {
      code = count === 1 ? 'B' : `B${count}`;
    } else if (g.type === 'intro') {
      code = count === 1 ? 'IN' : `IN${count}`;
    } else if (g.type === 'outro') {
      code = count === 1 ? 'OUT' : `OUT${count}`;
    } else {
      code = `V${count}`;
    }

    return {
      id: `sec-${idx}-${g.startIndex}`,
      code,
      label: g.baseLabel,
      type: g.type,
      startIndex: g.startIndex,
      endIndex: g.endIndex,
    };
  });
}

export function getSectionBadgeClasses(type: SectionType): string {
  switch (type) {
    case 'chorus':
      return 'text-amber-600 dark:text-amber-400';
    case 'verse':
      return 'text-sky-600 dark:text-sky-400';
    case 'pre-chorus':
      return 'text-violet-600 dark:text-violet-400';
    case 'bridge':
      return 'text-rose-600 dark:text-rose-400';
    case 'intro':
    case 'outro':
      return 'text-emerald-600 dark:text-emerald-400';
    default:
      return 'text-slate-500 dark:text-slate-400';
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
