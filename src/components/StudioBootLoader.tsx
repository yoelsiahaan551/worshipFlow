'use client';

import React, { useEffect, useState } from 'react';
import { WorshellLogo } from '@/components/WorshellLogo';
import { AppLanguage } from '@/lib/i18n';

interface StudioBootLoaderProps {
  active: boolean;
  lang: AppLanguage;
  onComplete: () => void;
}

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

    const durationMs = 1200;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 2.4);
      setProgress(Math.min(100, Math.round(eased * 100)));
      if (t < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);

    const fadeTimer = window.setTimeout(() => {
      setProgress(100);
      setFading(true);
    }, durationMs + 100);

    const doneTimer = window.setTimeout(() => {
      onComplete();
    }, durationMs + 420);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [active, onComplete]);

  if (!active) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed inset-0 z-[72] flex flex-col items-center justify-center bg-[#07090f] px-6 transition-opacity duration-300 ease-out ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="flex flex-col items-center">
        <WorshellLogo className="h-11 w-11 rounded-xl" />

        <div className="mt-6 h-[2px] w-40 overflow-hidden rounded-full bg-white/[0.1]">
          <div
            className="h-full rounded-full bg-white/85 transition-[width] duration-75 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>

        <p className="mt-3 text-[12px] text-neutral-500">
          {lang === 'en' ? 'Loading studio...' : 'Memuat studio...'}
        </p>
      </div>
    </div>
  );
};
