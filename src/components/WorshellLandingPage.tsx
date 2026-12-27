'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Download, Menu, X } from 'lucide-react';
import { WorshellLogo } from '@/components/WorshellLogo';
import { AppLanguage, LANG_STORAGE_KEY } from '@/lib/i18n';

const DESKTOP_DOWNLOAD_URL =
  'https://github.com/yoelsiahaan551/worshipFlow/releases/latest/download/Worshell-Setup-1.0.0.exe';

interface DemoSlide {
  id: string;
  num: string;
  label: string;
  title: string;
  lines: string[];
  italic?: boolean;
}

const DEMO_SLIDES: DemoSlide[] = [
  {
    id: 'bapa',
    num: '01',
    label: 'BAIT 1',
    title: 'Bapa Engkau Sungguh Baik',
    lines: [
      'Bapa Engkau sungguh baik',
      'Kasih-Mu melimpah di hidupku',
      'Bapa ku berterima kasih',
      'Berkat-Mu hari ini yang Kau sediakan bagiku',
    ],
  },
  {
    id: 'kasih',
    num: '02',
    label: 'REFF',
    title: 'Kasih Setia-Mu',
    lines: [
      'Kasih setia-Mu yang kurasakan',
      'Lebih tinggi dari langit biru',
      'Kebaikan-Mu yang t’lah Kau nyatakan',
      'Lebih dalam dari lautan',
    ],
    italic: true,
  },
  {
    id: 'mazmur',
    num: '03',
    label: 'ALKITAB',
    title: 'Mazmur 23:1–2 (TB)',
    lines: [
      'TUHAN adalah gembalaku,',
      'takkan kekurangan aku.',
      'Ia membaringkan aku di padang',
      'yang berumput hijau.',
    ],
    italic: true,
  },
];

interface DemoBackdrop {
  id: string;
  name: string;
  background: string;
}

const DEMO_BACKDROPS: DemoBackdrop[] = [
  {
    id: 'cathedral',
    name: 'Cathedral',
    background:
      'radial-gradient(ellipse 85% 65% at 50% 0%, rgba(56,189,248,0.34), transparent 65%), radial-gradient(ellipse 65% 55% at 85% 95%, rgba(217,119,6,0.22), transparent 65%), linear-gradient(160deg, #060d1b 0%, #0b162c 52%, #11111e 100%)',
  },
  {
    id: 'midnight',
    name: 'Midnight',
    background:
      'radial-gradient(ellipse 80% 70% at 22% 15%, rgba(79,70,229,0.36), transparent 65%), radial-gradient(ellipse 70% 60% at 82% 85%, rgba(2,132,199,0.32), transparent 65%), linear-gradient(160deg, #050712 0%, #0c122d 55%, #061526 100%)',
  },
  {
    id: 'amber',
    name: 'Warm Dusk',
    background:
      'radial-gradient(ellipse 85% 65% at 50% 8%, rgba(217,119,6,0.32), transparent 65%), radial-gradient(ellipse 65% 55% at 15% 92%, rgba(190,18,60,0.2), transparent 65%), linear-gradient(160deg, #120905 0%, #1d100a 52%, #0c090e 100%)',
  },
];

