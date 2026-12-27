'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Laptop, Smartphone } from 'lucide-react';
import { WorshellLogo } from '@/components/WorshellLogo';
import { AppLanguage } from '@/lib/i18n';

const MOBILE_NOTICE_DISMISSED_KEY = 'worshell_mobile_studio_accepted_v1';

interface MobileStudioNoticeProps {
  lang: AppLanguage;
  disabled?: boolean;
}

export const MobileStudioNotice: React.FC<MobileStudioNoticeProps> = ({
  lang,
  disabled = false,
}) => {
  const [isSmallScreen, setIsSmallScreen] = useState(false);
  const [dismissed, setDismissed] = useState(true);
  const isEn = lang === 'en';

  useEffect(() => {
    if (typeof window === 'undefined') return;

    try {
      const accepted = sessionStorage.getItem(MOBILE_NOTICE_DISMISSED_KEY) === '1';
      setDismissed(accepted);
    } catch {
      setDismissed(false);
    }

    const checkWidth = () => {
      setIsSmallScreen(window.innerWidth < 768);
    };

    checkWidth();
    window.addEventListener('resize', checkWidth);
    return () => window.removeEventListener('resize', checkWidth);
  }, []);

  if (disabled || !isSmallScreen || dismissed) {
    return null;
  }

  const handleContinueMobile = () => {
    try {
      sessionStorage.setItem(MOBILE_NOTICE_DISMISSED_KEY, '1');
    } catch {
      // Ignore storage errors
    }
    setDismissed(true);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="mobile-studio-notice-title"
      className="fixed inset-0 z-[75] bg-[#07090f]/95 backdrop-blur-xl flex items-center justify-center p-5 overflow-y-auto"
    >
      <div className="w-full max-w-sm rounded-3xl border border-white/[0.1] bg-[#0d121f]/95 p-6 sm:p-7 text-center shadow-[0_28px_80px_rgba(0,0,0,0.85)]">
        {/* Brand Lockup */}
        <div className="inline-flex items-center gap-2">
          <WorshellLogo className="h-7 w-7 rounded-lg" />
          <span className="font-bold text-[15px] tracking-tight text-white">Worshell</span>
          <span className="text-[9.5px] font-extrabold tracking-widest text-sky-400">
            MULTIMEDIA
          </span>
        </div>

        {/* Laptop Icon Badge */}
        <div className="mx-auto mt-6 h-12 w-12 rounded-2xl border border-sky-400/25 bg-sky-500/12 flex items-center justify-center text-sky-400">
          <Laptop className="h-6 w-6" />
        </div>

        <h2
          id="mobile-studio-notice-title"
          className="mt-5 text-xl font-bold tracking-tight text-white leading-snug"
        >
          {isEn
            ? 'Worshell Studio is built for Laptop / PC'
            : 'Worshell Studio dirancang untuk Laptop / PC'}
        </h2>

        <p className="mt-3 text-[13.5px] leading-relaxed text-neutral-400">
          {isEn
            ? 'For smooth dual-screen worship projection, open Worshell on a laptop browser or Windows (.exe). You can still continue on mobile to prepare schedules and sync lyrics to Cloud.'
            : 'Untuk menayangkan ibadah ke proyektor 2 layar secara nyaman, buka Worshell di laptop atau aplikasi Windows (.exe). Anda tetap bisa lanjut di HP untuk menyusun jadwal dan mengedit lirik ke Cloud.'}
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <Link
            href="/"
            className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-sky-500 hover:bg-sky-400 px-5 py-2.5 text-[13.5px] font-semibold text-slate-950 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{isEn ? 'Back to Home' : 'Kembali ke Beranda'}</span>
          </Link>

          <button
            type="button"
            onClick={handleContinueMobile}
            className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-white/[0.14] hover:border-white/30 bg-white/[0.03] hover:bg-white/[0.07] px-5 py-2.5 text-[13px] font-medium text-neutral-200 hover:text-white transition-colors cursor-pointer"
          >
            <Smartphone className="h-3.5 w-3.5 text-sky-400" />
            <span>
              {isEn ? 'Continue on Mobile (Prep Mode)' : 'Tetap buka di HP (Mode Persiapan)'}
            </span>
          </button>
        </div>

        <div className="mt-5 pt-4 border-t border-white/[0.08]">
          <Link
            href="/#install-exe"
            className="text-[12px] text-neutral-400 hover:text-sky-400 transition-colors underline underline-offset-4 decoration-white/20"
          >
            {isEn
              ? 'View Windows (.exe) installation guide'
              : 'Lihat panduan instalasi Windows (.exe)'}
          </Link>
        </div>
      </div>
    </div>
  );
};
