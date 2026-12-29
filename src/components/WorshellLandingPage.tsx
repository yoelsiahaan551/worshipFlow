'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Download,
  Menu,
  X,
} from 'lucide-react';
import { WorshellAnimatedMark, WorshellLogo } from '@/components/WorshellLogo';
import { ShowcaseCarousel } from '@/components/ShowcaseCarousel';
import { InstallExeConfirmModal } from '@/components/InstallExeConfirmModal';
import { GuestEntryConfirmModal } from '@/components/GuestEntryConfirmModal';
import { AppLanguage, LANG_STORAGE_KEY } from '@/lib/i18n';

let hasPlayedLandingSplash = false;

const COPY = {
  id: {
    navPreview: 'Pratinjau',
    navWhy: 'Kenapa Worshell',
    navFeatures: 'Kemampuan',
    navInstall: 'Install (.exe)',
    navLogin: 'Masuk',
    navSignup: 'Daftar',
    heroTitleLead: 'Kendalikan layar',
    heroTitleAccent: 'ibadah gereja',
    heroTitleEnd: 'dengan tenang dan presisi.',
    heroBody:
      'Lirik pujian, Alkitab 66 kitab, jadwal ibadah, dan proyektor 2 layar — gratis di browser maupun aplikasi Windows (.exe).',
    ctaSignup: 'Daftar Akun Cloud',
    ctaGuest: 'Masuk Tanpa Akun',
    ctaExeLink: 'Unduh Windows (.exe)',
    demoKicker: 'PRATINJAU ASLI STUDIO',
    demoHeading: 'Lihat tampilan asli Worshell sebelum masuk.',
    demoDesc:
      'Bergeser otomatis memperlihatkan konsol 3 kolom, pencarian Alkitab, layar sambutan, hingga hasil tayang bersih di proyektor.',
    whyKicker: 'MENGAPA WORSHELL ADA',
    whyHeadingLead: 'Dibuat karena tim multimedia gereja berhak punya alat yang ',
    whyHeadingAccent: 'cepat, rapi, dan tidak bikin panik.',
    whyPara1:
      'Banyak gereja masih bergulat dengan slide PowerPoint yang sulit diubah mendadak ketika WL mengganti urutan lagu, aplikasi lama yang mahal atau rumit dipasang ulang di laptop baru, hingga kepanikan setiap kali kabel proyektor dipasang menjelang ibadah.',
    whyPara2:
      'Worshell hadir sebagai solusi gratis dan modern — menggabungkan kemudahan akses lewat browser dengan kestabilan aplikasi Windows. Susun ibadah dari rumah lewat Cloud, lalu tayangkan dengan tenang di gereja meski tanpa internet.',
    advKicker: 'KELEBIHAN UTAMA',
    advColOld: 'CARA LAMA',
    advColWorshell: 'DENGAN WORSHELL',
    advantages: [
      {
        num: '01',
        topic: 'Akses & Biaya',
        old: 'Lisensi mahal per komputer atau hanya terikat di satu laptop gereja saja.',
        worshell:
          'Gratis selamanya — langsung buka dari browser laptop mana saja, plus tersedia installer Windows (.exe).',
      },
      {
        num: '02',
        topic: 'Lagu Berubah Mendadak',
        old: 'Harus keluar fullscreen, mengetik ulang slide, atau layar desktop ikut terlihat jemaat.',
        worshell:
          'Cari dari 4.283 katalog lagu & Alkitab 66 kitab secara privat di layar operator tanpa mengganggu proyektor.',
      },
      {
        num: '03',
        topic: 'Persiapan Rumah → Gereja',
        old: 'Kirim file PPT lewat flashdisk atau WhatsApp, sering berantakan ukuran huruf dan layout-nya.',
        worshell:
          'Susun jadwal di rumah via Worshell Cloud, buka di gereja langsung rapi — dan tetap jalan 100% offline.',
      },
      {
        num: '04',
        topic: 'Visual & Keamanan Konten',
        old: 'Transisi slide kaku, latar seadanya, serta pencarian lagu online rawan memunculkan hasil tidak pantas.',
        worshell:
          'Transisi latar & teks halus sinematik, sambutan & countdown bawaan, serta filter konten aman gereja.',
      },
    ],
    specLabel: 'KEMAMPUAN UTAMA',
    specHeading: 'Dirancang untuk alur ibadah yang sesungguhnya.',
    featuredDualTitle: 'Layar Operator & Proyektor Terpisah',
    featuredDualDesc:
      'Susun jadwal, cari lagu berikutnya, atau perbaiki lirik secara privat di layar laptop sambil jemaat tetap melihat tampilan pujian yang bersih dengan transisi crossfade halus.',
    featuredDualMon1: 'MONITOR 1 · OPERATOR',
    featuredDualMon2: 'MONITOR 2 · PROYEKTOR 16:9',
    featuredDualCable: 'HDMI · EXTEND',
    featuredSearchTitle: 'Pencarian Lirik & Alkitab dalam Sekejap',
    featuredSearchDesc:
      'Cukup ketik sepenggal lirik atau referensi kitab seperti "Mazmur 23" untuk langsung menampilkan slide. Dilengkapi filter konten aman gereja agar layar selalu terjaga.',
    featuredSearchPlaceholder: 'kasih setia',
    capabilities: [
      {
        num: '03',
        title: 'Impor EasyWorship & PPTX',
        desc: 'Pindah dari perangkat lunak lama tanpa mengetik ulang. Dukung file EasyWorship, PowerPoint, gambar, MP4, hingga YouTube.',
      },
      {
        num: '04',
        title: 'Sinkronisasi Cloud & Offline',
        desc: 'Login dengan akun Google agar lagu dan jadwal tersimpan di akun gereja, sekaligus tetap lancar tayang saat Wi-Fi padam.',
      },
      {
        num: '05',
        title: 'Ekspor PPTX, PDF & TXT',
        desc: 'Unduh susunan ibadah jadi slide PowerPoint, lembar PDF siap cetak untuk WL & pemusik, teks lirik, atau file cadangan.',
      },
      {
        num: '06',
        title: 'Countdown, Sambutan & Warta',
        desc: 'Nyalakan hitung mundur pra-ibadah, layar sambutan jemaat, atau warta gereja dalam satu klik dari panel yang sama.',
      },
    ],
    installKicker: 'APLIKASI WINDOWS (.EXE)',
    installHeading: 'Pasang di komputer proyektor gereja.',
    installIntro:
      'Selain bisa dibuka dari browser, Worshell hadir sebagai aplikasi desktop Windows agar kabel HDMI proyektor otomatis terdeteksi dalam mode layar penuh bersih tanpa bar browser.',
    installBtn: 'Unduh Worshell-Setup-1.0.0.exe',
    installSpecs: [
      { key: 'Sistem', val: 'Windows 10 / 11 (64-bit)' },
      { key: 'Paket', val: 'Worshell-Setup-1.0.0.exe' },
      { key: 'Proyektor', val: 'Auto-Deteksi HDMI Monitor 2' },
      { key: 'Koneksi', val: '100% Offline + Opsional Cloud' },
    ],
    installStepsLabel: 'PANDUAN INSTALASI (3 LANGKAH)',
    installSteps: [
      {
        num: '01',
        title: 'Unduh file installer',
        desc: 'Klik tombol unduh di samping kiri untuk menyimpan Worshell-Setup-1.0.0.exe ke folder Downloads komputer gereja Anda.',
      },
      {
        num: '02',
        title: 'Jalankan setup & lewati Windows SmartScreen',
        desc: 'Buka file hasil unduhan. Jika Windows memunculkan layar biru "Windows protected your PC", cukup klik More info lalu pilih Run anyway — aplikasi ini aman dan resmi.',
      },
      {
        num: '03',
        title: 'Hubungkan proyektor ke mode Extend',
        desc: 'Tekan kombinasi tombol Win + P lalu pilih Extend. Saat Worshell dibuka dari Desktop, layar proyektor otomatis tampil penuh di Monitor 2.',
      },
    ],
    installSyncNote:
      'Sudah menyimpan lagu di versi Web? Cukup login dengan akun Google atau email yang sama di aplikasi Windows (.exe) agar seluruh data langsung tersinkron.',
    closingTitle: 'Siap melayani ibadah Minggu ini.',
    closingSub:
      'Daftar gratis untuk menyimpan data di Cloud gereja, atau langsung masuk tanpa akun.',
    footerAuthor: 'Yoel Siahaan',
    footerExe: 'Windows (.exe)',
  },
  en: {
    navPreview: 'Preview',
    navWhy: 'Why Worshell',
    navFeatures: 'Capabilities',
    navInstall: 'Install (.exe)',
    navLogin: 'Log In',
    navSignup: 'Sign Up',
    heroTitleLead: 'Run every',
    heroTitleAccent: 'church worship',
    heroTitleEnd: 'screen with calm precision.',
    heroBody:
      'Worship lyrics, 66 Bible books, service schedules, and dual-screen projection — free on web & Windows (.exe).',
    ctaSignup: 'Create Cloud Account',
    ctaGuest: 'Continue Without Account',
    ctaExeLink: 'Download Windows (.exe)',
    demoKicker: 'REAL STUDIO PREVIEW',
    demoHeading: 'See the real Worshell workspace before signing in.',
    demoDesc:
      'Auto-playing walkthrough of the 3-column console, Bible lookup, welcome screen controls, and live projector output.',
    whyKicker: 'WHY WORSHELL EXISTS',
    whyHeadingLead: 'Built because church media teams deserve a tool that feels ',
    whyHeadingAccent: 'fast, calm, and dependable.',
    whyPara1:
      'Too many churches still wrestle with static PowerPoint decks whenever worship leaders change songs spontaneously, costly legacy software locked to one computer, or stressful projector setups right before Sunday service.',
    whyPara2:
      'Worshell was created as a free, modern answer — pairing instant browser accessibility with native Windows desktop reliability. Prepare your setlist from home via Cloud, then project smoothly at church even without Wi-Fi.',
    advKicker: 'KEY ADVANTAGES',
    advColOld: 'TRADITIONAL WORKFLOW',
    advColWorshell: 'WITH WORSHELL',
    advantages: [
      {
        num: '01',
        topic: 'Cost & Accessibility',
        old: 'Expensive per-seat licenses or software locked to a single church booth computer.',
        worshell:
          'Free to use — open straight in any browser on any laptop, plus an official Windows (.exe) app.',
      },
      {
        num: '02',
        topic: 'Spontaneous Song Changes',
        old: 'Exiting fullscreen to edit slides while the congregation sees your cursor and desktop.',
        worshell:
          'Search 4,283 songs & 66 Bible books privately on your monitor without disturbing the live projector.',
      },
      {
        num: '03',
        topic: 'Home Prep → Church Booth',
        old: 'Passing PPT files on USB drives or chat apps where fonts and margins break on another PC.',
        worshell:
          'Build your schedule at home with Worshell Cloud, open it ready at church — and stay 100% offline-capable.',
      },
      {
        num: '04',
        topic: 'Stage Polish & Safety',
        old: 'Abrupt slide cuts, basic static slides, and unfiltered online song searches.',
        worshell:
          'Cinematic background & text dissolves, built-in welcome & countdown screens, and church-safe filtering.',
      },
    ],
    specLabel: 'CORE CAPABILITIES',
    specHeading: 'Designed around real Sunday production workflows.',
    featuredDualTitle: 'Separate Operator & Congregation Screens',
    featuredDualDesc:
      'Queue the next song, search scripture, or edit a lyric privately on your laptop while the congregation sees only clean full-screen slides with smooth dissolve transitions.',
    featuredDualMon1: 'MONITOR 1 · OPERATOR',
    featuredDualMon2: 'MONITOR 2 · PROJECTOR 16:9',
    featuredDualCable: 'HDMI · EXTEND',
    featuredSearchTitle: 'Instant Lyric & Scripture Lookup',
    featuredSearchDesc:
      'Type any remembered lyric phrase or passage like "Psalm 23" to cue slides immediately. Built-in church-safe filtering keeps online searches clean.',
    featuredSearchPlaceholder: 'kasih setia',
    capabilities: [
      {
        num: '03',
        title: 'EasyWorship & PPTX Import',
        desc: 'Migrate without retyping. Import EasyWorship schedules, PowerPoint decks, images, MP4 loops, and YouTube videos.',
      },
      {
        num: '04',
        title: 'Cloud Sync & Offline Mode',
        desc: 'Sign in with Google to keep church setlists synced across laptops while staying 100% reliable when Wi-Fi drops.',
      },
      {
        num: '05',
        title: 'Export to PPTX, PDF & TXT',
        desc: 'Export setlists as PowerPoint decks, printable lyric sheets for worship leaders and band, plain text, or backup packs.',
      },
      {
        num: '06',
        title: 'Countdown, Welcome & Notices',
        desc: 'Trigger pre-service countdown timers, welcome backdrops, or church announcements in one click from the same console.',
      },
    ],
    installKicker: 'WINDOWS DESKTOP (.EXE)',
    installHeading: 'Install on your church projection PC.',
    installIntro:
      'Alongside the web studio, Worshell ships as a native Windows desktop app that automatically detects your HDMI projector and opens clean borderless fullscreen on Monitor 2.',
    installBtn: 'Download Worshell-Setup-1.0.0.exe',
    installSpecs: [
      { key: 'System', val: 'Windows 10 / 11 (64-bit)' },
      { key: 'Installer', val: 'Worshell-Setup-1.0.0.exe' },
      { key: 'Display', val: 'Auto HDMI Monitor 2 Fullscreen' },
      { key: 'Mode', val: '100% Offline + Optional Cloud' },
    ],
    installStepsLabel: 'INSTALLATION GUIDE (3 STEPS)',
    installSteps: [
      {
        num: '01',
        title: 'Download the installer',
        desc: 'Click the download button on the left to save Worshell-Setup-1.0.0.exe into your Downloads folder.',
      },
      {
        num: '02',
        title: 'Run setup & bypass Windows SmartScreen',
        desc: 'Double-click the installer. If Windows displays "Windows protected your PC", click More info and then Run anyway — the app is safe and official.',
      },
      {
        num: '03',
        title: 'Connect your projector in Extend mode',
        desc: 'Press Win + P and choose Extend. Open Worshell from your Desktop — the congregation display launches fullscreen automatically on Monitor 2.',
      },
    ],
    installSyncNote:
      'Already saved songs on Web? Sign in with the same Google or email account in Windows (.exe) to sync everything immediately.',
    closingTitle: 'Ready for this Sunday’s service.',
    closingSub:
      'Create a free Cloud account to sync across church devices, or jump in without an account.',
    footerAuthor: 'Yoel Siahaan',
    footerExe: 'Windows (.exe)',
  },
} as const;