const COPY = {
  id: {
    navPreview: 'Pratinjau',
    navFeatures: 'Kemampuan',
    navInstall: 'Install (.exe)',
    navLogin: 'Masuk',
    navSignup: 'Daftar',
    heroKicker: 'WORSHELL MULTIMEDIA — WEB & WINDOWS',
    heroTitleLead: 'Presentasi ibadah yang tenang,',
    heroTitleAccent: 'presisi, dan langsung tayang.',
    heroBody:
      'Kelola lirik pujian, ayat Alkitab, jadwal ibadah, hingga layar proyektor terpisah dari browser atau aplikasi Windows. Tanpa pengaturan rumit, siap dipakai tim multimedia gereja.',
    ctaSignup: 'Daftar Akun Cloud',
    ctaGuest: 'Masuk Tanpa Akun',
    ctaExeLink: 'Unduh versi Windows (.exe)',
    stageLive: 'LIVE OUTPUT',
    stageCleared: 'Layar Bersih',
    stageBtnLyrics: 'Lirik',
    stageBtnClear: 'Clear',
    stagePrompt: 'Klik slide di kanan atau ganti latar untuk mencoba transisi proyektor.',
    specLabel: 'KEMAMPUAN UTAMA',
    specHeading: 'Dirancang untuk alur ibadah yang sesungguhnya.',
    capabilities: [
      {
        num: '01',
        title: '4.200+ Katalog Lagu & Pencarian Instan',
        desc: 'Cari berdasarkan judul atau sepenggal lirik dalam sekejap. Dilengkapi filter aman gereja serta editor lirik langsung di layar kerja.',
      },
      {
        num: '02',
        title: 'Proyektor Dual-Screen & Transisi Halus',
        desc: 'Pisahkan tampilan operator dan layar jemaat. Perpindahan bait maupun latar video berjalan dengan crossfade halus tanpa berkedip.',
      },
      {
        num: '03',
        title: 'Alkitab Multi-Terjemahan',
        desc: 'Buka dan tayangkan ayat Alkitab (TB, BIS, FAYH, NIV, KJV) langsung dari kolom pencarian kitab, pasal, dan ayat.',
      },
      {
        num: '04',
        title: 'Impor EasyWorship, PPTX & Media',
        desc: 'Pindah dari perangkat lunak lama tanpa mengetik ulang. Impor file EasyWorship, PowerPoint, gambar, video MP4, hingga tautan YouTube.',
      },
      {
        num: '05',
        title: 'Sinkronisasi Cloud & Mode Offline',
        desc: 'Masuk dengan akun Google agar lagu dan jadwal tersimpan di akun gereja Anda. Tetap berjalan lancar saat koneksi internet terputus.',
      },
      {
        num: '06',
        title: 'Ekspor PPTX, PDF, TXT & Backup',
        desc: 'Simpan susunan ibadah menjadi slide PowerPoint, lembar PDF siap cetak untuk WL dan pemusik, teks biasa, atau paket cadangan.',
      },
    ],
    installKicker: 'APLIKASI WINDOWS (.EXE)',
    installHeading: 'Pasang di komputer proyektor gereja.',
    installIntro:
      'Selain versi web, Worshell tersedia sebagai aplikasi desktop Windows agar kabel HDMI proyektor otomatis terdeteksi dalam layar penuh tanpa tampilan browser.',
    installBtn: 'Unduh Worshell-Setup-1.0.0.exe',
    installMeta: 'Windows 10 / 11 (64-bit) · Berjalan offline · Sinkron dengan akun Web',
    installStepsLabel: 'CARA INSTALL',
    installSteps: [
      {
        num: '01',
        title: 'Unduh file installer',
        desc: 'Klik tombol unduh di samping untuk menyimpan Worshell-Setup-1.0.0.exe ke folder Downloads komputer Anda.',
      },
      {
        num: '02',
        title: 'Jalankan setup (lewati Windows SmartScreen)',
        desc: 'Klik ganda file tersebut. Jika muncul layar biru "Windows protected your PC", klik More info lalu pilih Run anyway.',
      },
      {
        num: '03',
        title: 'Hubungkan proyektor & jalankan',
        desc: 'Tekan Win + P lalu pilih Extend. Buka Worshell dari Desktop — layar jemaat akan tampil penuh otomatis di Monitor 2.',
      },
    ],
    installSyncNote:
      'Login dengan akun Google atau email yang sama di Web dan Windows (.exe) agar seluruh lagu, jadwal, dan warta tetap sinkron.',
    closingTitle: 'Siap dipakai untuk ibadah Minggu ini.',
    closingSub: 'Daftar gratis untuk sinkronisasi Cloud, atau langsung masuk tanpa akun.',
    footerAuthor: 'Yoel Siahaan',
    footerStudio: 'Studio Web',
    footerProjector: 'Proyektor',
    footerExe: 'Windows (.exe)',
  },
  en: {
    navPreview: 'Preview',
    navFeatures: 'Capabilities',
    navInstall: 'Install (.exe)',
    navLogin: 'Log In',
    navSignup: 'Sign Up',
    heroKicker: 'WORSHELL MULTIMEDIA — WEB & WINDOWS',
    heroTitleLead: 'Worship presentation built for',
    heroTitleAccent: 'clarity, calm, and zero friction.',
    heroBody:
      'Manage worship lyrics, Bible passages, service schedules, and a clean dual-screen projector output directly from your browser or the Windows desktop app.',
    ctaSignup: 'Create Cloud Account',
    ctaGuest: 'Continue Without Account',
    ctaExeLink: 'Download for Windows (.exe)',
    stageLive: 'LIVE OUTPUT',
    stageCleared: 'Screen Cleared',
    stageBtnLyrics: 'Lyrics',
    stageBtnClear: 'Clear',
    stagePrompt: 'Select a slide on the right or switch backdrops to preview stage transitions.',
    specLabel: 'CORE CAPABILITIES',
    specHeading: 'Designed around real Sunday production workflows.',
    capabilities: [
      {
        num: '01',
        title: '4,200+ Worship Catalog & Instant Search',
        desc: 'Search by title or lyric fragment in milliseconds, paired with a church-safe content filter and inline lyric editing.',
      },
      {
        num: '02',
        title: 'Dual-Screen Output & Smooth Dissolve',
        desc: 'Separate operator controls from the congregation screen. Background and verse changes crossfade smoothly without flicker.',
      },
      {
        num: '03',
        title: 'Multi-Translation Scripture',
        desc: 'Look up and project verses across TB, BIS, FAYH, NIV, and KJV directly from the scripture rail.',
      },
      {
        num: '04',
        title: 'EasyWorship, PPTX & Media Import',
        desc: 'Migrate without retyping. Import EasyWorship schedules, PowerPoint decks, images, MP4 loops, and YouTube links.',
      },
      {
        num: '05',
        title: 'Cloud Sync & Offline Reliability',
        desc: 'Sign in with Google to sync songs and schedules across church laptops while staying dependable even when Wi-Fi drops.',
      },
      {
        num: '06',
        title: 'Export to PPTX, PDF, TXT & Backup',
        desc: 'Export your setlist as PowerPoint slides, printable lyric sheets for worship leaders and musicians, plain text, or backup packs.',
      },
    ],
    installKicker: 'WINDOWS DESKTOP (.EXE)',
    installHeading: 'Install on your church projection PC.',
    installIntro:
      'Alongside the web studio, Worshell ships as a native Windows desktop app that automatically detects your HDMI projector and opens clean fullscreen on Monitor 2.',
    installBtn: 'Download Worshell-Setup-1.0.0.exe',
    installMeta: 'Windows 10 / 11 (64-bit) · Works offline · Syncs with your Web account',
    installStepsLabel: 'INSTALLATION STEPS',
    installSteps: [
      {
        num: '01',
        title: 'Download the installer',
        desc: 'Click the download button to save Worshell-Setup-1.0.0.exe to your computer.',
      },
      {
        num: '02',
        title: 'Run setup (Windows SmartScreen)',
        desc: 'Open the downloaded file. If Windows shows "Windows protected your PC", click More info and then Run anyway.',
      },
      {
        num: '03',
        title: 'Connect your projector',
        desc: 'Press Win + P and select Extend. Launch Worshell from your Desktop — the congregation display opens fullscreen on Monitor 2.',
      },
    ],
    installSyncNote:
      'Sign in with the same Google or email account on Web and Windows (.exe) to keep songs, schedules, and notices synced.',
    closingTitle: 'Ready for this Sunday’s service.',
    closingSub: 'Create a free Cloud account to sync across devices, or start without an account.',
    footerAuthor: 'Yoel Siahaan',
    footerStudio: 'Web Studio',
    footerProjector: 'Projector',
    footerExe: 'Windows (.exe)',
  },
} as const;

