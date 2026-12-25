import JSZip from 'jszip';
import { PptDeck, PptSlide } from '@/types/worship';

/**
 * Downscale large images to Full HD (max 1920x1080) data URL so they stay crystal-clear
 * on church projectors while syncing smoothly across tabs without exceeding storage/channel limits.
 */
export async function compressImageBlobToDataUrl(
  blob: Blob,
  maxWidth = 1920,
  maxHeight = 1080,
  quality = 0.88
): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      try {
        let { width, height } = img;
        const scale = Math.min(1, maxWidth / Math.max(1, width), maxHeight / Math.max(1, height));
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const isPngLike = blob.type === 'image/png' || blob.type === 'image/webp';
        const outType = isPngLike && blob.size < 900_000 ? 'image/png' : 'image/jpeg';
        const dataUrl = canvas.toDataURL(outType, quality);
        URL.revokeObjectURL(objectUrl);
        resolve(dataUrl);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => reject(new Error('Gagal membaca gambar'));
      reader.readAsDataURL(blob);
    };
    img.src = objectUrl;
  });
}

function getSlideNumber(path: string): number {
  const m = path.match(/slide(\d+)\.xml$/i);
  return m ? parseInt(m[1], 10) : 0;
}

function resolveZipPath(baseDir: string, target: string): string {
  const cleaned = target.replace(/\\/g, '/');
  if (cleaned.startsWith('/')) return cleaned.slice(1);
  const parts = baseDir.split('/').filter(Boolean);
  for (const seg of cleaned.split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') parts.pop();
    else parts.push(seg);
  }
  return parts.join('/');
}

function getMimeFromFilename(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase() || '';
  if (ext === 'png') return 'image/png';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'gif') return 'image/gif';
  if (ext === 'svg') return 'image/svg+xml';
  return 'image/jpeg';
}

/**
 * 100% Client-Side PowerPoint (.pptx) parser.
 * Extracts slide titles, text paragraphs, and embedded slide images (including Canva-exported image slides).
 */
export async function parsePptxFile(file: File): Promise<PptDeck> {
  const zip = await JSZip.loadAsync(file);
  const slidePaths = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => getSlideNumber(a) - getSlideNumber(b));

  if (slidePaths.length === 0) {
    throw new Error('Tidak ditemukan slide di dalam file PPTX ini.');
  }

  const domParser = new DOMParser();
  const slides: PptSlide[] = [];

  for (let i = 0; i < slidePaths.length; i++) {
    const slidePath = slidePaths[i];
    const slideNum = getSlideNumber(slidePath) || i + 1;
    const xmlText = await zip.files[slidePath].async('string');
    const doc = domParser.parseFromString(xmlText, 'application/xml');

    // Extract text grouped by shape (<p:sp>) and paragraph (<a:p>)
    let title = '';
    const lines: string[] = [];

    const shapes = Array.from(doc.getElementsByTagNameNS('*', 'sp'));
    for (const sp of shapes) {
      const ph = sp.getElementsByTagNameNS('*', 'ph')[0];
      const phType = ph?.getAttribute('type')?.toLowerCase() || '';
      const isTitleShape = phType === 'title' || phType === 'ctrtitle' || phType === 'subtitle';

      const paragraphs = Array.from(sp.getElementsByTagNameNS('*', 'p'));
      for (const p of paragraphs) {
        const textNodes = Array.from(p.getElementsByTagNameNS('*', 't'));
        const lineText = textNodes
          .map((t) => t.textContent || '')
          .join('')
          .replace(/\s+/g, ' ')
          .trim();
        if (!lineText) continue;

        if (!title && (phType === 'title' || phType === 'ctrtitle')) {
          title = lineText;
        } else if (!title && isTitleShape) {
          title = lineText;
        } else {
          lines.push(lineText);
        }
      }
    }

    // Fallback: if no explicit title placeholder, promote the first short line as title if there are multiple lines
    if (!title && lines.length > 1 && lines[0].length <= 68) {
      title = lines.shift() || '';
    }

    // Extract largest embedded image on this slide (supports both Canva image-slides & PowerPoint visual slides)
    let imageUrl: string | undefined;
    const relsPath = slidePath.replace(
      /ppt\/slides\/(slide\d+\.xml)$/i,
      'ppt/slides/_rels/$1.rels'
    );
    const relsFile = zip.files[relsPath];
    if (relsFile) {
      try {
        const relsXml = await relsFile.async('string');
        const relsDoc = domParser.parseFromString(relsXml, 'application/xml');
        const relNodes = Array.from(relsDoc.getElementsByTagName('Relationship'));
        const imageTargets: string[] = [];

        for (const rel of relNodes) {
          const type = rel.getAttribute('Type') || '';
          const target = rel.getAttribute('Target') || '';
          if (type.endsWith('/image') && target && !target.startsWith('http')) {
            const resolved = resolveZipPath('ppt/slides', target);
            if (zip.files[resolved]) {
              imageTargets.push(resolved);
            }
          }
        }

        // Pick the largest raster image (most likely the main slide visual / Canva slide background)
        let bestPath = '';
        let bestBytes = 0;
        let bestBuf: ArrayBuffer | null = null;

        for (const imgPath of imageTargets) {
          const ext = imgPath.split('.').pop()?.toLowerCase() || '';
          if (!['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext)) continue;
          const buf = await zip.files[imgPath].async('arraybuffer');
          if (buf.byteLength > bestBytes) {
            bestBytes = buf.byteLength;
            bestPath = imgPath;
            bestBuf = buf;
          }
        }

        if (bestBuf && bestPath) {
          const mime = getMimeFromFilename(bestPath);
          const blob = new Blob([bestBuf], { type: mime });
          imageUrl = await compressImageBlobToDataUrl(blob, 1600, 900, 0.86);
        }
      } catch {
        // Ignore malformed rels
      }
    }

    slides.push({
      id: `ppt-slide-${slideNum}-${i}`,
      index: i,
      title: title || undefined,
      lines,
      imageUrl,
    });
  }

  const deckName = file.name.replace(/\.pptx$/i, '').replace(/[_-]+/g, ' ').trim() || 'Presentasi PPT';

  return {
    id: `ppt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: deckName,
    fileName: file.name,
    slides,
    createdAt: Date.now(),
  };
}
