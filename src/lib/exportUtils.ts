import JSZip from 'jszip';
import { AnnouncementSlide, Song } from '@/types/worship';
import { parseLyricsToSlides } from '@/lib/lyricsParser';

export type ExportScope = 'schedule' | 'current' | 'all';
export type ExportFormat = 'pptx' | 'pdf' | 'txt' | 'worshell';

export interface ExportOptions {
  scope: ExportScope;
  format: ExportFormat;
  songs: Song[];
  scheduleIds: string[];
  announcements?: AnnouncementSlide[];
  churchLabel?: string;
}

function xmlEscape(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function htmlEscape(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function buildDateStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

function sanitizeFileSlug(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 36) || 'worshell'
  );
}

/**
 * 1. Export clean human-readable TXT lyrics sheet (ideal for Notepad / WhatsApp).
 */
export function exportSongsToTxt(
  songs: Song[],
  scope: ExportScope,
  churchLabel = 'Worshell Multimedia'
): string {
  const dateStr = buildDateStamp();
  const headerTitle =
    scope === 'schedule'
      ? `JADWAL IBADAH — ${churchLabel.toUpperCase()} (${dateStr})`
      : scope === 'current' && songs[0]
      ? `${songs[0].title.toUpperCase()} — ${churchLabel}`
      : `PUSTAKA LAGU — ${churchLabel.toUpperCase()} (${dateStr})`;

  const blocks: string[] = [headerTitle, '='.repeat(Math.min(64, headerTitle.length)), ''];

  songs.forEach((song, idx) => {
    const numPrefix = songs.length > 1 ? `${idx + 1}. ` : '';
    const keyPart = song.musicalKey ? ` [Nada: ${song.musicalKey}]` : '';
    const artistPart = song.artist ? ` — ${song.artist}` : '';
    blocks.push(`${numPrefix}${song.title}${artistPart}${keyPart}`);
    blocks.push('-'.repeat(48));
    blocks.push(song.rawLyrics.replace(/\r\n/g, '\n').trim());
    blocks.push('');
    blocks.push('');
  });

  const baseName =
    scope === 'current' && songs[0]
      ? `worshell-${sanitizeFileSlug(songs[0].title)}-${dateStr}.txt`
      : scope === 'schedule'
      ? `worshell-jadwal-${dateStr}.txt`
      : `worshell-lirik-${dateStr}.txt`;

  const blob = new Blob([blocks.join('\n')], { type: 'text/plain;charset=utf-8' });
  triggerDownload(blob, baseName);
  return baseName;
}

/**
 * 2. Export printable PDF sheet (opens clean print preview -> Save as PDF or Print).
 */
