'use client';

import React, { useState } from 'react';
import {
  X,
  Presentation,
  FileText,
  Printer,
  Package,
  Download,
  Loader2,
  ListMusic,
  Music,
  Library,
} from 'lucide-react';
import { AnnouncementSlide, Song } from '@/types/worship';
import {
  ExportFormat,
  ExportScope,
  exportSongsToPdfPrint,
  exportSongsToPptx,
  exportSongsToTxt,
  exportWorshellPackage,
} from '@/lib/exportUtils';

interface ExportModalProps {
  initialScope: ExportScope;
  songs: Song[];
  scheduleSongs: Song[];
  selectedSong: Song | null;
  scheduleIds: string[];
  announcements: AnnouncementSlide[];
  churchLabel: string;
  onSuccess: (message: string) => void;
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  initialScope,
  songs,
  scheduleSongs,
  selectedSong,
  scheduleIds,
  announcements,
  churchLabel,
  onSuccess,
  onClose,
}) => {
  const [scope, setScope] = useState<ExportScope>(
    initialScope === 'schedule' && scheduleSongs.length === 0 ? 'all' : initialScope
  );
  const [format, setFormat] = useState<ExportFormat>('pptx');
  const [exporting, setExporting] = useState(false);

  const targetSongs: Song[] =
    scope === 'schedule'
      ? scheduleSongs
      : scope === 'current'
      ? selectedSong
        ? [selectedSong]
        : []
      : songs;

  const handleRunExport = async () => {
    if (targetSongs.length === 0) return;
    setExporting(true);
    try {
      if (format === 'pptx') {
        const filename = await exportSongsToPptx(targetSongs, scope);
        onSuccess(`PowerPoint berhasil diunduh (${filename})`);
      } else if (format === 'pdf') {
        const opened = exportSongsToPdfPrint(targetSongs, scope, churchLabel);
        onSuccess(
          opened
            ? 'Jendela Cetak / Simpan PDF dibuka — pilih "Save as PDF" untuk menyimpan.'
            : 'File siap cetak (.html) berhasil diunduh.'
        );
      } else if (format === 'txt') {
        const filename = exportSongsToTxt(targetSongs, scope, churchLabel);
        onSuccess(`Teks lirik berhasil diunduh (${filename})`);
      } else {
        const filename = exportWorshellPackage(
          targetSongs,
          scheduleIds,
          scope,
          announcements,
          churchLabel
        );
        onSuccess(`Paket backup Worshell tersimpan (${filename})`);
      }
      onClose();
    } finally {
      setExporting(false);
    }
  };

  const formatOptions: {
    id: ExportFormat;
    title: string;
    ext: string;
    desc: string;
    icon: React.ReactNode;
    accent: string;
  }[] = [
    {
      id: 'pptx',
      title: 'PowerPoint',
      ext: '.pptx',
      desc: 'Langsung jadi slide presentasi 16:9 siap buka di PowerPoint / Google Slides.',
      icon: <Presentation className="h-5 w-5 text-amber-500" />,
      accent: 'border-amber-500/70 bg-amber-500/10',
    },
    {
      id: 'pdf',
      title: 'PDF / Siap Cetak',
      ext: '.pdf',
      desc: 'Lembar lirik & nada dasar rapi untuk WL, singer, pemusik, atau share WA.',
      icon: <Printer className="h-5 w-5 text-rose-500" />,
      accent: 'border-rose-500/70 bg-rose-500/10',
    },
    {
      id: 'txt',
      title: 'Teks Lirik',
      ext: '.txt',
      desc: 'Teks polos ringan, mudah dibaca di Notepad / HP dan gampang di-copy.',
      icon: <FileText className="h-5 w-5 text-emerald-500" />,
      accent: 'border-emerald-500/70 bg-emerald-500/10',
    },
    {
      id: 'worshell',
      title: 'Paket Backup Worshell',
      ext: '.worshell',
      desc: 'Cadangan utuh (lagu, jadwal, warta) untuk dipindahkan & diimpor ke laptop lain.',
      icon: <Package className="h-5 w-5 text-sky-500" />,
      accent: 'border-sky-500/70 bg-sky-500/10',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#0c0c0f] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-neutral-800 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Export &amp; Simpan Data
            </h2>
            <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
              Pilih data dan format file yang ingin Anda unduh — tidak harus JSON.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-neutral-800 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Step 1: Choose Scope */}
          <div className="space-y-2">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
              1. Data yang Diekspor
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                disabled={scheduleSongs.length === 0}
                onClick={() => setScope('schedule')}
                className={`flex items-center gap-2 rounded-xl border p-2.5 text-left transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  scope === 'schedule'
                    ? 'border-sky-500 bg-sky-50 dark:bg-sky-500/15 text-sky-900 dark:text-white'
                    : 'border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-neutral-900/70 text-slate-700 dark:text-neutral-300 hover:border-slate-300 dark:hover:border-neutral-700'
                }`}
              >
                <ListMusic className="h-4 w-4 text-emerald-500 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">Jadwal Ibadah</div>
                  <div className="text-[10.5px] text-slate-500 dark:text-neutral-400">
                    {scheduleSongs.length} lagu
                  </div>
                </div>
              </button>

              <button
                type="button"
                disabled={!selectedSong}
                onClick={() => setScope('current')}
                className={`flex items-center gap-2 rounded-xl border p-2.5 text-left transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  scope === 'current'
                    ? 'border-sky-500 bg-sky-50 dark:bg-sky-500/15 text-sky-900 dark:text-white'
                    : 'border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-neutral-900/70 text-slate-700 dark:text-neutral-300 hover:border-slate-300 dark:hover:border-neutral-700'
                }`}
              >
                <Music className="h-4 w-4 text-sky-500 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">Lagu Aktif</div>
                  <div className="text-[10.5px] text-slate-500 dark:text-neutral-400 truncate">
                    {selectedSong ? selectedSong.title : 'Belum dipilih'}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setScope('all')}
                className={`flex items-center gap-2 rounded-xl border p-2.5 text-left transition cursor-pointer ${
                  scope === 'all'
                    ? 'border-sky-500 bg-sky-50 dark:bg-sky-500/15 text-sky-900 dark:text-white'
                    : 'border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-neutral-900/70 text-slate-700 dark:text-neutral-300 hover:border-slate-300 dark:hover:border-neutral-700'
                }`}
              >
                <Library className="h-4 w-4 text-amber-500 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">Semua Lagu</div>
                  <div className="text-[10.5px] text-slate-500 dark:text-neutral-400">
                    {songs.length} lagu offline
                  </div>
                </div>
              </button>
            </div>
          </div>

          {/* Step 2: Choose File Format */}
          <div className="space-y-2">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
              2. Pilih Format File
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {formatOptions.map((opt) => {
                const active = format === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFormat(opt.id)}
                    className={`rounded-xl border p-3 text-left transition cursor-pointer flex items-start gap-3 ${
                      active
                        ? `${opt.accent} ring-1 ring-sky-400/30`
                        : 'border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#111115] hover:border-slate-300 dark:hover:border-neutral-700'
                    }`}
                  >
                    <div className="mt-0.5 shrink-0">{opt.icon}</div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          {opt.title}
                        </span>
                        <span className="rounded bg-slate-100 dark:bg-neutral-800 px-1.5 py-0.5 text-[10px] font-mono font-bold text-slate-600 dark:text-neutral-300">
                          {opt.ext}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-neutral-400 leading-snug mt-1">
                        {opt.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-[#09090c] flex items-center justify-between gap-3">
          <span className="text-[11px] text-slate-500 dark:text-neutral-400">
            Siap ekspor <strong className="text-slate-900 dark:text-white">{targetSongs.length} lagu</strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 dark:border-neutral-800 px-3.5 py-2 text-xs font-semibold text-slate-600 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={exporting || targetSongs.length === 0}
              onClick={() => void handleRunExport()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-45 px-4 py-2 text-xs font-bold text-white shadow-sm transition cursor-pointer"
            >
              {exporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span>
                {format === 'pdf'
                  ? 'Buka Cetak / Simpan PDF'
                  : `Unduh ${formatOptions.find((f) => f.id === format)?.ext}`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
