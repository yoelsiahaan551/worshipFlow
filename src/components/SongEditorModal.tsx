'use client';

import React, { useMemo, useRef, useState } from 'react';
import { X, Save, Sparkles, Plus, Layers, ExternalLink } from 'lucide-react';
import { Song } from '@/types/worship';
import { getSectionBadgeClasses, parseLyricsToSlides } from '@/lib/lyricsParser';

interface SongEditorModalProps {
  song: Song | null; // null = create new song
  referenceUrl?: string;
  onSave: (song: Song) => void;
  onClose: () => void;
}

const SECTION_SNIPPETS = [
  { label: 'Bait', tag: '[Bait 1]\n' },
  { label: 'Reff', tag: '[Reff]\n' },
  { label: 'Pre-Chorus', tag: '[Pre-Chorus]\n' },
  { label: 'Bridge', tag: '[Bridge]\n' },
  { label: 'Outro', tag: '[Outro]\n' },
];

export const SongEditorModal: React.FC<SongEditorModalProps> = ({
  song,
  referenceUrl,
  onSave,
  onClose,
}) => {
  const initialTitle = song?.title || '';
  const initialArtist = song?.artist || '';
  const initialLyrics =
    song?.rawLyrics ||
    `[Bait 1]\nTulis atau tempel (paste) lirik lagu di sini...\n\n[Reff]\nPisahkan setiap slide dengan satu baris kosong.`;

  const [title, setTitle] = useState(initialTitle);
  const [artist, setArtist] = useState(initialArtist);
  const [language, setLanguage] = useState<'ID' | 'EN' | 'MIX'>(song?.language || 'ID');
  const [musicalKey, setMusicalKey] = useState(song?.musicalKey || '');
  const [category, setCategory] = useState(song?.category || 'Pujian & Penyembahan');
  const [rawLyrics, setRawLyrics] = useState(initialLyrics);
  const [error, setError] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const hasUnsavedChanges =
    title !== initialTitle || artist !== initialArtist || rawLyrics !== initialLyrics;

  const handleSafeClose = () => {
    if (hasUnsavedChanges) {
      if (
        !window.confirm('Ada perubahan lirik yang belum disimpan. Yakin ingin menutup tanpa menyimpan?')
      ) {
        return;
      }
    }
    onClose();
  };

  const previewSlides = useMemo(() => parseLyricsToSlides(rawLyrics), [rawLyrics]);

  const insertSectionTag = (tag: string) => {
    const el = textareaRef.current;
    if (!el) {
      setRawLyrics((prev) => `${prev.trim()}\n\n${tag}`);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const before = rawLyrics.slice(0, start);
    const after = rawLyrics.slice(end);
    const prefix = before.length > 0 && !before.endsWith('\n\n') ? '\n\n' : '';
    const updated = `${before}${prefix}${tag}${after}`;
    setRawLyrics(updated);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + prefix.length + tag.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Judul lagu tidak boleh kosong.');
      return;
    }
    if (!rawLyrics.trim()) {
      setError('Lirik lagu tidak boleh kosong.');
      return;
    }

    const saved: Song = {
      id: song?.id || `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: title.trim(),
      artist: artist.trim() || 'Tim Pujian',
      language,
      musicalKey: musicalKey.trim() || undefined,
      category: category.trim() || 'Pujian & Penyembahan',
      rawLyrics: rawLyrics.trim(),
      source: song?.source === 'builtin' ? 'builtin' : 'custom',
      updatedAt: Date.now(),
    };

    onSave(saved);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="flex flex-col w-full max-w-5xl max-h-[90vh] rounded-2xl border border-slate-200 dark:border-neutral-700/80 bg-white dark:bg-[#0a0a0a] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-neutral-800 px-6 py-4 bg-slate-50 dark:bg-[#0e0e0e]">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-500/15 border border-amber-300 dark:border-amber-500/30 text-amber-700 dark:text-amber-400">
              <Sparkles className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {song ? 'Edit Lirik Lagu' : 'Tambah Lagu Baru'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-neutral-400">
                Otomatis tersimpan di perangkat &amp; langsung memperbarui layar proyektor jika sedang tampil
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSafeClose}
            className="rounded-lg p-2 text-slate-500 dark:text-neutral-400 hover:bg-slate-200 dark:hover:bg-neutral-800 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-hidden flex flex-col lg:flex-row">
          {/* Left: Form & Raw Lyrics */}
          <div className="flex-1 flex flex-col gap-3.5 p-5 overflow-y-auto border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-neutral-800">
            {error && (
              <div className="rounded-lg border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 px-3.5 py-2 text-xs text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-400 mb-1">
                  Judul Lagu *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    setError('');
                  }}
                  placeholder="Contoh: Sbab Kau Besar"
                  className="w-full rounded-lg border border-slate-300 dark:border-neutral-700/80 bg-white dark:bg-neutral-900/90 px-3 py-2 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-neutral-500 focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-400 mb-1">
                  Penyanyi / Buku Kidung
                </label>
                <input
                  type="text"
                  value={artist}
                  onChange={(e) => setArtist(e.target.value)}
                  placeholder="Contoh: JPCC Worship / Kidung Jemaat"
                  className="w-full rounded-lg border border-slate-300 dark:border-neutral-700/80 bg-white dark:bg-neutral-900/90 px-3 py-2 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-neutral-500 focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-400 mb-1">
                  Bahasa
                </label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as 'ID' | 'EN' | 'MIX')}
                  className="w-full rounded-lg border border-slate-300 dark:border-neutral-700/80 bg-white dark:bg-neutral-900/90 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-amber-500 focus:outline-none"
                >
                  <option value="ID">Indonesia</option>
                  <option value="EN">English</option>
                  <option value="MIX">Campuran</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-400 mb-1">
                  Nada Dasar
                </label>
                <input
                  type="text"
                  value={musicalKey}
                  onChange={(e) => setMusicalKey(e.target.value)}
                  placeholder="C, D, G..."
                  className="w-full rounded-lg border border-slate-300 dark:border-neutral-700/80 bg-white dark:bg-neutral-900/90 px-3 py-2 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-neutral-500 focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-400 mb-1">
                  Kategori
                </label>
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Pujian & Penyembahan"
                  className="w-full rounded-lg border border-slate-300 dark:border-neutral-700/80 bg-white dark:bg-neutral-900/90 px-3 py-2 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-neutral-500 focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Quick Section Tag Buttons & External Source */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-slate-500 dark:text-neutral-400 mr-1">
                  Sisipkan Bagian:
                </span>
                {SECTION_SNIPPETS.map((snip) => (
                  <button
                    key={snip.label}
                    type="button"
                    onClick={() => insertSectionTag(snip.tag)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-neutral-700 bg-slate-100 dark:bg-neutral-800/80 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-neutral-200 hover:border-amber-500 hover:text-amber-700 dark:hover:text-amber-300 transition cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    {snip.label}
                  </button>
                ))}
              </div>
              {title.trim() && (
                <div className="flex items-center gap-1.5">
                  {(() => {
                    const hm = title.trim().match(/^(KJ|PKJ|NKB)\s*(\d+[a-z]?)/i);
                    const href =
                      referenceUrl || (hm ? `https://www.kidung.co/${hm[1].toUpperCase()}` : null);
                    if (!href) return null;
                    const label = hm ? `Buka ${hm[1].toUpperCase()} ${hm[2]}` : 'Buka Sumber';
                    return (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-md border border-emerald-400 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 transition"
                      >
                        <ExternalLink className="h-3 w-3" />
                        {label}
                      </a>
                    );
                  })()}
                  <a
                    href={`https://www.google.com/search?q=${encodeURIComponent(
                      `lirik lagu rohani ${title.trim()} ${artist.trim()}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border border-sky-400 dark:border-sky-500/40 bg-sky-50 dark:bg-sky-500/10 px-2.5 py-1 text-[11px] font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-500/20 transition"
                  >
                    <ExternalLink className="h-3 w-3" />
                    Cari di Google
                  </a>
                </div>
              )}
            </div>

            <div className="flex-1 flex flex-col min-h-[240px]">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-neutral-400 mb-1">
                Lirik Lagu (Pisahkan antar slide dengan 1 baris kosong)
              </label>
              <textarea
                ref={textareaRef}
                value={rawLyrics}
                onChange={(e) => {
                  setRawLyrics(e.target.value);
                  setError('');
                }}
                rows={12}
                className="flex-1 w-full rounded-xl border border-slate-300 dark:border-neutral-700/80 bg-slate-50 dark:bg-neutral-950/90 p-3.5 text-sm leading-relaxed text-slate-900 dark:text-neutral-100 font-mono placeholder-slate-400 dark:placeholder-neutral-600 focus:border-amber-500 focus:outline-none resize-none"
                placeholder="[Bait 1]&#10;Baris 1&#10;Baris 2&#10;&#10;[Reff]&#10;Baris 1&#10;Baris 2"
              />
            </div>

            {/* Footer Actions */}
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleSafeClose}
                className="rounded-lg border border-slate-300 dark:border-neutral-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 shadow-md shadow-amber-500/20 transition cursor-pointer"
              >
                <Save className="h-4 w-4" />
                Simpan Lagu ({previewSlides.length} Slide)
              </button>
            </div>
          </div>

          {/* Right: Live Auto-Parsed Slide Preview */}
          <div className="w-full lg:w-[340px] bg-slate-50 dark:bg-[#050505] p-4 overflow-y-auto flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-neutral-300">
                <Layers className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400" />
                Hasil Pembagian Slide
              </span>
              <span className="rounded-full bg-slate-200 dark:bg-neutral-800 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-neutral-300">
                {previewSlides.length} Slide
              </span>
            </div>

            {previewSlides.length === 0 ? (
              <div className="flex-1 flex items-center justify-center text-center text-xs text-slate-500 p-6">
                Ketik atau tempel lirik di sebelah kiri untuk melihat hasil slide otomatis.
              </div>
            ) : (
              <div className="space-y-2.5">
                {previewSlides.map((slide, i) => (
                  <div
                    key={slide.id}
                    className="rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-3 shadow-xs"
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span
                        className={`text-[11px] font-bold uppercase tracking-wide ${getSectionBadgeClasses(
                          slide.type
                        )}`}
                      >
                        {slide.label}
                      </span>
                      <span className="text-[10px] text-slate-400 dark:text-neutral-500">
                        Slide {i + 1}
                      </span>
                    </div>
                    <div className="text-xs text-slate-800 dark:text-neutral-200 leading-relaxed whitespace-pre-line">
                      {slide.lines.join('\n')}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
