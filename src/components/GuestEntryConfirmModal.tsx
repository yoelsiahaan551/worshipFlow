'use client';

import React, { useEffect } from 'react';
import { ArrowRight, CheckCircle2, Loader2, Monitor, X } from 'lucide-react';
import { AppLanguage } from '@/lib/i18n';

interface GuestEntryConfirmModalProps {
  lang?: AppLanguage;
  loading?: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export const GuestEntryConfirmModal: React.FC<GuestEntryConfirmModalProps> = ({
  lang = 'id',
  loading = false,
  onClose,
  onConfirm,
}) => {
  const isEn = lang === 'en';

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [loading, onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="guest-entry-confirm-title"
      onClick={() => {
        if (!loading) onClose();
      }}
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl border border-white/[0.12] bg-[#0e0f13] p-6 text-neutral-100 shadow-2xl shadow-black/80"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-sky-400">
              {isEn ? 'Worshell Studio · Guest Mode' : 'Worshell Studio · Tanpa Akun'}
            </p>
            <h3
              id="guest-entry-confirm-title"
              className="mt-1.5 text-lg font-semibold tracking-tight text-white"
            >
              {isEn ? 'Ready to enter Worshell Studio?' : 'Siap masuk ke Worshell Studio?'}
            </h3>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'Tutup'}
            className="rounded-md p-1 text-neutral-400 hover:bg-white/[0.08] hover:text-white disabled:opacity-40 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-[13.5px] leading-relaxed text-neutral-300">
          {isEn
            ? 'Right after this confirmation, the Studio will load and open directly — ready to project worship lyrics, all 66 Bible books, schedules, and dual-screen displays.'
            : 'Setelah konfirmasi ini, Studio akan langsung dimuat dan terbuka penuh — siap digunakan untuk menayangkan lirik pujian, Alkitab 66 kitab, jadwal ibadah, dan layar proyektor.'}
        </p>

        <div className="mt-4 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3.5 py-3 space-y-2.5 text-[12px]">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="h-4 w-4 text-sky-400 shrink-0 mt-0.5" />
            <p className="text-neutral-300 leading-relaxed">
              {isEn
                ? 'Full Studio access immediately without signing in, and works 100% offline.'
                : 'Akses penuh seluruh fitur Studio langsung tanpa login dan tetap berjalan 100% offline.'}
            </p>
          </div>
          <div className="flex items-start gap-2.5 pt-2 border-t border-white/[0.06]">
            <Monitor className="h-4 w-4 text-neutral-400 shrink-0 mt-0.5" />
            <p className="text-neutral-400 leading-relaxed">
              {isEn
                ? 'Songs & schedules are saved locally on this device. You can still sign in to Cloud anytime inside the Studio.'
                : 'Lagu & jadwal tersimpan otomatis di browser perangkat ini. Anda tetap bisa login akun Cloud kapan saja dari dalam Studio.'}
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="rounded-md border border-white/[0.14] hover:border-white/30 px-4 py-2 text-[13px] font-medium text-neutral-300 hover:text-white disabled:opacity-40 transition-colors cursor-pointer"
          >
            {isEn ? 'Cancel' : 'Batal'}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className="inline-flex items-center gap-2 rounded-md bg-sky-500 hover:bg-sky-400 px-4 py-2 text-[13px] font-semibold text-slate-950 disabled:opacity-75 transition-colors cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>{isEn ? 'Opening Studio...' : 'Membuka Studio...'}</span>
              </>
            ) : (
              <>
                <span>{isEn ? 'Enter Studio' : 'Lanjut ke Studio'}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
