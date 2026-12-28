'use client';

import React, { useEffect, useState } from 'react';
import { WorshellLogo } from '@/components/WorshellLogo';
import { AppLanguage } from '@/lib/i18n';

interface StudioBootLoaderProps {
  active: boolean;
  lang: AppLanguage;
  onComplete: () => void;
}

const STEPS = {
  id: [
    'Menghubungkan ke server Worshell...',
    'Memuat katalog 4.283 lagu & 5 versi Alkitab...',
    'Menyiapkan ruang kerja & sinkronisasi proyektor...',
    'Worshell Studio siap digunakan',
  ],
  en: [
    'Connecting to Worshell server...',
    'Loading 4,283 worship songs & 5 Bible versions...',
    'Initializing workspace & dual-screen projector...',
    'Worshell Studio ready',
  ],
} as const;

export const StudioBootLoader: React.FC<StudioBootLoaderProps> = ({
  active,
  lang,
  onComplete,
}) => {
  const [progress, setProgress] = useState(0);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (!active) return;

    setProgress(0);
    setFading(false);

    const durationMs = 1750;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // Smooth non-linear server-boot curve (fast start, subtle pause around 65%, crisp finish)
      const eased =
        t < 0.7
          ? Math.pow(t / 0.7, 0.75) * 76
          : 76 + ((t - 0.7) / 0.3) * 24;
      setProgress(Math.min(100, Math.round(eased)));
      if (t < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);

    const fadeTimer = window.setTimeout(() => {
      setProgress(100);
      setFading(true);
    }, durationMs + 140);

    const doneTimer = window.setTimeout(() => {
      onComplete();
    }, durationMs + 500);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [active, onComplete]);

  if (!active) return null;

  const list = STEPS[lang];
  const stepIndex =
    progress < 30 ? 0 : progress < 68 ? 1 : progress < 96 ? 2 : 3;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed inset-0 z-[72] flex flex-col items-center justify-center bg-[#07090f] px-6 text-neutral-100 transition-opacity duration-350 ease-out ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Subtle Ambient Backlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-72 w-72 rounded-full blur-3xl opacity-55"
        style={{
          background:
            'radial-gradient(circle, rgba(56,189,248,0.22) 0%, rgba(37,99,235,0.08) 55%, transparent 75%)',
        }}
      />

      <div className="relative w-full max-w-sm flex flex-col items-center text-center">
        {/* Logo with Clean Precision Orbital Spinner */}
        <div className="relative flex h-20 w-20 items-center justify-center">
          <div className="absolute inset-0 rounded-full border border-white/[0.08]" />
          <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-sky-400 border-r-sky-400/50 animate-spin" />
          <WorshellLogo className="h-11 w-11 rounded-xl shadow-lg shadow-sky-500/20" />
        </div>

        {/* Brand + Status */}
        <div className="mt-6 flex items-baseline gap-1.5">
          <span className="text-lg font-bold tracking-tight text-white">Worshell</span>
          <span className="text-[10.5px] font-extrabold tracking-widest text-sky-400">
            MULTIMEDIA
          </span>
        </div>

        <p className="mt-2.5 text-[13px] font-medium text-neutral-300 min-h-[20px] transition-opacity duration-200">
          {list[stepIndex]}
        </p>

        {/* Smooth Progress Bar + Percentage */}
        <div className="mt-5 w-full space-y-2">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-500 via-sky-400 to-cyan-300 transition-[width] duration-75 ease-out shadow-[0_0_12px_rgba(56,189,248,0.6)]"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="flex items-center justify-between font-mono text-[10.5px] text-neutral-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>{lang === 'en' ? 'RENDERING STUDIO' : 'MENYIAPKAN SERVER STUDIO'}</span>
            </span>
            <span className="tabular-nums text-sky-400 font-semibold">{progress}%</span>
          </div>
        </div>
      </div>
    </div>
  );
};
