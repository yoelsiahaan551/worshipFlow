'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Laptop } from 'lucide-react';
import { WorshellLogo } from '@/components/WorshellLogo';
import { AppLanguage } from '@/lib/i18n';

interface MobileStudioNoticeProps {
  lang: AppLanguage;
  disabled?: boolean;
}

function detectMobilePhone(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isPhoneUA = /Android.*Mobile|iPhone|iPod|Windows Phone|BlackBerry|Opera Mini|IEMobile/i.test(
    ua
  );
  const isNarrowScreen = window.innerWidth < 768;
  return isPhoneUA || isNarrowScreen;
}

export const MobileStudioNotice: React.FC<MobileStudioNoticeProps> = ({
  lang,
  disabled = false,
}) => {
  const [isMobileDevice, setIsMobileDevice] = useState(false);
  const isEn = lang === 'en';

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const checkDevice = () => {
      setIsMobileDevice(detectMobilePhone());
    };

    checkDevice();
    window.addEventListener('resize', checkDevice);
    return () => window.removeEventListener('resize', checkDevice);
  }, []);

  if (disabled || !isMobileDevice) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="mobile-studio-notice-title"
      className="fixed inset-0 z-[75] bg-[#07090f] flex items-center justify-center p-5 overflow-y-auto"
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
            ? 'Worshell Studio is available on Laptop / PC only'
            : 'Worshell Studio hanya tersedia di Laptop / PC'}
        </h2>

        <p className="mt-3 text-[13.5px] leading-relaxed text-neutral-400">
          {isEn
            ? 'The 3-column studio console and dual-screen projector require a desktop screen. Please open Worshell on your laptop browser or install the Windows (.exe) app.'
            : 'Konsol studio 3 kolom dan proyektor 2 layar membutuhkan layar komputer agar ibadah berjalan rapi. Silakan buka Worshell lewat browser laptop atau pasang aplikasi Windows (.exe).'}
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <Link
            href="/"
            className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-sky-500 hover:bg-sky-400 px-5 py-2.5 text-[13.5px] font-semibold text-slate-950 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{isEn ? 'Back to Home' : 'Kembali ke Beranda'}</span>
          </Link>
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