export const WorshellLandingPage: React.FC = () => {
  const [lang, setLang] = useState<AppLanguage>('id');
  const [activeSlideId, setActiveSlideId] = useState<string>(DEMO_SLIDES[0].id);
  const [activeBackdropId, setActiveBackdropId] = useState<string>(DEMO_BACKDROPS[0].id);
  const [clearText, setClearText] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [forwarding, setForwarding] = useState(false);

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
  const activeSlide = DEMO_SLIDES.find((s) => s.id === activeSlideId) || DEMO_SLIDES[0];
  const activeBackdrop =
    DEMO_BACKDROPS.find((b) => b.id === activeBackdropId) || DEMO_BACKDROPS[0];

  if (forwarding) {
    return (
      <div className="min-h-screen bg-[#070708] text-white flex flex-col items-center justify-center gap-3">
        <WorshellLogo className="h-11 w-11 animate-pulse" />
        <p className="text-xs font-mono tracking-wider uppercase text-neutral-500">
          Opening Worshell Studio...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#070708] text-neutral-100 selection:bg-white selection:text-black">
      {/* ARCHITECTURAL TOP NAVBAR */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#070708]/90 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-15 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <WorshellLogo className="h-8 w-8 rounded-md" />
            <span className="font-semibold text-[15.5px] tracking-tight text-white">
              Worshell
            </span>
          </Link>

          <nav
            aria-label="Navigasi"
            className="hidden md:flex items-center gap-8 text-[13px] text-neutral-400"
          >
            <a href="#preview" className="hover:text-white transition-colors">
              {t.navPreview}
            </a>
            <a href="#features" className="hover:text-white transition-colors">
              {t.navFeatures}
            </a>
            <a href="#install-exe" className="hover:text-white transition-colors">
              {t.navInstall}
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5">
            {/* Minimal ID/EN Toggle */}
            <div
              role="group"
              aria-label="Language"
              className="hidden sm:inline-flex items-center border border-white/[0.1] rounded-md text-[11px] font-mono overflow-hidden"
            >
              <button
                type="button"
                onClick={() => switchLang('id')}
                className={`px-2 py-1 transition-colors cursor-pointer ${
                  lang === 'id' ? 'bg-white/[0.12] text-white' : 'text-neutral-500 hover:text-neutral-200'
                }`}
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => switchLang('en')}
                className={`px-2 py-1 transition-colors cursor-pointer ${
                  lang === 'en' ? 'bg-white/[0.12] text-white' : 'text-neutral-500 hover:text-neutral-200'
                }`}
              >
                EN
              </button>
            </div>

            <Link
              href="/studio/?auth=login"
              className="inline-flex items-center justify-center rounded-md border border-white/[0.14] hover:border-white/30 px-3 sm:px-3.5 py-1.5 text-[12.5px] sm:text-[13px] font-medium text-neutral-200 hover:text-white transition-colors"
            >
              {t.navLogin}
            </Link>

            <Link
              href="/studio/?auth=signup"
              className="inline-flex items-center justify-center rounded-md bg-white hover:bg-neutral-200 px-3.5 sm:px-4 py-1.5 text-[12.5px] sm:text-[13px] font-semibold text-black transition-colors"
            >
              {t.navSignup}
            </Link>

            {/* Mobile Nav Menu Trigger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Menu"
              className="md:hidden inline-flex items-center justify-center h-8 w-8 rounded-md border border-white/[0.12] text-neutral-300 hover:text-white cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Clean Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-white/[0.08] bg-[#0a0a0c] px-4 py-4 space-y-3">
            <div className="flex flex-col space-y-2.5 text-[14px] text-neutral-300">
              <a
                href="#preview"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1 hover:text-white"
              >
                {t.navPreview}
              </a>
              <a
                href="#features"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1 hover:text-white"
              >
                {t.navFeatures}
              </a>
              <a
                href="#install-exe"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1 hover:text-white"
              >
                {t.navInstall}
              </a>
            </div>
            <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between">
              <span className="text-[11px] font-mono uppercase tracking-wider text-neutral-500">
                Bahasa / Language
              </span>
              <div className="inline-flex items-center border border-white/[0.12] rounded-md text-[11px] font-mono overflow-hidden">
                <button
                  type="button"
                  onClick={() => switchLang('id')}
                  className={`px-2.5 py-1 cursor-pointer ${
                    lang === 'id' ? 'bg-white/[0.14] text-white' : 'text-neutral-400'
                  }`}
                >
                  ID
                </button>
                <button
                  type="button"
                  onClick={() => switchLang('en')}
                  className={`px-2.5 py-1 cursor-pointer ${
                    lang === 'en' ? 'bg-white/[0.14] text-white' : 'text-neutral-400'
                  }`}
                >
                  EN
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      <main>
        {/* EDITORIAL ASYMMETRIC HERO */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 pt-12 sm:pt-20 pb-10 sm:pb-14">
          <p className="font-mono text-[11px] tracking-[0.14em] uppercase text-neutral-500 mb-5">
            {t.heroKicker}
          </p>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-end">
            <div className="lg:col-span-7">
              <h1 className="text-[34px] sm:text-5xl lg:text-[56px] font-semibold tracking-[-0.035em] leading-[1.06] text-white">
                {t.heroTitleLead}{' '}
                <span className="font-brush italic font-medium text-neutral-200 tracking-[-0.01em] text-[1.06em]">
                  {t.heroTitleAccent}
                </span>
              </h1>
            </div>

            <div className="lg:col-span-5 flex flex-col gap-5">
              <p className="text-[14.5px] sm:text-[15.5px] leading-relaxed text-neutral-400">
                {t.heroBody}
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <Link
                  href="/studio/?auth=signup"
                  className="inline-flex items-center justify-center gap-2 rounded-md bg-white hover:bg-neutral-200 px-5 py-2.5 text-[13.5px] font-semibold text-black transition-colors"
                >
                  <span>{t.ctaSignup}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>

                <Link
                  href="/studio/"
                  className="inline-flex items-center justify-center gap-1.5 rounded-md border border-white/[0.16] hover:border-white/35 px-4 py-2.5 text-[13.5px] font-medium text-neutral-200 hover:text-white transition-colors"
                >
                  <span>{t.ctaGuest}</span>
                </Link>
              </div>

              <div className="flex items-center gap-4 text-[12.5px]">
                <a
                  href="#install-exe"
                  className="inline-flex items-center gap-1.5 text-neutral-400 hover:text-white underline underline-offset-4 decoration-white/25 hover:decoration-white transition-colors"
                >
                  <span>{t.ctaExeLink}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* INTERACTIVE STAGE MONITOR (ARCHITECTURAL FRAME — NO GIMMICKS) */}
        <section id="preview" className="mx-auto max-w-6xl px-4 sm:px-6 pb-16 sm:pb-24">
          <div className="border border-white/[0.1] bg-[#0b0b0d]">
            {/* Minimal Broadcast Status Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 sm:px-4 py-2.5 border-b border-white/[0.08] text-[11px] font-mono text-neutral-400">
              <div className="flex items-center gap-3 min-w-0">
                <span className="inline-flex items-center gap-1.5 text-neutral-200 shrink-0">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      clearText ? 'bg-neutral-500' : 'bg-emerald-400'
                    }`}
                  />
                  {t.stageLive}
                </span>
                <span className="text-neutral-600">/</span>
                <span className="truncate text-neutral-300">{activeSlide.title}</span>
              </div>
              <span className="hidden md:inline text-neutral-500">{t.stagePrompt}</span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* 16:9 Live Projector Canvas */}
              <div className="lg:col-span-8 p-3 sm:p-4 lg:border-r border-white/[0.08] flex flex-col gap-3">
                <div className="relative aspect-video w-full overflow-hidden border border-white/[0.1] bg-black">
                  {DEMO_BACKDROPS.map((bg) => (
                    <div
                      key={bg.id}
                      className="absolute inset-0 transition-opacity duration-1000 ease-in-out"
                      style={{
                        background: bg.background,
                        opacity: activeBackdrop.id === bg.id ? 1 : 0,
                      }}
                    />
                  ))}

                  <div className="relative z-10 h-full w-full flex items-center justify-center px-5 sm:px-10 text-center">
                    {clearText ? (
                      <span className="font-mono text-[11px] uppercase tracking-widest text-white/50">
                        {t.stageCleared}
                      </span>
                    ) : (
                      <div key={activeSlide.id} className="space-y-1 sm:space-y-2 animate-fade-in">
                        {activeSlide.lines.map((line, i) => (
                          <p
                            key={i}
                            className={`text-white leading-snug drop-shadow-[0_3px_14px_rgba(0,0,0,0.85)] ${
                              activeSlide.italic
                                ? 'font-brush italic font-semibold text-lg sm:text-2xl md:text-[30px]'
                                : 'font-semibold text-sm sm:text-xl md:text-[23px] tracking-tight'
                            }`}
                          >
                            {line}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Tactile Studio Control Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[12px]">
                  <div className="inline-flex items-center border border-white/[0.1] rounded-md overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setClearText(false)}
                      className={`px-3 py-1.5 font-medium transition-colors cursor-pointer ${
                        !clearText
                          ? 'bg-white text-black'
                          : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      {t.stageBtnLyrics}
                    </button>
                    <button
                      type="button"
                      onClick={() => setClearText(true)}
                      className={`px-3 py-1.5 font-medium border-l border-white/[0.1] transition-colors cursor-pointer ${
                        clearText
                          ? 'bg-white text-black'
                          : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      {t.stageBtnClear}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {DEMO_BACKDROPS.map((bg) => (
                      <button
                        key={bg.id}
                        type="button"
                        onClick={() => setActiveBackdropId(bg.id)}
                        className={`px-2.5 py-1.5 rounded-md font-mono text-[11px] border transition-colors cursor-pointer ${
                          activeBackdrop.id === bg.id
                            ? 'border-white/45 bg-white/[0.1] text-white'
                            : 'border-white/[0.08] text-neutral-400 hover:text-white hover:border-white/20'
                        }`}
                      >
                        {bg.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Slide Queue Rail */}
              <div className="lg:col-span-4 border-t lg:border-t-0 border-white/[0.08] divide-y divide-white/[0.08] flex flex-col justify-between">
                <div className="divide-y divide-white/[0.08]">
                  {DEMO_SLIDES.map((slide) => {
                    const isActive = slide.id === activeSlide.id && !clearText;
                    return (
                      <button
                        key={slide.id}
                        type="button"
                        onClick={() => {
                          setActiveSlideId(slide.id);
                          setClearText(false);
                        }}
                        className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                          isActive ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 font-mono text-[10.5px] mb-1">
                          <span className={isActive ? 'text-white' : 'text-neutral-500'}>
                            {slide.num} — {slide.label}
                          </span>
                          {isActive && <span className="text-emerald-400">ON AIR</span>}
                        </div>
                        <div className="text-[13.5px] font-medium text-white truncate">
                          {slide.title}
                        </div>
                        <p className="mt-1 text-[12px] text-neutral-500 line-clamp-2 leading-snug">
                          {slide.lines[0]} / {slide.lines[1]}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="p-4 bg-[#08080a] flex flex-col gap-2">
                  <Link
                    href="/studio/?auth=signup"
                    className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-white hover:bg-neutral-200 px-4 py-2.5 text-[13px] font-semibold text-black transition-colors"
                  >
                    <span>{t.ctaSignup}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <Link
                    href="/studio/"
                    className="w-full inline-flex items-center justify-center rounded-md border border-white/[0.12] hover:border-white/30 px-4 py-2 text-[12.5px] font-medium text-neutral-300 hover:text-white transition-colors"
                  >
                    {t.ctaGuest}
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SWISS-GRID CAPABILITY MATRIX (ZERO ICON BOXES, ZERO PILL BADGES) */}
        <section id="features" className="border-t border-white/[0.08]">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-16 sm:py-24">
            <div className="max-w-2xl mb-10 sm:mb-14">
              <p className="font-mono text-[11px] tracking-[0.14em] uppercase text-neutral-500">
                {t.specLabel}
              </p>
              <h2 className="mt-3 text-2xl sm:text-4xl font-semibold tracking-[-0.03em] text-white">
                {t.specHeading}
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 border-t border-l border-white/[0.08]">
              {t.capabilities.map((cap) => (
                <div
                  key={cap.num}
                  className="border-r border-b border-white/[0.08] p-6 sm:p-7 hover:bg-white/[0.02] transition-colors"
                >
                  <span className="font-mono text-[11px] text-neutral-500">{cap.num}</span>
                  <h3 className="mt-3 text-[16px] font-semibold tracking-tight text-white">
                    {cap.title}
                  </h3>
                  <p className="mt-2.5 text-[13.5px] leading-relaxed text-neutral-400">
                    {cap.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* WINDOWS DESKTOP (.EXE) & INSTALLATION GUIDE — EDITORIAL SPLIT */}
        <section id="install-exe" className="border-t border-white/[0.08]">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-16 sm:py-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
              {/* Left: Desktop App Overview & Direct Download */}
              <div className="lg:col-span-5">
                <p className="font-mono text-[11px] tracking-[0.14em] uppercase text-neutral-500">
                  {t.installKicker}
                </p>
                <h2 className="mt-3 text-2xl sm:text-4xl font-semibold tracking-[-0.03em] text-white leading-tight">
                  {t.installHeading}
                </h2>
                <p className="mt-4 text-[14.5px] leading-relaxed text-neutral-400">
                  {t.installIntro}
                </p>

                <div className="mt-7">
                  <a
                    href={DESKTOP_DOWNLOAD_URL}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-md bg-white hover:bg-neutral-200 px-5 py-3 text-[13.5px] font-semibold text-black transition-colors"
                  >
                    <Download className="h-4 w-4" />
                    <span>{t.installBtn}</span>
                  </a>
                  <p className="mt-3 font-mono text-[11.5px] text-neutral-500">
                    {t.installMeta}
                  </p>
                </div>
              </div>

              {/* Right: Clean Numbered Installation Steps */}
              <div className="lg:col-span-7 border-t border-white/[0.08] lg:border-t-0">
                <p className="font-mono text-[11px] tracking-[0.14em] uppercase text-neutral-500 pt-6 lg:pt-0 pb-4 border-b border-white/[0.08]">
                  {t.installStepsLabel}
                </p>

                <ol className="divide-y divide-white/[0.08]">
                  {t.installSteps.map((step) => (
                    <li
                      key={step.num}
                      className="py-5 grid grid-cols-[2.25rem_1fr] gap-3 sm:gap-4 items-baseline"
                    >
                      <span className="font-mono text-[12px] text-neutral-500">{step.num}</span>
                      <div>
                        <h3 className="text-[15px] font-semibold text-white">{step.title}</h3>
                        <p className="mt-1.5 text-[13.5px] leading-relaxed text-neutral-400">
                          {step.desc}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>

                <p className="mt-4 pt-4 border-t border-white/[0.08] text-[13px] leading-relaxed text-neutral-500">
                  {t.installSyncNote}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* QUIET EDITORIAL CLOSING BAND */}
        <section className="border-t border-white/[0.08]">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-16 sm:py-20 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.03em] text-white">
                {t.closingTitle}
              </h2>
              <p className="mt-2 text-[14.5px] text-neutral-400">{t.closingSub}</p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
              <Link
                href="/studio/?auth=signup"
                className="inline-flex items-center justify-center gap-2 rounded-md bg-white hover:bg-neutral-200 px-5 py-2.5 text-[13.5px] font-semibold text-black transition-colors"
              >
                <span>{t.ctaSignup}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/studio/"
                className="inline-flex items-center justify-center rounded-md border border-white/[0.16] hover:border-white/35 px-4 py-2.5 text-[13.5px] font-medium text-neutral-200 hover:text-white transition-colors"
              >
                {t.ctaGuest}
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* MINIMALIST FOOTER */}
      <footer className="border-t border-white/[0.08]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[12.5px] text-neutral-500">
          <div className="flex items-center gap-2.5">
            <WorshellLogo className="h-6 w-6 rounded" />
            <span className="text-neutral-300 font-medium">Worshell</span>
            <span>·</span>
            <span>{t.footerAuthor}</span>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <Link href="/studio/" className="hover:text-white transition-colors">
              {t.footerStudio}
            </Link>
            <Link href="/projector/" className="hover:text-white transition-colors">
              {t.footerProjector}
            </Link>
            <a href={DESKTOP_DOWNLOAD_URL} className="hover:text-white transition-colors">
              {t.footerExe}
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
