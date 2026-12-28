'use client';

import React, { useEffect } from 'react';
import { Download, X } from 'lucide-react';
import { AppLanguage } from '@/lib/i18n';
import { recordExeDownload } from '@/lib/supabaseCloud';

export const DESKTOP_EXE_DOWNLOAD_URL =
  'https://github.com/yoelsiahaan551/worshipFlow/releases/latest/download/Worshell-Setup-1.0.0.exe';

interface InstallExeConfirmModalProps {
  lang: AppLanguage;
  onClose: () => void;
  onConfirmDownload?: () => void;
}

export const InstallExeConfirmModal: React.FC<InstallExeConfirmModalProps> = ({
  lang,
  onClose,
  onConfirmDownload,
}) => {
  const isEn = lang === 'en';

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleConfirm = () => {
    const source =
      typeof window !== 'undefined' && window.location.pathname.startsWith('/studio')
        ? 'studio'
        : 'landing';
    void recordExeDownload(source, '1.0.0');

    const link = document.createElement('a');
    link.href = DESKTOP_EXE_DOWNLOAD_URL;
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();
    onConfirmDownload?.();
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-exe-confirm-title"
      onClick={onClose}
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl border border-white/[0.12] bg-[#0e0f13] p-6 text-neutral-100 shadow-2xl shadow-black/80"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-sky-400">
              Worshell Desktop · Windows
            </p>
            <h3
              id="install-exe-confirm-title"
              className="mt-1.5 text-lg font-semibold tracking-tight text-white"
            >
              {isEn ? 'Download Worshell (.exe)?' : 'Yakin ingin mengunduh Worshell (.exe)?'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'Tutup'}
            className="rounded-md p-1 text-neutral-400 hover:bg-white/[0.08] hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-[13.5px] leading-relaxed text-neutral-300">
          {isEn
            ? 'You are about to download the official Worshell Multimedia installer for Windows 10 / 11 (64-bit). Ready to use offline immediately — no account or login required.'
            : 'Anda akan mengunduh installer resmi Worshell Multimedia untuk Windows 10 / 11 (64-bit). Langsung bisa dipakai offline tanpa perlu login atau membuat akun Cloud.'}
        </p>

        <div className="mt-4 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3.5 py-3 space-y-1.5 text-[12px]">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-neutral-500">{isEn ? 'FILE' : 'BERKAS'}</span>
            <span className="font-mono text-neutral-200">Worshell-Setup-1.0.0.exe</span>
          </div>
          <p className="text-neutral-400 leading-relaxed pt-1 border-t border-white/[0.06]">
            {isEn
              ? 'After downloading, open the file to install. If Windows SmartScreen appears, select More info → Run anyway.'
              : 'Setelah selesai diunduh, buka file tersebut untuk memasang. Jika muncul peringatan SmartScreen Windows, klik More info → Run anyway.'}
          </p>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-white/[0.14] hover:border-white/30 px-4 py-2 text-[13px] font-medium text-neutral-300 hover:text-white transition-colors cursor-pointer"
          >
            {isEn ? 'Cancel' : 'Batal'}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="inline-flex items-center gap-2 rounded-md bg-white hover:bg-neutral-200 px-4 py-2 text-[13px] font-semibold text-black transition-colors cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{isEn ? 'Yes, Download Now' : 'Ya, Unduh Sekarang'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
