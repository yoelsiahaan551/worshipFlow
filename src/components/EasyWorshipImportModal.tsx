'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  FileUp,
  FolderOpen,
  Loader2,
  Music,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { Song } from '@/types/worship';
import { parseEasyWorshipFiles } from '@/lib/easyWorshipParser';

interface EasyWorshipImportModalProps {
  existingSongTitles: Set<string>;
  isCloudSignedIn: boolean;
  onImportSongs: (songs: Song[]) => void;
  onClose: () => void;
}

const EW_PATHS = [
  {
    version: 'EasyWorship 6 / 7',
    filesHint: 'Pilih Songs.db + SongWords.db sekaligus (atau file jadwal .ewsx)',
    path: 'C:\\Users\\Public\\Documents\\Softouch\\Easyworship\\Default\\v6.1\\Databases\\Data',
  },
  {
    version: 'EasyWorship 2009',
    filesHint: 'Pilih Songs.DB + Songs.MB sekaligus (atau file jadwal .ews)',
    path: 'C:\\Users\\Public\\Documents\\Softouch\\EasyWorship\\Default\\Databases\\Data',
  },
];

export const EasyWorshipImportModal: React.FC<EasyWorshipImportModalProps> = ({
  existingSongTitles,
  isCloudSignedIn,
  onImportSongs,
  onClose,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [parsing, setParsing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [parsedSongs, setParsedSongs] = useState<Song[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [detectedFormats, setDetectedFormats] = useState<string[]>([]);
  const [selectedFileNames, setSelectedFileNames] = useState<string[]>([]);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [previewQuery, setPreviewQuery] = useState('');
  const [previewSongId, setPreviewSongId] = useState<string | null>(null);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const handleFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setParsing(true);
    setWarnings([]);
    setSelectedFileNames(files.map((f) => f.name));
    try {
      const result = await parseEasyWorshipFiles(files);
      setParsedSongs(result.songs);
      setWarnings(result.warnings);
      setDetectedFormats(result.detectedFormats);
      setPreviewSongId(result.songs[0]?.id ?? null);
    } catch (err) {
      setWarnings([
        `Gagal membaca file: ${err instanceof Error ? err.message : 'terjadi kesalahan tak terduga'}`,
      ]);
      setParsedSongs([]);
    } finally {
      setParsing(false);
    }
  };

  const { songsToImport, duplicateCount } = useMemo(() => {
    const seen = new Set<string>();
    const kept: Song[] = [];
    let dupes = 0;

    for (const song of parsedSongs) {
      const key = song.title.toLowerCase().trim();
      const isExisting = existingSongTitles.has(key) || seen.has(key);
      if (isExisting) {
        dupes++;
        if (skipDuplicates) continue;
      }
      seen.add(key);
      kept.push(song);
    }
    return { songsToImport: kept, duplicateCount: dupes };
  }, [parsedSongs, existingSongTitles, skipDuplicates]);

  const filteredPreviewSongs = useMemo(() => {
    const q = previewQuery.trim().toLowerCase();
    if (!q) return parsedSongs;
    return parsedSongs.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.artist.toLowerCase().includes(q) ||
        s.rawLyrics.toLowerCase().includes(q)
    );
  }, [parsedSongs, previewQuery]);

  const activePreviewSong = useMemo(() => {
    if (!previewSongId) return filteredPreviewSongs[0] || null;
    return parsedSongs.find((s) => s.id === previewSongId) || filteredPreviewSongs[0] || null;
  }, [parsedSongs, filteredPreviewSongs, previewSongId]);

  const copyPath = (p: string) => {
    void navigator.clipboard?.writeText(p);
    setCopiedPath(p);
    setTimeout(() => setCopiedPath((prev) => (prev === p ? null : prev)), 2000);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#0a0a0a] shadow-2xl overflow-hidden text-xs"
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 border-b border-slate-200 dark:border-neutral-800 px-4 py-3 bg-slate-50 dark:bg-[#0e0e0e]">
          <div className="flex items-center gap-2 min-w-0">
            <FileUp className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                Import Lagu dari EasyWorship
              </h2>
              <p className="text-[10.5px] text-slate-500 dark:text-neutral-400 truncate">
                Mendukung EasyWorship 6 / 7 (Songs.db + SongWords.db, .ewsx), EasyWorship 2009 (Songs.DB + Songs.MB, .ews), .rtf, .xml, &amp; .txt
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer shrink-0"
          >
            <X className="h-3.5 w-3.5" />
            Tutup
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
          {/* Hidden multi-file picker */}
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".db,.mb,.ewsx,.ews,.rtf,.xml,.txt,.lrc,.json,.sqlite,.sqlite3"
            className="hidden"
            onChange={(e) => {
              if (e.target.files) void handleFiles(e.target.files);
              e.target.value = '';
            }}
          />

          {/* Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (e.dataTransfer.files?.length) {
                void handleFiles(e.dataTransfer.files);
              }
            }}
            className={`rounded-xl border-2 border-dashed p-5 text-center transition ${
              isDragging
                ? 'border-sky-500 bg-sky-500/10'
                : 'border-slate-300 dark:border-neutral-800 bg-slate-50/70 dark:bg-neutral-950/60 hover:border-sky-500/60'
            }`}
          >
            {parsing ? (
              <div className="py-3 flex flex-col items-center gap-2">
                <Loader2 className="h-6 w-6 animate-spin text-sky-500" />
                <p className="text-xs font-semibold text-slate-800 dark:text-neutral-200">
                  Sedang membaca lagu dari file EasyWorship...
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2.5">
                <div className="h-9 w-9 rounded-full bg-sky-500/10 border border-sky-500/20 flex items-center justify-center">
                  <Upload className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                </div>
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    Seret file EasyWorship ke sini, atau klik tombol di bawah
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                    Bisa pilih 2 file sekaligus (<strong>Songs.db + SongWords.db</strong> atau{' '}
                    <strong>Songs.DB + Songs.MB</strong>) — diproses 100% langsung di perangkat Anda
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 px-4 py-2 text-xs font-semibold text-white transition cursor-pointer"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  Pilih File EasyWorship
                </button>
                {selectedFileNames.length > 0 && (
                  <p className="text-[10.5px] text-slate-500 dark:text-neutral-400">
                    File dipilih: <span className="font-mono">{selectedFileNames.join(', ')}</span>
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Warnings */}
          {warnings.length > 0 && (
            <div className="rounded-xl border border-rose-300 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 p-3 space-y-1">
              {warnings.map((w, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2 text-[11px] text-rose-700 dark:text-rose-300"
                >
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          )}

          {/* Parsed Songs Live Preview */}
          {parsedSongs.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-neutral-800 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-[#0e0e0e] px-3 py-2">
                <div className="flex items-center gap-2">
                  <Music className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {parsedSongs.length} lagu ditemukan
                  </span>
                  {detectedFormats.length > 0 && (
                    <span className="rounded-md bg-sky-500/10 border border-sky-500/20 px-1.5 py-0.5 text-[10px] font-medium text-sky-600 dark:text-sky-400">
                      {detectedFormats[0]}
                    </span>
                  )}
                </div>

                <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-neutral-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={skipDuplicates}
                    onChange={(e) => setSkipDuplicates(e.target.checked)}
                    className="rounded border-slate-300 dark:border-neutral-700 accent-sky-600"
                  />
                  Lewati judul yang sudah ada ({duplicateCount} duplikat)
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-neutral-800">
                {/* Left: Searchable song list */}
                <div className="flex flex-col h-60">
                  <div className="p-2 border-b border-slate-200 dark:border-neutral-800">
                    <div className="relative">
                      <Search className="h-3.5 w-3.5 text-slate-400 dark:text-neutral-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={previewQuery}
                        onChange={(e) => setPreviewQuery(e.target.value)}
                        placeholder="Cari judul lagu hasil baca..."
                        className="w-full rounded-md border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 pl-8 pr-2.5 py-1.5 text-[11px] text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-neutral-600 focus:border-sky-500 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-neutral-900">
                    {filteredPreviewSongs.slice(0, 250).map((song) => {
                      const isActive = activePreviewSong?.id === song.id;
                      const isDupe = existingSongTitles.has(song.title.toLowerCase().trim());
                      return (
                        <button
                          key={song.id}
                          type="button"
                          onClick={() => setPreviewSongId(song.id)}
                          className={`w-full px-3 py-2 text-left transition cursor-pointer flex items-center justify-between gap-2 ${
                            isActive
                              ? 'bg-sky-500/10 text-sky-700 dark:text-sky-300'
                              : 'hover:bg-slate-50 dark:hover:bg-neutral-900/70 text-slate-800 dark:text-neutral-200'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-[11.5px] font-semibold truncate">{song.title}</p>
                            <p className="text-[10px] text-slate-500 dark:text-neutral-500 truncate">
                              {song.artist}
                            </p>
                          </div>
                          {isDupe && (
                            <span className="shrink-0 rounded bg-slate-200 dark:bg-neutral-800 px-1.5 py-0.5 text-[9.5px] text-slate-600 dark:text-neutral-400">
                              Sudah ada
                            </span>
                          )}
                        </button>
                      );
                    })}
                    {filteredPreviewSongs.length > 250 && (
                      <p className="px-3 py-2 text-[10.5px] text-slate-500 dark:text-neutral-500 text-center">
                        +{filteredPreviewSongs.length - 250} lagu lainnya siap diimpor
                      </p>
                    )}
                  </div>
                </div>

                {/* Right: Selected song lyrics preview */}
                <div className="flex flex-col h-60 bg-slate-50/40 dark:bg-neutral-950/60">
                  {activePreviewSong ? (
                    <>
                      <div className="px-3 py-2 border-b border-slate-200 dark:border-neutral-800">
                        <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {activePreviewSong.title}
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-neutral-400 truncate">
                          {activePreviewSong.artist} • {activePreviewSong.language}
                        </p>
                      </div>
                      <pre className="flex-1 overflow-y-auto p-3 whitespace-pre-wrap font-sans text-[11px] leading-relaxed text-slate-700 dark:text-neutral-300">
                        {activePreviewSong.rawLyrics}
                      </pre>
                    </>
                  ) : (
                    <div className="flex-1 flex items-center justify-center text-slate-400 dark:text-neutral-600">
                      Pilih lagu di kiri untuk cek hasil liriknya
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Helpful Windows Folder Guide */}
          <div className="rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50/60 dark:bg-neutral-950/60 p-3 space-y-2.5">
            <p className="text-[11px] font-semibold text-slate-800 dark:text-neutral-200">
              Di mana letak file lagu EasyWorship di komputer gereja?
            </p>
            <div className="space-y-2">
              {EW_PATHS.map((item) => (
                <div
                  key={item.version}
                  className="rounded-lg border border-slate-200/80 dark:border-neutral-800 bg-white dark:bg-[#0d0d0d] px-3 py-2 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-900 dark:text-white">
                      {item.version}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyPath(item.path)}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 dark:border-neutral-700 px-2 py-0.5 text-[10px] font-medium text-sky-600 dark:text-sky-400 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                    >
                      {copiedPath === item.path ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-500" />
                          Tersalin
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Salin Alamat Folder
                        </>
                      )}
                    </button>
                  </div>
                  <p className="font-mono text-[10px] text-slate-500 dark:text-neutral-400 break-all">
                    {item.path}
                  </p>
                  <p className="text-[10.5px] text-slate-600 dark:text-neutral-400">
                    {item.filesHint}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-[#0e0e0e] px-4 py-3">
          <p className="text-[11px] text-slate-500 dark:text-neutral-400">
            {isCloudSignedIn
              ? 'Lagu yang diimpor otomatis tersinkron ke akun Worshell Cloud Anda.'
              : 'Masuk Worshell Cloud setelah impor agar semua lagu ikut tersimpan online.'}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={songsToImport.length === 0 || parsing}
              onClick={() => {
                onImportSongs(songsToImport);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 px-4 py-1.5 text-xs font-semibold text-white transition cursor-pointer disabled:opacity-50"
            >
              <Check className="h-3.5 w-3.5" />
              Impor {songsToImport.length > 0 ? `${songsToImport.length} Lagu` : 'Lagu'} ke Worshell
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