export const WorshellLandingPage: React.FC = () => {
  const router = useRouter();
  const [lang, setLang] = useState<AppLanguage>('id');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [installConfirmOpen, setInstallConfirmOpen] = useState(false);
  const [guestConfirmOpen, setGuestConfirmOpen] = useState(false);
  const [enteringGuestStudio, setEnteringGuestStudio] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('');
  const [forwarding, setForwarding] = useState(false);

  // Cinematic Opening Splash Screen (plays on fresh load/refresh, skipped on SPA back navigation)
  const [splashVisible, setSplashVisible] = useState<boolean>(() => !hasPlayedLandingSplash);
  const [splashFading, setSplashFading] = useState<boolean>(false);

  // Auto-forward Desktop .exe & Supabase OAuth/Email callbacks directly into /studio/
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const win = window as Window & { worshellDesktop?: unknown };
    const isDesktop = Boolean(win.worshellDesktop);
    const hasAuthCallback =
      window.location.hash.includes('access_token=') ||
      window.location.hash.includes('type=signup') ||
      window.location.hash.includes('type=recovery') ||
      window.location.search.includes('code=');

    if (isDesktop || hasAuthCallback) {
      setForwarding(true);
      window.location.replace(`/studio/${window.location.search}${window.location.hash}`);
      return;
    }

    try {
      const savedLang = localStorage.getItem(LANG_STORAGE_KEY);
      if (savedLang === 'en' || savedLang === 'id') {
        setLang(savedLang);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Choreographed shatter-assemble + staggered wordmark + curved oval upward curtain (~2.45s total)
  useEffect(() => {
    if (forwarding || !splashVisible) return;
    hasPlayedLandingSplash = true;
    const liftTimer = window.setTimeout(() => setSplashFading(true), 1520);
    const hideTimer = window.setTimeout(() => setSplashVisible(false), 2480);
    return () => {
      window.clearTimeout(liftTimer);
      window.clearTimeout(hideTimer);
    };
  }, [forwarding, splashVisible]);

  // Scroll-Spy for navbar active link
  useEffect(() => {
    if (typeof window === 'undefined' || forwarding) return;
    const ids = ['preview', 'why', 'features', 'install-exe'];
    const handleScroll = () => {
      const scrollY = window.scrollY + 150;
      let current = '';
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.offsetTop <= scrollY) {
          current = id;
        }
      }
      setActiveSection(current);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [forwarding]);

  // Native GPU smooth scroll
  const smoothScrollTo = useCallback((e: React.MouseEvent<HTMLAnchorElement>, sectionId: string) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    const target = document.getElementById(sectionId);
    if (!target) return;

    const headerOffset = 92;
    const targetY = Math.max(0, target.getBoundingClientRect().top + window.scrollY - headerOffset);
    window.scrollTo({ top: targetY, behavior: 'smooth' });
    window.history.replaceState(null, '', `#${sectionId}`);
  }, []);

  const switchLang = (next: AppLanguage) => {
    setLang(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
      document.documentElement.lang = next;
    } catch {
      // Ignore
    }
  };

  const t = COPY[lang];

  if (forwarding) {
    return (
      <div className="min-h-screen bg-[#07090f] text-white flex flex-col items-center justify-center gap-3">
        <WorshellLogo className="h-11 w-11 animate-pulse" />
        <p className="text-xs font-mono tracking-wider uppercase text-neutral-500">
          Opening Worshell Studio...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#07090f] text-neutral-100 selection:bg-sky-500/30 selection:text-white relative overflow-x-clip">
      {/* Sacred Atmospheric Cross & Heaven Clouds Backdrop (Wide Landscape, Clear & Reverent) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[100svh] min-h-[700px] z-0 overflow-hidden"
      >
        <img
          src="/hero-worship-bg.jpg"
          alt=""
          className="h-full w-full object-cover object-[50%_62%] opacity-[0.60] saturate-[0.75] contrast-[1.08]"
        />
        {/* Subtle Midnight-Sapphire Atmosphere Tint (Keeps Cross Silhouette Crisp & Clearly Visible) */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 70% 55% at 50% 48%, rgba(7,9,15,0.34), rgba(7,12,24,0.52) 64%, rgba(7,9,15,0.82) 100%)',
          }}
        />
        {/* Clean Top & Bottom Seamless Dissolve into #07090f */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(7,9,15,0.62) 0%, rgba(7,9,15,0.18) 32%, rgba(7,9,15,0.28) 68%, #07090f 100%)',
          }}
        />
      </div>

      {/* CINEMATIC OPENING SPLASH SCREEN — SHATTERED LOGO + KINETIC WORDMARK + CURVED OVAL CURTAIN LIFT */}
      {splashVisible && (
        <div
          aria-hidden="true"
          className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#050608] will-change-transform ${
            splashFading ? 'pointer-events-none' : ''
          }`}
          style={{
            transform: splashFading ? 'translate3d(0, -118%, 0)' : 'translate3d(0, 0, 0)',
            transition: 'transform 920ms cubic-bezier(0.76, 0, 0.24, 1)',
          }}
        >
          <div
            className="pointer-events-none absolute h-80 w-80 sm:h-[440px] sm:w-[440px] rounded-full blur-3xl worshell-aura-pulse"
            style={{
              background:
                'radial-gradient(circle, rgba(56,189,248,0.30) 0%, rgba(37,99,235,0.13) 48%, transparent 72%)',
            }}
          />

          <div
            className="relative flex flex-col items-center transition-all duration-500 ease-out"
            style={{
              opacity: splashFading ? 0 : 1,
              transform: splashFading
                ? 'translate3d(0, -34px, 0) scale(0.95)'
                : 'translate3d(0, 0, 0) scale(1)',
            }}
          >
            <div className="relative flex items-center justify-center">
              <div
                className="ws-lock-ring pointer-events-none absolute h-28 w-28 sm:h-32 sm:w-32 rounded-full border border-sky-400/50"
                style={{ boxShadow: '0 0 36px rgba(56,189,248,0.35)' }}
              />
              <WorshellAnimatedMark
                variant="shatter"
                className="h-28 w-28 sm:h-32 sm:w-32 overflow-visible"
              />
            </div>

            <div className="mt-5 flex flex-col items-center">
              <div className="overflow-hidden py-0.5">
                <div className="text-3xl sm:text-4xl font-bold tracking-tight text-white flex items-center">
                  {'Worshell'.split('').map((ch, i) => (
                    <span
                      key={i}
                      className="ws-char-rise"
                      style={{ animationDelay: `${0.46 + i * 0.045}s` }}
                    >
                      {ch}
                    </span>
                  ))}
                </div>
              </div>
              <span className="ws-sub-spread mt-1.5 text-[11px] sm:text-xs font-extrabold text-sky-400 uppercase pl-[0.28em]">
                MULTIMEDIA
              </span>
            </div>
          </div>

          <svg
            viewBox="0 0 1440 160"
            preserveAspectRatio="none"
            className="pointer-events-none absolute left-0 right-0 top-[99.5%] w-full overflow-visible"
            style={{
              height: splashFading ? '145px' : '0px',
              transition: 'height 640ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <path d="M0,0 L1440,0 L1440,0 Q720,160 0,0 Z" fill="#050608" />
            <path
              d="M0,0 Q720,158 1440,0"
              fill="none"
              stroke="rgba(56, 189, 248, 0.55)"
              strokeWidth="2"
            />
          </svg>
        </div>
      )}

      {/* FLOATING GLASS CAPSULE NAVBAR (FIXED — ALWAYS FOLLOWS ON SCROLL) */}
      <div className="fixed top-3 sm:top-5 inset-x-0 z-40 px-3 sm:px-6 pointer-events-none">
        <header className="pointer-events-auto mx-auto max-w-[1060px] rounded-full border border-white/[0.11] bg-[#0c101a]/82 backdrop-blur-xl shadow-[0_14px_40px_-10px_rgba(0,0,0,0.75)] px-3 sm:px-5 h-13 sm:h-14 flex items-center justify-between gap-2 sm:gap-3">
          <Link
            href="/"
            onClick={(e) => {
              if (window.scrollY > 40) {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
            className="flex items-center gap-2 sm:gap-2.5 shrink-0 group pl-0.5 min-w-0"
          >
            <WorshellLogo className="h-7 w-7 rounded-lg shadow-sm shadow-sky-500/25 transition-transform group-hover:scale-105 shrink-0" />
            <div className="font-bold text-[14.5px] sm:text-[15.5px] tracking-tight text-white flex items-baseline gap-1.5 whitespace-nowrap">
              <span>Worshell</span>
              <span className="text-[9.5px] sm:text-[10px] font-extrabold tracking-widest text-sky-400">
                MULTIMEDIA
              </span>
            </div>
          </Link>

          <nav
            aria-label="Navigasi"
            className="hidden md:flex items-center gap-1 text-[13px]"
          >
            {(
              [
                { id: 'preview', label: t.navPreview },
                { id: 'why', label: t.navWhy },
                { id: 'features', label: t.navFeatures },
                { id: 'install-exe', label: t.navInstall },
              ] as const
            ).map((item) => {
              const isActive = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => smoothScrollTo(e, item.id)}
                  className={`px-3.5 py-1.5 rounded-full transition-colors ${
                    isActive
                      ? 'bg-white/[0.1] text-white font-medium'
                      : 'text-neutral-400 hover:text-white hover:bg-white/[0.05]'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div
              role="group"
              aria-label="Language"
              className="hidden sm:inline-flex items-center rounded-full border border-white/[0.1] bg-white/[0.03] p-0.5 text-[10.5px] font-mono"
            >
              <button
                type="button"
                onClick={() => switchLang('id')}
                className={`px-2 py-0.5 rounded-full transition-colors cursor-pointer ${
                  lang === 'id' ? 'bg-white/[0.14] text-white' : 'text-neutral-500 hover:text-neutral-200'
                }`}
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => switchLang('en')}
                className={`px-2 py-0.5 rounded-full transition-colors cursor-pointer ${
                  lang === 'en' ? 'bg-white/[0.14] text-white' : 'text-neutral-500 hover:text-neutral-200'
                }`}
              >
                EN
              </button>
            </div>

            <Link
              href="/studio/?auth=login"
              className="hidden sm:inline-flex items-center justify-center rounded-full border border-white/[0.14] hover:border-white/35 px-3.5 py-1.5 text-[12.5px] font-medium text-neutral-200 hover:text-white transition-colors"
            >
              {t.navLogin}
            </Link>

            <Link
              href="/studio/?auth=signup"
              className="inline-flex items-center justify-center rounded-full bg-white hover:bg-neutral-200 px-3.5 sm:px-4 py-1.5 text-[12px] sm:text-[12.5px] font-semibold text-black transition-colors"
            >
              {t.navSignup}
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Menu"
              className="md:hidden inline-flex items-center justify-center h-8 w-8 rounded-full border border-white/[0.14] bg-white/[0.04] text-neutral-200 hover:text-white cursor-pointer shrink-0"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {/* Mobile Floating Drawer */}
        {mobileMenuOpen && (
          <div className="pointer-events-auto md:hidden mx-auto max-w-[1060px] mt-2 rounded-2xl border border-white/[0.1] bg-[#0e1320]/95 backdrop-blur-xl px-5 py-4 space-y-4 shadow-2xl">
            <div className="flex flex-col space-y-2 text-[14px] text-neutral-300">
              <a href="#preview" onClick={(e) => smoothScrollTo(e, 'preview')} className="py-1.5 hover:text-white">
                {t.navPreview}
              </a>
              <a href="#why" onClick={(e) => smoothScrollTo(e, 'why')} className="py-1.5 hover:text-white">
                {t.navWhy}
              </a>
              <a href="#features" onClick={(e) => smoothScrollTo(e, 'features')} className="py-1.5 hover:text-white">
                {t.navFeatures}
              </a>
              <a href="#install-exe" onClick={(e) => smoothScrollTo(e, 'install-exe')} className="py-1.5 hover:text-white">
                {t.navInstall}
              </a>
            </div>

            <div className="sm:hidden grid grid-cols-2 gap-2.5 pt-3 border-t border-white/[0.08]">
              <Link
                href="/studio/?auth=login"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex items-center justify-center rounded-full border border-white/[0.16] py-2 text-[13px] font-medium text-neutral-200 hover:text-white transition-colors"
              >
                {t.navLogin}
              </Link>
              <Link
                href="/studio/?auth=signup"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex items-center justify-center rounded-full bg-white py-2 text-[13px] font-semibold text-black transition-colors"
              >
                {t.navSignup}
              </Link>
            </div>

            <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between">
              <span className="text-[11px] font-mono uppercase tracking-wider text-neutral-500">
                Bahasa / Language
              </span>
              <div className="inline-flex items-center rounded-full border border-white/[0.12] p-0.5 text-[11px] font-mono">
                <button
                  type="button"
                  onClick={() => switchLang('id')}
                  className={`px-2.5 py-0.5 rounded-full cursor-pointer ${lang === 'id' ? 'bg-white/[0.14] text-white' : 'text-neutral-400'}`}
                >
                  ID
                </button>
                <button
                  type="button"
                  onClick={() => switchLang('en')}
                  className={`px-2.5 py-0.5 rounded-full cursor-pointer ${lang === 'en' ? 'bg-white/[0.14] text-white' : 'text-neutral-400'}`}
                >
                  EN
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <main className="relative z-10">
        {/* CENTERED FULL-VIEWPORT HERO (EXACT OPTICAL CENTER) */}
        <section className="mx-auto max-w-[1280px] px-5 sm:px-8 min-h-[100dvh] flex items-center justify-center pt-24 pb-16 sm:pb-20">
          <div className="mx-auto max-w-5xl text-center">
            <h1 className="text-[36px] sm:text-5xl md:text-6xl lg:text-[68px] xl:text-[74px] font-bold tracking-[-0.038em] leading-[1.09] text-white drop-shadow-[0_6px_32px_rgba(0,0,0,0.85)]">
              <span className="block">
                {t.heroTitleLead}{' '}
                <span className="text-sky-400">{t.heroTitleAccent}</span>
              </span>
              <span className="block mt-1.5">{t.heroTitleEnd}</span>
            </h1>

            <p className="mt-6 mx-auto max-w-2xl text-[16px] sm:text-[18px] lg:text-[19px] leading-[1.65] text-neutral-300 drop-shadow-[0_2px_18px_rgba(0,0,0,0.85)]">
              {t.heroBody}
            </p>

            <div className="mt-9 sm:mt-10 flex flex-wrap items-center justify-center gap-3.5">
              <button
                type="button"
                onClick={() => setGuestConfirmOpen(true)}
                className="inline-flex items-center justify-center rounded-full bg-sky-500 hover:bg-sky-400 px-7 py-3.5 text-[14.5px] sm:text-[15px] font-semibold text-slate-950 shadow-[0_0_28px_rgba(56,189,248,0.3)] transition-all cursor-pointer"
              >
                <span>{t.ctaGuest}</span>
              </button>

              <a
                href="#install-exe"
                onClick={(e) => smoothScrollTo(e, 'install-exe')}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-white/[0.16] hover:border-white/35 bg-white/[0.03] hover:bg-white/[0.08] px-6 py-3.5 text-[14.5px] sm:text-[15px] font-medium text-white transition-colors"
              >
                <Download className="h-4 w-4 text-sky-400" />
                <span>{t.ctaExeLink}</span>
              </a>
            </div>
          </div>
        </section>

        {/* AUTO-SLIDING 2K STUDIO WALKTHROUGH (CLEANLY SPACED BELOW HERO) */}
        <section id="preview" className="pt-16 sm:pt-24 pb-16 sm:pb-24">
          <div className="mx-auto max-w-[1220px] px-5 sm:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-end mb-10 sm:mb-12">
              <div className="lg:col-span-7">
                <p className="font-mono text-[11px] tracking-[0.18em] uppercase text-sky-400">
                  {t.demoKicker}
                </p>
                <h2 className="mt-2.5 text-2xl sm:text-4xl font-bold tracking-[-0.03em] leading-[1.12] text-white">
                  {t.demoHeading}
                </h2>
              </div>
              <div className="lg:col-span-5">
                <p className="text-[14.5px] leading-relaxed text-neutral-400">{t.demoDesc}</p>
              </div>
            </div>

            <ShowcaseCarousel lang={lang} />
          </div>
        </section>

        {/* WHY WORSHELL EXISTS & KEY ADVANTAGES */}
        <section id="why" className="py-16 sm:py-24">
          <div className="mx-auto max-w-[1220px] px-5 sm:px-8 space-y-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
              <div className="lg:col-span-6">
                <p className="font-mono text-[11px] tracking-[0.18em] uppercase text-sky-400">
                  {t.whyKicker}
                </p>
                <h2 className="mt-2.5 text-3xl sm:text-4xl lg:text-[40px] font-bold tracking-[-0.03em] leading-[1.14] text-white">
                  {t.whyHeadingLead}
                  <span className="text-sky-400">{t.whyHeadingAccent}</span>
                </h2>
              </div>

              <div className="lg:col-span-6 space-y-5 text-[15px] leading-[1.78] text-neutral-300 lg:pt-6">
                <p>{t.whyPara1}</p>
                <p className="text-neutral-400">{t.whyPara2}</p>
              </div>
            </div>

            {/* 4-Row Advantage Comparison: Traditional vs Worshell (Open Editorial Layout) */}
            <div>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pb-4 border-b border-white/[0.08] font-mono text-[10.5px] tracking-[0.16em] uppercase">
                <div className="lg:col-span-3 text-neutral-500">{t.advKicker}</div>
                <div className="hidden lg:block lg:col-span-4 text-neutral-500">{t.advColOld}</div>
                <div className="hidden lg:block lg:col-span-5 text-sky-400">{t.advColWorshell}</div>
              </div>

              <div className="divide-y divide-white/[0.07]">
                {t.advantages.map((adv) => (
                  <div
                    key={adv.num}
                    className="py-6 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-baseline"
                  >
                    <div className="lg:col-span-3 flex items-baseline gap-3">
                      <span className="font-mono text-[12px] text-sky-400">{adv.num}</span>
                      <h3 className="text-[15.5px] font-semibold text-white">{adv.topic}</h3>
                    </div>

                    <div className="lg:col-span-4">
                      <span className="lg:hidden block font-mono text-[10px] uppercase tracking-wider text-neutral-500 mb-1">
                        {t.advColOld}
                      </span>
                      <p className="text-[14px] leading-relaxed text-neutral-500">{adv.old}</p>
                    </div>

                    <div className="lg:col-span-5">
                      <span className="lg:hidden block font-mono text-[10px] uppercase tracking-wider text-sky-400 mb-1">
                        {t.advColWorshell}
                      </span>
                      <p className="text-[14px] leading-relaxed text-neutral-200">{adv.worshell}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* CAPABILITIES SECTION */}
        <section id="features" className="py-16 sm:py-24">
          <div className="mx-auto max-w-[1220px] px-5 sm:px-8">
            <div className="max-w-2xl mb-12 sm:mb-14">
              <p className="font-mono text-[11px] tracking-[0.18em] uppercase text-sky-400">
                {t.specLabel}
              </p>
              <h2 className="mt-2.5 text-3xl sm:text-4xl lg:text-[40px] font-bold tracking-[-0.03em] leading-[1.12] text-white">
                {t.specHeading}
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 pb-12">
              <div className="flex flex-col justify-between gap-7">
                <div>
                  <span className="font-mono text-[11px] text-sky-400">01</span>
                  <h3 className="mt-2 text-xl sm:text-2xl font-semibold tracking-tight text-white">
                    {t.featuredDualTitle}
                  </h3>
                  <p className="mt-2.5 text-[14.5px] leading-relaxed text-neutral-400">
                    {t.featuredDualDesc}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-3">
                  <div className="rounded-xl border border-white/[0.1] bg-white/[0.02] p-3.5 space-y-2.5">
                    <div className="font-mono text-[9.5px] tracking-wider text-neutral-500">
                      {t.featuredDualMon1}
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 h-16">
                      <div className="rounded-sm border border-white/[0.08] bg-white/[0.03] p-1.5 space-y-1">
                        <div className="h-1 w-4/5 bg-white/25" />
                        <div className="h-1 w-3/5 bg-white/15" />
                        <div className="h-1 w-4/5 bg-white/15" />
                      </div>
                      <div className="col-span-2 rounded-sm border border-sky-400/35 bg-sky-500/[0.08] flex items-center justify-center">
                        <span className="font-mono text-[9px] text-sky-300">LIVE</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center justify-center gap-1.5 py-1">
                    <span className="h-px w-6 sm:w-px sm:h-4 bg-white/20" />
                    <span className="font-mono text-[9.5px] tracking-wider text-neutral-400 whitespace-nowrap">
                      {t.featuredDualCable}
                    </span>
                    <span className="h-px w-6 sm:w-px sm:h-4 bg-white/20" />
                  </div>

                  <div className="rounded-xl border border-emerald-500/35 bg-white/[0.02] p-3.5 space-y-2.5">
                    <div className="font-mono text-[9.5px] tracking-wider text-emerald-400">
                      {t.featuredDualMon2}
                    </div>
                    <div
                      className="h-16 rounded-sm border border-white/[0.08] flex flex-col items-center justify-center px-2 text-center"
                      style={{
                        background:
                          'radial-gradient(ellipse 80% 70% at 50% 0%, rgba(56,189,248,0.28), transparent 70%), #071020',
                      }}
                    >
                      <span className="text-[10.5px] font-semibold text-white leading-tight">
                        Bapa Engkau sungguh baik
                      </span>
                      <span className="text-[9.5px] text-white/70 mt-0.5">
                        Kasih-Mu melimpah di hidupku
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between gap-7">
                <div>
                  <span className="font-mono text-[11px] text-sky-400">02</span>
                  <h3 className="mt-2 text-xl sm:text-2xl font-semibold tracking-tight text-white">
                    {t.featuredSearchTitle}
                  </h3>
                  <p className="mt-2.5 text-[14.5px] leading-relaxed text-neutral-400">
                    {t.featuredSearchDesc}
                  </p>
                </div>

                <div className="rounded-xl border border-white/[0.1] bg-white/[0.02] divide-y divide-white/[0.07] overflow-hidden">
                  <div className="px-4 py-2.5 flex items-center justify-between text-[12px]">
                    <span className="font-mono text-white">
                      {t.featuredSearchPlaceholder}
                      <span className="inline-block w-1.5 h-3.5 bg-sky-400 ml-0.5 align-middle animate-pulse" />
                    </span>
                    <span className="font-mono text-[10px] text-neutral-500">3 HASIL</span>
                  </div>
                  <div className="px-4 py-2.5 flex items-center justify-between text-[12.5px] bg-white/[0.04]">
                    <span className="text-white font-medium">Kasih Setia-Mu</span>
                    <span className="font-mono text-[10px] text-neutral-400">PUJIAN · OFFLINE</span>
                  </div>
                  <div className="px-4 py-2.5 flex items-center justify-between text-[12.5px]">
                    <span className="text-neutral-300">Besar Setia-Mu (Great Is Thy Faithfulness)</span>
                    <span className="font-mono text-[10px] text-neutral-500">HIMNE</span>
                  </div>
                  <div className="px-4 py-2.5 flex items-center justify-between text-[12.5px]">
                    <span className="text-neutral-300">Mazmur 23:1–6</span>
                    <span className="font-mono text-[10px] text-neutral-500">ALKITAB · TB</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-10 gap-y-10">
              {t.capabilities.map((cap) => (
                <div key={cap.num}>
                  <span className="font-mono text-[11px] text-sky-400">{cap.num}</span>
                  <h3 className="mt-2.5 text-[15.5px] font-semibold tracking-tight text-white">
                    {cap.title}
                  </h3>
                  <p className="mt-2 text-[13.5px] leading-[1.68] text-neutral-400">{cap.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* WINDOWS DESKTOP (.EXE) & INSTALLATION GUIDE */}
        <section id="install-exe" className="py-16 sm:py-24">
          <div className="mx-auto max-w-[1220px] px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
            <div className="lg:col-span-5 space-y-7">
              <div>
                <p className="font-mono text-[11px] tracking-[0.18em] uppercase text-sky-400">
                  {t.installKicker}
                </p>
                <h2 className="mt-2.5 text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-white leading-[1.12]">
                  {t.installHeading}
                </h2>
                <p className="mt-4 text-[15px] leading-[1.7] text-neutral-400">{t.installIntro}</p>
              </div>

              <dl className="border-y border-white/[0.08] divide-y divide-white/[0.07] text-[13px]">
                {t.installSpecs.map((row) => (
                  <div key={row.key} className="py-3 flex items-center justify-between gap-4">
                    <dt className="font-mono text-[11px] uppercase tracking-wider text-neutral-500">
                      {row.key}
                    </dt>
                    <dd className="text-neutral-200 font-medium text-right">{row.val}</dd>
                  </div>
                ))}
              </dl>

              <div>
                <button
                  type="button"
                  onClick={() => setInstallConfirmOpen(true)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 rounded-full bg-white hover:bg-neutral-200 px-6 py-3 text-[13.5px] font-semibold text-black transition-colors cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  <span>{t.installBtn}</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 lg:pl-6">
              <p className="font-mono text-[11px] tracking-[0.16em] uppercase text-neutral-400 pb-5 border-b border-white/[0.08]">
                {t.installStepsLabel}
              </p>

              <ol className="divide-y divide-white/[0.08]">
                {t.installSteps.map((step) => (
                  <li
                    key={step.num}
                    className="py-6 grid grid-cols-[2.25rem_1fr] gap-4 items-baseline"
                  >
                    <span className="font-mono text-[12px] text-sky-400">{step.num}</span>
                    <div>
                      <h3 className="text-[16px] font-semibold text-white">{step.title}</h3>
                      <p className="mt-2 text-[14px] leading-[1.7] text-neutral-400">{step.desc}</p>
                    </div>
                  </li>
                ))}
              </ol>

              <div className="pt-5 border-t border-white/[0.08] text-[13px] leading-relaxed text-neutral-400">
                {t.installSyncNote}
              </div>
            </div>
          </div>
        </section>

        {/* CLOSING BAND */}
        <section className="py-16 sm:py-24">
          <div className="mx-auto max-w-[1220px] px-5 sm:px-8 flex flex-col md:flex-row md:items-center justify-between gap-8">
            <div className="max-w-xl">
              <h2 className="text-2xl sm:text-4xl font-bold tracking-[-0.03em] text-white">
                {t.closingTitle}
              </h2>
              <p className="mt-3 text-[15px] text-neutral-400">{t.closingSub}</p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
              <Link
                href="/studio/?auth=signup"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-sky-500 hover:bg-sky-400 px-6 py-3 text-[13.5px] font-semibold text-slate-950 transition-colors"
              >
                <span>{t.ctaSignup}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => setGuestConfirmOpen(true)}
                className="inline-flex items-center justify-center rounded-full border border-white/[0.16] hover:border-white/35 px-5 py-3 text-[13.5px] font-medium text-neutral-200 hover:text-white transition-colors cursor-pointer"
              >
                {t.ctaGuest}
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* MINIMALIST FOOTER */}
      <footer className="relative z-10 border-t border-white/[0.08]">
        <div className="mx-auto max-w-[1220px] px-5 sm:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[12.5px] text-neutral-500">
          <div className="flex items-center gap-2.5">
            <WorshellLogo className="h-6 w-6 rounded" />
            <span className="text-neutral-200 font-semibold">Worshell</span>
            <span className="text-[10px] font-bold tracking-widest text-sky-400">MULTIMEDIA</span>
            <span>·</span>
            <span>{t.footerAuthor}</span>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <button
              type="button"
              onClick={() => setInstallConfirmOpen(true)}
              className="hover:text-white transition-colors cursor-pointer"
            >
              {t.footerExe}
            </button>
          </div>
        </div>
      </footer>

      {installConfirmOpen && (
        <InstallExeConfirmModal
          lang={lang}
          onClose={() => setInstallConfirmOpen(false)}
        />
      )}

      {guestConfirmOpen && (
        <GuestEntryConfirmModal
          lang={lang}
          loading={enteringGuestStudio}
          onClose={() => {
            if (!enteringGuestStudio) setGuestConfirmOpen(false);
          }}
          onConfirm={() => {
            setEnteringGuestStudio(true);
            router.push('/studio/?mode=guest');
          }}
        />
      )}
    </div>
  );
};