export function exportSongsToPdfPrint(
  songs: Song[],
  scope: ExportScope,
  churchLabel = 'Worshell Multimedia'
): boolean {
  const dateStr = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const docTitle =
    scope === 'schedule'
      ? `Jadwal Ibadah — ${churchLabel}`
      : scope === 'current' && songs[0]
      ? `${songs[0].title} — ${churchLabel}`
      : `Kumpulan Lirik — ${churchLabel}`;

  const songsHtml = songs
    .map((song, idx) => {
      const slides = parseLyricsToSlides(song.rawLyrics);
      const slidesHtml = slides
        .map(
          (sl) => `
          <div class="verse-block">
            <div class="verse-label">${htmlEscape(sl.label)}</div>
            <div class="verse-lines">${sl.lines.map((l) => htmlEscape(l)).join('<br/>')}</div>
          </div>`
        )
        .join('');

      return `
        <article class="song-card">
          <div class="song-head">
            <h2>${songs.length > 1 ? `<span class="num">${idx + 1}.</span> ` : ''}${htmlEscape(song.title)}</h2>
            <div class="meta">
              ${song.artist ? `<span>${htmlEscape(song.artist)}</span>` : ''}
              ${song.musicalKey ? `<span class="key">Nada ${htmlEscape(song.musicalKey)}</span>` : ''}
            </div>
          </div>
          <div class="song-body">${slidesHtml}</div>
        </article>`;
    })
    .join('');

  const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>${htmlEscape(docTitle)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #0f172a;
      background: #ffffff;
      margin: 0;
      padding: 28px 36px;
      line-height: 1.55;
    }
    header {
      border-bottom: 2px solid #0ea5e9;
      padding-bottom: 12px;
      margin-bottom: 22px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 12px;
    }
    header h1 { margin: 0; font-size: 20px; color: #0f172a; }
    header p { margin: 2px 0 0; font-size: 12px; color: #64748b; }
    .badge {
      font-size: 11px;
      font-weight: 700;
      color: #0369a1;
      background: #e0f2fe;
      padding: 4px 10px;
      border-radius: 999px;
      white-space: nowrap;
    }
    .song-card {
      margin-bottom: 24px;
      page-break-inside: avoid;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 16px 18px;
    }
    .song-head {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 10px;
      border-bottom: 1px solid #f1f5f9;
      padding-bottom: 8px;
      margin-bottom: 12px;
    }
    .song-head h2 { margin: 0; font-size: 16px; color: #0f172a; }
    .num { color: #0284c7; }
    .meta { font-size: 12px; color: #64748b; display: flex; gap: 8px; align-items: center; }
    .key {
      font-weight: 700;
      color: #b45309;
      background: #fef3c7;
      padding: 2px 8px;
      border-radius: 6px;
    }
    .song-body {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px 20px;
    }
    .verse-block { break-inside: avoid; }
    .verse-label {
      font-size: 10px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #0284c7;
      margin-bottom: 3px;
    }
    .verse-lines { font-size: 13px; color: #1e293b; }
    @media print {
      body { padding: 10mm 12mm; }
      .song-card { border-color: #cbd5e1; }
    }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>${htmlEscape(docTitle)}</h1>
      <p>${htmlEscape(dateStr)} • ${songs.length} Lagu</p>
    </div>
    <span class="badge">Worshell Multimedia</span>
  </header>
  ${songsHtml}
  <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 180); };</script>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=960,height=780');
  if (!win) {
    // Fallback if popup blocked: download printable HTML file
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    triggerDownload(blob, `worshell-cetak-${buildDateStamp()}.html`);
    return false;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  return true;
}

/**
 * 3. Export Worshell Native Backup Package (.worshell) — can be imported back into Worshell 100% intact.
 */
export function exportWorshellPackage(
  songs: Song[],
  scheduleIds: string[],
  scope: ExportScope,
  announcements: AnnouncementSlide[] = [],
  churchLabel = 'Gereja Saya'
): string {
  const dateStr = buildDateStamp();
  const payload = {
    app: 'Worshell',
    formatVersion: 2,
    type: scope === 'schedule' ? 'worshell-schedule' : 'worshell-backup',
    churchLabel,
    exportedAt: new Date().toISOString(),
    scheduleIds: scope === 'current' ? songs.map((s) => s.id) : scheduleIds,
    songs,
    announcements: scope === 'all' ? announcements : [],
  };

  const filename =
    scope === 'current' && songs[0]
      ? `worshell-${sanitizeFileSlug(songs[0].title)}-${dateStr}.worshell`
      : scope === 'schedule'
      ? `worshell-jadwal-${dateStr}.worshell`
      : `worshell-backup-${dateStr}.worshell`;

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/octet-stream',
  });
  triggerDownload(blob, filename);
  return filename;
}

interface PptSlideSpec {
  songTitle: string;
  sectionLabel: string;
  lines: string[];
  isTitleCard?: boolean;
  subtitle?: string;
}

function buildSlideXml(spec: PptSlideSpec): string {
  if (spec.isTitleCard) {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:bg><p:bgPr><a:solidFill><a:srgbClr val="060B18"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="2" name="Title"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="914400" y="2100000"/><a:ext cx="10363200" cy="1800000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr>
        <p:txBody>
          <a:bodyPr wrap="square" anchor="ctr"/>
          <a:lstStyle/>
          <a:p>
            <a:pPr algn="ctr"/>
            <a:r><a:rPr lang="id-ID" sz="4400" b="1"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:latin typeface="Calibri"/></a:rPr><a:t>${xmlEscape(spec.songTitle)}</a:t></a:r>
          </a:p>
          ${
            spec.subtitle
              ? `<a:p><a:pPr algn="ctr" spcBef="1400"/><a:r><a:rPr lang="id-ID" sz="2200"><a:solidFill><a:srgbClr val="38BDF8"/></a:solidFill><a:latin typeface="Calibri"/></a:rPr><a:t>${xmlEscape(spec.subtitle)}</a:t></a:r></a:p>`
              : ''
          }
        </p:txBody>
      </p:sp>
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sld>`;
  }

  const lyricParagraphs = spec.lines
    .map(
      (line) => `<a:p>
            <a:pPr algn="ctr" lnSpc="125000"/>
            <a:r><a:rPr lang="id-ID" sz="3600" b="1"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:latin typeface="Calibri"/></a:rPr><a:t>${xmlEscape(line)}</a:t></a:r>
          </a:p>`
    )
    .join('');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:bg><p:bgPr><a:solidFill><a:srgbClr val="070C17"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="2" name="Lyrics"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="762000" y="950000"/><a:ext cx="10668000" cy="4800000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr>
        <p:txBody>
          <a:bodyPr wrap="square" anchor="ctr"/>
          <a:lstStyle/>
          ${lyricParagraphs}
        </p:txBody>
      </p:sp>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="3" name="Footer"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="600000" y="6150000"/><a:ext cx="10992000" cy="450000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr>
        <p:txBody>
          <a:bodyPr wrap="square" anchor="b"/>
          <a:lstStyle/>
          <a:p>
            <a:pPr algn="l"/>
            <a:r><a:rPr lang="id-ID" sz="1400"><a:solidFill><a:srgbClr val="94A3B8"/></a:solidFill><a:latin typeface="Calibri"/></a:rPr><a:t>${xmlEscape(`${spec.songTitle} • ${spec.sectionLabel}`)}</a:t></a:r>
          </a:p>
        </p:txBody>
      </p:sp>
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sld>`;
}

/**
 * 4. Export real Microsoft PowerPoint (.pptx) 16:9 widescreen presentation using JSZip (100% client-side!).
 */
export async function exportSongsToPptx(
  songs: Song[],
  scope: ExportScope
): Promise<string> {
  const slideSpecs: PptSlideSpec[] = [];

  for (const song of songs) {
    slideSpecs.push({
      songTitle: song.title,
      sectionLabel: 'Judul',
      lines: [],
      isTitleCard: true,
      subtitle: [song.artist, song.musicalKey ? `Nada ${song.musicalKey}` : '']
        .filter(Boolean)
        .join(' • '),
    });
    const parsed = parseLyricsToSlides(song.rawLyrics);
    for (const sl of parsed) {
      slideSpecs.push({
        songTitle: song.title,
        sectionLabel: sl.label,
        lines: sl.lines,
      });
    }
  }

  const zip = new JSZip();

  const slideOverrides = slideSpecs
    .map(
      (_, i) =>
        `  <Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`
    )
    .join('\n');

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  <Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
${slideOverrides}
</Types>`
  );

  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`
  );

  const presRels = [
    `  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>`,
    ...slideSpecs.map(
      (_, i) =>
        `  <Relationship Id="rId${i + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`
    ),
  ].join('\n');

  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${presRels}
</Relationships>`
  );

  const sldIdLst = slideSpecs
    .map((_, i) => `    <p:sldId id="${256 + i}" r:id="rId${i + 2}"/>`)
    .join('\n');

  zip.file(
    'ppt/presentation.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldMasterIdLst>
    <p:sldMasterId id="2147483648" r:id="rId1"/>
  </p:sldMasterIdLst>
  <p:sldIdLst>
${sldIdLst}
  </p:sldIdLst>
  <p:sldSz cx="12192000" cy="6858000"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`
  );

  zip.file(
    'ppt/slideMasters/_rels/slideMaster1.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>`
  );

  zip.file(
    'ppt/slideMasters/slideMaster1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr></p:spTree></p:cSld>
  <p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
  <p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>
</p:sldMaster>`
  );

  zip.file(
    'ppt/slideLayouts/_rels/slideLayout1.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>`
  );

  zip.file(
    'ppt/slideLayouts/slideLayout1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank" preserve="1">
  <p:cSld name="Blank"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr></p:spTree></p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sldLayout>`
  );

  zip.file(
    'ppt/theme/theme1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Worshell Dark">
  <a:themeElements>
    <a:clrScheme name="Worshell">
      <a:dk1><a:srgbClr val="000000"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1>
      <a:dk2><a:srgbClr val="0F172A"/></a:dk2><a:lt2><a:srgbClr val="F8FAFC"/></a:lt2>
      <a:accent1><a:srgbClr val="0EA5E9"/></a:accent1><a:accent2><a:srgbClr val="10B981"/></a:accent2>
      <a:accent3><a:srgbClr val="F59E0B"/></a:accent3><a:accent4><a:srgbClr val="8B5CF6"/></a:accent4>
      <a:accent5><a:srgbClr val="EC4899"/></a:accent5><a:accent6><a:srgbClr val="14B8A6"/></a:accent6>
      <a:hlink><a:srgbClr val="38BDF8"/></a:hlink><a:folHlink><a:srgbClr val="818CF8"/></a:folHlink>
    </a:clrScheme>
    <a:fontScheme name="Worshell">
      <a:majorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont>
      <a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont>
    </a:fontScheme>
    <a:fmtScheme name="Worshell"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme>
  </a:themeElements>
</a:theme>`
  );

  const slideRelXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>`;

  slideSpecs.forEach((spec, idx) => {
    zip.file(`ppt/slides/slide${idx + 1}.xml`, buildSlideXml(spec));
    zip.file(`ppt/slides/_rels/slide${idx + 1}.xml.rels`, slideRelXml);
  });

  const blob = await zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  });

  const dateStr = buildDateStamp();
  const filename =
    scope === 'current' && songs[0]
      ? `worshell-${sanitizeFileSlug(songs[0].title)}-${dateStr}.pptx`
      : scope === 'schedule'
      ? `worshell-jadwal-${dateStr}.pptx`
      : `worshell-presentasi-${dateStr}.pptx`;

  triggerDownload(blob, filename);
  return filename;
}
