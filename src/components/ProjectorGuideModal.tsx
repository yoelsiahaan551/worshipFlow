'use client';

import React from 'react';
import { X, MonitorPlay, ArrowRight, CheckCircle2, Keyboard } from 'lucide-react';

interface ProjectorGuideModalProps {
  onClose: () => void;
  onOpenProjector: () => void;
}

export const ProjectorGuideModal: React.FC<ProjectorGuideModalProps> = ({
  onClose,
  onOpenProjector,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-700/80 bg-[#0d1320] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4 bg-[#101827]">
          <div className="flex items-center gap-2.5">
            <MonitorPlay className="h-5 w-5 text-amber-400" />
            <h2 className="text-base font-bold text-white">
              Cara Menampilkan Lirik ke Proyektor Tanpa Kelihatan Operator
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 text-sm text-slate-300">
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200 leading-relaxed">
            <strong>Rahasia EasyWorship di Web:</strong> Jangan pakai mode <em>Duplicate / Mirror</em>.
            Gunakan mode <strong>Extend (Perluas Layar)</strong> agar laptop Anda menampilkan panel
            operator, sedangkan proyektor jemaat <strong>HANYA menampilkan lirik &amp; animasi</strong>{' '}
            tanpa tombol, sidebar, atau kursor!
          </div>

          <div className="space-y-3">
            <div className="flex gap-3.5 items-start rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-500 text-slate-950 font-bold text-xs">
                1
              </div>
              <div>
                <h3 className="font-semibold text-white text-sm">
                  Atur Proyektor ke Mode Extend (Perluas)
                </h3>
                <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                  Di Windows, tekan tombol <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200 border border-slate-700">Win + P</kbd> lalu pilih{' '}
                  <strong className="text-slate-200">Extend (Perluas)</strong>. Di Mac, buka{' '}
                  <em>System Settings → Displays → Use as Extended Display</em>.
                </p>
              </div>
            </div>

            <div className="flex gap-3.5 items-start rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-500 text-slate-950 font-bold text-xs">
                2
              </div>
              <div>
                <h3 className="font-semibold text-white text-sm">
                  Klik &ldquo;Buka Layar Proyektor&rdquo; &amp; Geser ke Layar Proyektor
                </h3>
                <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                  Akan terbuka jendela khusus <code className="text-amber-300">/projector</code> yang
                  bersih tanpa menu apa pun. Seret (drag) jendela tersebut ke monitor/proyektor kedua,
                  lalu klik <strong>Fullscreen (F)</strong> atau klik ganda.
                </p>
              </div>
            </div>

            <div className="flex gap-3.5 items-start rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-slate-950 font-bold text-xs">
                3
              </div>
              <div>
                <h3 className="font-semibold text-white text-sm flex items-center gap-1.5">
                  Siap Melayani! Sinkronisasi Real-Time 100% Otomatis
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                </h3>
                <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                  Sekarang Anda bebas mencari lagu, mengedit lirik, menyusun jadwal, atau mengganti
                  background di layar laptop. Jemaat di proyektor hanya melihat pergantian lirik yang
                  mulus tanpa pernah melihat aktivitas klik Anda!
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200 mb-2">
              <Keyboard className="h-3.5 w-3.5 text-amber-400" />
              Shortcut Keyboard Cepat Operator
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] text-slate-400">
              <div><kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">← / →</kbd> Ganti Slide</div>
              <div><kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">Space</kbd> Slide Berikutnya</div>
              <div><kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">C</kbd> Clear Teks</div>
              <div><kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">B</kbd> Layar Hitam</div>
              <div><kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">L</kbd> Layar Sambutan</div>
              <div><kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">1 - 9</kbd> Lompat ke Slide</div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 transition cursor-pointer"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={() => {
                onOpenProjector();
                onClose();
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 transition cursor-pointer"
            >
              Buka Layar Proyektor Sekarang
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
