'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Check,
  Cloud,
  Download,
  FileSpreadsheet,
  FolderInput,
  Globe,
  Layers,
  MonitorPlay,
  Music,
  Play,
  Radio,
  ShieldCheck,
  Sparkles,
  Tv,
  WifiOff,
  Zap,
} from 'lucide-react';
import { WorshellLogo } from '@/components/WorshellLogo';
import { AppLanguage, LANG_STORAGE_KEY } from '@/lib/i18n';

const DESKTOP_DOWNLOAD_URL =
  'https://github.com/yoelsiahaan551/worshipFlow/releases/latest/download/Worshell-Setup-1.0.0.exe';

interface DemoSlide {
  id: string;
  tag: string;
  title: string;
  subtitle: string;
  lines: string[];
  serif?: boolean;
}

const DEMO_SLIDES: DemoSlide[] = [
  {
    id: 'bapa',
    tag: 'BAIT 1',
    title: 'Bapa Engkau Sungguh Baik',
    subtitle: 'Nikita • Pujian',
    lines: [
      'Bapa Engkau sungguh baik',
      'Kasih-Mu melimpah di hidupku',
      'Bapa ku berterima kasih',
      'Berkat-Mu hari ini yang Kau sediakan bagiku',
    ],
  },
  {
    id: 'kasih',
    tag: 'REFF',
    title: 'Kasih Setia-Mu',
    subtitle: 'Pujian Rohani',
    lines: [
      'Kasih setia-Mu yang kurasakan',
      'Lebih tinggi dari langit biru',
      'Kebaikan-Mu yang t’lah Kau nyatakan',
      'Lebih dalam dari lautan',
    ],
    serif: true,
  },
  {
    id: 'mazmur',
    tag: 'ALKITAB',
    title: 'Mazmur 23:1–2 (TB)',
    subtitle: 'Alkitab Terjemahan Baru',
    lines: [
      'TUHAN adalah gembalaku,',
      'takkan kekurangan aku.',
      'Ia membaringkan aku di padang',
      'yang berumput hijau.',
    ],
    serif: true,
  },
];

interface DemoBackdrop {
  id: string;
  name: string;
  gradient: string;
  glowA: string;
  glowB: string;
  swatch: string;
}

const DEMO_BACKDROPS: DemoBackdrop[] = [
  {
    id: 'cathedral',
    name: 'Cathedral Light',
    gradient:
      'radial-gradient(ellipse 85% 70% at 50% 0%, rgba(56,189,248,0.42), transparent 65%), radial-gradient(ellipse 70% 60% at 85% 95%, rgba(245,158,11,0.28), transparent 65%), linear-gradient(155deg, #071226 0%, #0d1b38 48%, #15142b 100%)',
    glowA: 'rgba(56,189,248,0.35)',
    glowB: 'rgba(251,191,36,0.22)',
    swatch: 'from-sky-400 via-blue-700 to-amber-500',
  },
  {
    id: 'electric',
    name: 'Midnight Praise',
    gradient:
      'radial-gradient(ellipse 80% 70% at 25% 15%, rgba(99,102,241,0.45), transparent 65%), radial-gradient(ellipse 70% 60% at 80% 85%, rgba(14,165,233,0.38), transparent 65%), linear-gradient(160deg, #06081a 0%, #0e1437 52%, #07192f 100%)',
    glowA: 'rgba(99,102,241,0.36)',
    glowB: 'rgba(14,165,233,0.3)',
    swatch: 'from-indigo-500 via-sky-500 to-cyan-400',
  },
  {
    id: 'golden',
    name: 'Golden Glory',
    gradient:
      'radial-gradient(ellipse 85% 65% at 50% 10%, rgba(251,191,36,0.36), transparent 65%), radial-gradient(ellipse 65% 55% at 15% 90%, rgba(244,63,94,0.24), transparent 65%), linear-gradient(155deg, #160c07 0%, #24140d 50%, #100c14 100%)',
    glowA: 'rgba(251,191,36,0.32)',
    glowB: 'rgba(244,63,94,0.2)',
    swatch: 'from-amber-400 via-orange-600 to-rose-700',
  },
];

const COPY = {
  id: {
    navFeatures: 'Fitur',
    navPreview: 'Pratinjau',
    navSteps: 'Cara Pakai',
    navDesktop: 'Install (.exe)',
    navLogin: 'Masuk',
    navSignup: 'Daftar',
    downloadExe: 'Download Windows (.exe)',
    heroBadge: 'Gratis untuk Tim Multimedia Gereja • Web & Windows',
    heroTitle1: 'Presentasi Ibadah Modern,',
    heroTitle2: 'Tanpa Ribet & Langsung Tayang.',
    heroSubtitle:
      'Tampilkan lirik pujian, ayat Alkitab, background video HD, dan layar proyektor terpisah langsung dari browser atau aplikasi Windows — siap dipakai ibadah Minggu dalam hitungan detik.',
    ctaPrimary: 'Daftar Gratis (Cloud Sync)',
    ctaSecondary: 'Masuk Tanpa Akun',
    ctaDownloadNote: 'Download Aplikasi Windows (.exe)',
    ctaInstallGuide: 'Lihat cara install',
    previewCtaPrimary: 'Daftar / Masuk Akun Cloud',
    previewCtaGuest: 'Atau langsung masuk tanpa akun',
    trustItems: [
      '4.200+ Lagu Rohani',
      'Alkitab TB, BIS & NIV',
      'Proyektor 2 Layar',
      'Cloud Sync & Offline',
      'Impor EasyWorship & PPT',
    ],
    previewHeaderLabel: 'COBA LANGSUNG DI SINI',
    previewHint: 'Klik slide atau ganti background di bawah untuk melihat kehalusan transisi proyektor.',
    previewLiveBadge: 'LIVE PROYEKTOR',
    previewCleared: 'Layar Bersih (Hanya Background)',
    previewLyricsBtn: 'Lirik',
    previewClearBtn: 'Clear',
    previewBgLabel: 'Ganti Background',
    featuresEyebrow: 'FITUR LENGKAP STUDIO',
    featuresTitle: 'Semua yang dibutuhkan multimedia gereja dalam satu tempat.',
    featuresSubtitle:
      'Dirancang khusus agar operator baru maupun berpengalaman bisa melayani dengan tenang tanpa takut salah klik saat ibadah berlangsung.',
    features: [
      {
        title: '4.200+ Lagu Rohani & Pencarian Cepat',
        desc: 'Cari berdasarkan judul atau sepenggal lirik secara instan. Dilengkapi filter aman gereja serta editor lirik langsung.',
        badge: 'Pustaka Lengkap',
      },
      {
        title: 'Proyektor 2 Layar & Transisi Halus',
        desc: 'Pisahkan tampilan operator dan layar jemaat. Ganti background maupun bait dengan crossfade sinematik yang presisi.',
        badge: 'Dual Screen',
      },
      {
        title: 'Alkitab Digital Multi-Terjemahan',
        desc: 'Tampilkan ayat Alkitab TB, BIS, FAYH, NIV, dan KJV langsung dari kolom pencarian kitab, pasal, dan ayat.',
        badge: 'Alkitab',
      },
      {
        title: 'Impor EasyWorship, PPTX & Media',
        desc: 'Migrasi mudah dari software lama — impor jadwal EasyWorship, slide PowerPoint, video MP4, gambar, hingga YouTube.',
        badge: 'Migrasi Mudah',
      },
      {
        title: 'Sinkronisasi Cloud & Tetap Jalan Offline',
        desc: 'Masuk dengan akun Google agar lagu, jadwal, dan warta tersimpan di akun gereja. Tetap aman tayang meski Wi-Fi putus.',
        badge: 'Offline Ready',
      },
      {
        title: 'Ekspor PPTX, PDF, TXT & Backup',
        desc: 'Bagikan jadwal ibadah sebagai PowerPoint, lembar PDF siap cetak untuk WL & pemusik, teks lirik, atau paket backup.',
        badge: 'Multi-Format',
      },
    ],
    stepsEyebrow: 'ALUR CEPAT',
    stepsTitle: 'Siap ibadah dalam 3 langkah sederhana.',
    steps: [
      {
        num: '01',
        title: 'Susun Jadwal & Lirik',
        desc: 'Pilih lagu dari ribuan katalog, tambah ayat Alkitab, atau impor file PPT/EasyWorship Anda.',
      },
      {
        num: '02',
        title: 'Colok Kabel Proyektor',
        desc: 'Atur Windows ke mode Extend lalu klik Tayangkan ke Proyektor — jemaat hanya melihat layar bersih.',
      },
      {
        num: '03',
        title: 'Kontrol Live dengan Tenang',
        desc: 'Pindah slide dengan tombol panah, ganti background halus, atau nyalakan countdown & sambutan dalam 1 klik.',
      },
    ],
    platformEyebrow: 'WEB & DESKTOP WINDOWS',
    platformTitle: 'Pilih cara pakai yang paling nyaman untuk gereja Anda.',
    webCardTag: 'TANPA INSTALL',
    webCardTitle: 'Worshell Web Studio',
    webCardDesc:
      'Langsung buka dari Chrome atau Edge di laptop apa saja. Cocok untuk persiapan jadwal dari rumah, latihan tim pujian, maupun ibadah live.',
    webBullets: [
      'Akses instan tanpa instalasi apa pun',
      'Otomatis selalu dapat pembaruan terbaru',
      'Sinkronisasi akun Google di semua perangkat',
    ],
    webCta: 'Daftar & Masuk Cloud',
    webGuestCta: 'Masuk Tanpa Akun',
    exeCardTag: 'REKOMENDASI PROYEKTOR GEREJA',
    exeCardTitle: 'Worshell Desktop (.exe)',
    exeCardDesc:
      'Aplikasi Windows resmi dengan kontrol multi-monitor native. Colok kabel HDMI proyektor, langsung fullscreen otomatis ke Monitor 2.',
    exeBullets: [
      'Deteksi otomatis kabel HDMI Monitor 2',
      'Fullscreen bersih tanpa bar browser',
      'Berjalan penuh 100% offline saat ibadah',
    ],
    exeCta: 'Download Windows (.exe)',
    installGuideEyebrow: 'PANDUAN INSTALASI WINDOWS',
    installGuideTitle: 'Cara Install Worshell Desktop (.exe)',
    installGuideBadge: 'Windows 10 / 11 (64-bit) • Gratis • Bisa Offline',
    installSteps: [
      {
        num: '1',
        title: 'Unduh File Installer',
        desc: 'Klik tombol Download Windows (.exe) di atas untuk mengunduh file Worshell-Setup-1.0.0.exe ke komputer gereja Anda.',
      },
      {
        num: '2',
        title: 'Jalankan Setup (Tips SmartScreen)',
        desc: 'Buka file yang sudah diunduh. Jika muncul layar biru "Windows protected your PC", klik More info lalu pilih Run anyway — aplikasi ini aman & resmi dari Worshell.',
      },
      {
        num: '3',
        title: 'Siap Pakai & Colok Proyektor',
        desc: 'Shortcut Worshell Multimedia otomatis muncul di Desktop. Tekan Win + P lalu pilih Extend agar proyektor langsung tampil fullscreen bersih di Monitor 2.',
      },
    ],
    installCloudTip:
      'Tips: Data lagu & jadwal di versi Web dan aplikasi Windows (.exe) bisa langsung tersinkron otomatis cukup dengan login menggunakan akun Google atau email yang sama.',
    finalTitle: 'Siap melayani ibadah Minggu ini dengan tampilan lebih rapi?',
    finalDesc:
      'Daftar akun Cloud gratis untuk sinkronisasi antar laptop gereja, atau langsung pakai tanpa akun jika hanya ingin mode lokal.',
    finalCta: 'Daftar / Masuk Akun Cloud',
    finalGuestCta: 'Masuk Tanpa Akun',
    footerMadeBy: 'Dibuat dengan dedikasi untuk pelayanan gereja oleh',
    footerOpenApp: 'Buka Studio Web',
    footerProjector: 'Layar Proyektor',
    footerDownload: 'Download Windows (.exe)',
  },
  en: {
    navFeatures: 'Features',
    navPreview: 'Preview',
    navSteps: 'How It Works',
    navDesktop: 'Install (.exe)',
    navLogin: 'Log In',
    navSignup: 'Sign Up',
    downloadExe: 'Download Windows (.exe)',
    heroBadge: 'Free for Church Multimedia Teams • Web & Windows',
    heroTitle1: 'Modern Worship Presentation,',
    heroTitle2: 'Effortless & Ready to Project.',
    heroSubtitle:
      'Project worship lyrics, Bible verses, HD motion backgrounds, and a clean dual-screen projector output directly from your browser or Windows desktop app.',
    ctaPrimary: 'Sign Up Free (Cloud Sync)',
    ctaSecondary: 'Continue Without Account',
    ctaDownloadNote: 'Download Windows App (.exe)',
    ctaInstallGuide: 'Install guide',
    previewCtaPrimary: 'Sign Up / Log In Cloud',
    previewCtaGuest: 'Or enter without an account',
    trustItems: [
      '4,200+ Worship Songs',
      'Multi-Version Bible',
      'Dual-Screen Projector',
      'Cloud Sync & Offline',
      'EasyWorship & PPT Import',
    ],
    previewHeaderLabel: 'INTERACTIVE STAGE PREVIEW',
    previewHint: 'Click any slide or switch backgrounds below to preview smooth stage transitions.',
    previewLiveBadge: 'LIVE PROJECTOR',
    previewCleared: 'Screen Cleared (Background Only)',
    previewLyricsBtn: 'Lyrics',
    previewClearBtn: 'Clear',
    previewBgLabel: 'Switch Background',
    featuresEyebrow: 'BUILT FOR SUNDAY MORNING',
    featuresTitle: 'Everything your church media team needs in one place.',
    featuresSubtitle:
      'Designed so both volunteers and seasoned operators can lead worship visuals smoothly without stressful misclicks.',
    features: [
      {
        title: '4,200+ Worship Songs & Instant Search',
        desc: 'Search by title or lyric fragment in milliseconds, protected by a church-safe content filter and live editor.',
        badge: 'Rich Library',
      },
      {
        title: 'Dual-Screen Projector & Smooth Dissolve',
        desc: 'Keep controls private on your monitor while the congregation sees cinematic background and text crossfades.',
        badge: 'Dual Screen',
      },
      {
        title: 'Multi-Translation Digital Bible',
        desc: 'Look up any book, chapter, and verse across TB, BIS, FAYH, NIV, and KJV and project instantly.',
        badge: 'Scripture',
      },
      {
        title: 'EasyWorship, PPTX & Media Import',
        desc: 'Migrate effortlessly from legacy tools — import EasyWorship schedules, PowerPoint decks, MP4 videos, and YouTube.',
        badge: 'Easy Migration',
      },
      {
        title: 'Cloud Sync & Offline Reliability',
        desc: 'Sign in with Google to sync your church songs, schedules, and notices while staying 100% reliable offline.',
        badge: 'Offline Ready',
      },
      {
        title: 'Export to PPTX, PDF, TXT & Backup',
        desc: 'Export service orders as PowerPoint slides, printable lyric sheets for worship leaders, plain text, or backup packs.',
        badge: 'Multi-Format',
      },
    ],
    stepsEyebrow: 'SIMPLE WORKFLOW',
    stepsTitle: 'Ready for service in 3 effortless steps.',
    steps: [
      {
        num: '01',
        title: 'Build Your Service Order',
        desc: 'Pick songs from the catalog, queue Bible passages, or drop in your PPT and EasyWorship files.',
      },
      {
        num: '02',
        title: 'Connect the Projector',
        desc: 'Set Windows display to Extend and click Project — the congregation only sees the clean full-screen output.',
      },
      {
        num: '03',
        title: 'Run Live With Confidence',
        desc: 'Advance slides with arrow keys, dissolve backgrounds smoothly, or launch countdowns and welcome screens in one click.',
      },
    ],
    platformEyebrow: 'WEB & WINDOWS DESKTOP',
    platformTitle: 'Use Worshell wherever your team prepares and serves.',
    webCardTag: 'ZERO INSTALL',
    webCardTitle: 'Worshell Web Studio',
    webCardDesc:
      'Open straight in Chrome or Edge on any laptop. Ideal for preparing setlists at home, rehearsals, or quick Sunday projection.',
    webBullets: [
      'Instant browser launch with zero setup',
      'Always up to date automatically',
      'Google Cloud sync across all devices',
    ],
    webCta: 'Sign Up & Sync Cloud',
    webGuestCta: 'Use Without Account',
    exeCardTag: 'BEST FOR CHURCH BOOTHS',
    exeCardTitle: 'Worshell Desktop (.exe)',
    exeCardDesc:
      'Official Windows app with native dual-monitor detection. Plug in the HDMI cable and automatically go fullscreen on Monitor 2.',
    exeBullets: [
      'Automatic HDMI Monitor 2 detection',
      'Pure borderless fullscreen without browser bars',
      '100% offline-capable for Sunday services',
    ],
    exeCta: 'Download Windows (.exe)',
    installGuideEyebrow: 'WINDOWS INSTALLATION GUIDE',
    installGuideTitle: 'How to Install Worshell Desktop (.exe)',
    installGuideBadge: 'Windows 10 / 11 (64-bit) • Free • Offline Ready',
    installSteps: [
      {
        num: '1',
        title: 'Download the Installer',
        desc: 'Click the Download Windows (.exe) button above to save Worshell-Setup-1.0.0.exe to your church computer.',
      },
      {
        num: '2',
        title: 'Run Setup (SmartScreen Tip)',
        desc: 'Double-click the installer. If Windows displays "Windows protected your PC", click More info then Run anyway — this is the official safe Worshell app.',
      },
      {
        num: '3',
        title: 'Plug In Projector & Launch',
        desc: 'Worshell Multimedia will appear on your Desktop. Press Win + P and choose Extend so the projector opens automatically in clean fullscreen on Monitor 2.',
      },
    ],
    installCloudTip:
      'Tip: Sign in with the same Google or email account in both Web and Windows (.exe) to keep all your songs, schedules, and notices automatically synced.',
    finalTitle: 'Ready to elevate your church worship visuals this Sunday?',
    finalDesc:
      'Create a free Cloud account to sync across church laptops, or jump right in without an account if you prefer offline-only use.',
    finalCta: 'Sign Up / Log In Cloud',
    finalGuestCta: 'Continue Without Account',
    footerMadeBy: 'Crafted with dedication for church ministry by',
    footerOpenApp: 'Open Web Studio',
    footerProjector: 'Projector Screen',
    footerDownload: 'Download Windows (.exe)',
  },
} as const;

const FEATURE_ICONS = [Music, MonitorPlay, BookOpen, FolderInput, Cloud, FileSpreadsheet];

export const WorshellLandingPage: React.FC = () => {
  const [lang, setLang] = useState<AppLanguage>('id');
  const [activeSlideId, setActiveSlideId] = useState<string>(DEMO_SLIDES[0].id);
  const [activeBackdropId, setActiveBackdropId] = useState<string>(DEMO_BACKDROPS[0].id);
  const [clearText, setClearText] = useState(false);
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
      <div className="min-h-screen bg-[#050609] text-white flex flex-col items-center justify-center gap-3">
        <WorshellLogo className="h-12 w-12 animate-pulse" />
        <p className="text-sm font-medium text-neutral-400">Membuka Worshell Studio...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050609] text-white relative overflow-x-clip selection:bg-sky-500/30 selection:text-sky-100">
      {/* Subtle Ambient Stage Glow */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 overflow-hidden"
        style={{
          background:
            'radial-gradient(ellipse 75% 48% at 50% -10%, rgba(14,165,233,0.18), transparent 65%), radial-gradient(ellipse 45% 35% at 88% 18%, rgba(99,102,241,0.10), transparent 70%)',
        }}
      />

      {/* STICKY GLASS NAVBAR */}
      <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#050609]/80 backdrop-blur-xl">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
            <WorshellLogo className="h-9 w-9 rounded-lg shadow-sm shadow-sky-500/25 transition-transform group-hover:scale-105" />
            <div className="font-bold text-[17px] tracking-tight text-white flex items-baseline gap-1.5">
              Worshell
              <span className="text-[10.5px] font-extrabold tracking-widest text-sky-400">
                MULTIMEDIA
              </span>
            </div>
          </Link>

          <nav
            aria-label="Navigasi Utama"
            className="hidden md:flex items-center gap-7 text-[13.5px] font-medium text-neutral-400"
          >
            <a href="#preview" className="hover:text-white transition">
              {t.navPreview}
            </a>
            <a href="#features" className="hover:text-white transition">
              {t.navFeatures}
            </a>
            <a href="#steps" className="hover:text-white transition">
              {t.navSteps}
            </a>
            <a href="#platforms" className="hover:text-white transition">
              {t.navDesktop}
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5">
            {/* Compact Language Pill */}
            <div
              role="group"
              aria-label="Language"
              className="inline-flex items-center rounded-lg border border-white/10 bg-white/[0.04] p-0.5 text-[11px] font-bold"
            >
              <button
                type="button"
                onClick={() => switchLang('id')}
                className={`px-2 py-1 rounded-md transition cursor-pointer ${
                  lang === 'id' ? 'bg-sky-500/25 text-sky-300' : 'text-neutral-400 hover:text-white'
                }`}
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => switchLang('en')}
                className={`px-2 py-1 rounded-md transition cursor-pointer ${
                  lang === 'en' ? 'bg-sky-500/25 text-sky-300' : 'text-neutral-400 hover:text-white'
                }`}
              >
                EN
              </button>
            </div>

            <Link
              href="/studio/?auth=login"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] hover:bg-white/[0.1] px-3.5 py-2 text-[12.5px] sm:text-[13px] font-semibold text-neutral-100 transition"
            >
              <span>{t.navLogin}</span>
            </Link>

            <Link
              href="/studio/?auth=signup"
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 px-3.5 sm:px-4 py-2 text-[12.5px] sm:text-[13px] font-bold text-slate-950 shadow-lg shadow-sky-500/25 transition"
            >
              <span>{t.navSignup}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10">
        {/* HERO SECTION */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 pt-14 sm:pt-20 pb-12 sm:pb-16 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/25 bg-sky-500/10 px-3.5 py-1.5 text-[12px] font-semibold text-sky-300 mb-6">
            <Sparkles className="h-3.5 w-3.5 text-sky-400" />
            <span>{t.heroBadge}</span>
          </div>

          <h1 className="mx-auto max-w-4xl text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight leading-[1.08] text-white">
            {t.heroTitle1}
            <span className="block mt-1.5 bg-gradient-to-r from-sky-300 via-cyan-200 to-blue-400 bg-clip-text text-transparent">
              {t.heroTitle2}
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-[15px] sm:text-[17px] leading-relaxed text-neutral-400">
            {t.heroSubtitle}
          </p>

          {/* Primary & Secondary CTAs */}
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5">
            <Link
              href="/studio/?auth=signup"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-sky-500 hover:bg-sky-400 px-7 py-3.5 text-[15px] font-extrabold text-slate-950 shadow-xl shadow-sky-500/25 transition active:scale-[0.99]"
            >
              <Cloud className="h-4 w-4" />
              <span>{t.ctaPrimary}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>

            <Link
              href="/studio/"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] hover:bg-white/[0.09] px-6 py-3.5 text-[14.5px] font-semibold text-neutral-100 transition"
            >
              <Play className="h-3.5 w-3.5 fill-current text-sky-400" />
              <span>{t.ctaSecondary}</span>
            </Link>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[12.5px]">
            <a
              href={DESKTOP_DOWNLOAD_URL}
              className="inline-flex items-center gap-1.5 font-medium text-neutral-300 hover:text-sky-300 transition"
            >
              <Download className="h-3.5 w-3.5 text-sky-400" />
              <span>{t.ctaDownloadNote}</span>
            </a>
            <span className="text-neutral-600 hidden sm:inline">•</span>
            <a
              href="#install-exe"
              className="font-semibold text-sky-400 hover:text-sky-300 underline-offset-4 hover:underline transition"
            >
              {t.ctaInstallGuide} →
            </a>
          </div>

          {/* Trust Micro-Strip */}
          <div className="mt-9 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[12.5px] font-medium text-neutral-400">
            {t.trustItems.map((item) => (
              <span key={item} className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                <span>{item}</span>
              </span>
            ))}
          </div>
        </section>

        {/* INTERACTIVE LIVE STUDIO SHOWCASE */}
        <section id="preview" className="mx-auto max-w-5xl px-4 sm:px-6 pb-20 sm:pb-24">
          <div className="rounded-2xl border border-white/[0.1] bg-[#0b0d13]/90 p-3 sm:p-4 shadow-2xl shadow-black/70 ring-1 ring-white/[0.04]">
            {/* Window Top Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-white/[0.07] px-1">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                <span className="ml-2 text-[11px] font-bold tracking-wider uppercase text-sky-400">
                  {t.previewHeaderLabel}
                </span>
              </div>
              <span className="text-[11.5px] text-neutral-400 hidden sm:inline">
                {t.previewHint}
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[1.55fr_1fr] gap-3.5 items-stretch">
              {/* Interactive 16:9 Stage Screen */}
              <div className="flex flex-col gap-2.5">
                <div className="relative aspect-video w-full rounded-xl overflow-hidden border border-emerald-500/40 shadow-lg bg-black">
                  {/* Smooth Crossfading Background Layers */}
                  {DEMO_BACKDROPS.map((bg) => (
                    <div
                      key={bg.id}
                      className="absolute inset-0 transition-opacity duration-1000 ease-in-out"
                      style={{
                        background: bg.gradient,
                        opacity: activeBackdrop.id === bg.id ? 1 : 0,
                      }}
                    />
                  ))}

                  {/* Subtle Atmospheric Light Orbs */}
                  <div
                    aria-hidden
                    className="pointer-events-none absolute -top-10 left-1/4 h-44 w-44 rounded-full blur-3xl transition-colors duration-1000"
                    style={{ backgroundColor: activeBackdrop.glowA }}
                  />
                  <div
                    aria-hidden
                    className="pointer-events-none absolute -bottom-10 right-1/5 h-40 w-40 rounded-full blur-3xl transition-colors duration-1000"
                    style={{ backgroundColor: activeBackdrop.glowB }}
                  />

                  {/* Live Badge */}
                  <div className="absolute top-3 left-3 z-20 inline-flex items-center gap-1.5 rounded-full bg-black/55 backdrop-blur-md border border-white/15 px-2.5 py-1 text-[10px] font-extrabold tracking-wider text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span>{t.previewLiveBadge}</span>
                  </div>

                  {/* Song/Verse Meta Corner */}
                  <div className="absolute bottom-3 left-3.5 z-20 text-[10.5px] font-medium text-white/65">
                    {activeSlide.title}
                  </div>

                  {/* Centered Animated Lyrics */}
                  <div className="relative z-10 h-full w-full flex items-center justify-center px-6 sm:px-10 text-center">
                    {clearText ? (
                      <span className="rounded-full bg-black/45 border border-white/10 px-3 py-1 text-[11px] font-medium text-white/70">
                        {t.previewCleared}
                      </span>
                    ) : (
                      <div
                        key={activeSlide.id}
                        className="space-y-1.5 sm:space-y-2 animate-fade-in"
                      >
                        {activeSlide.lines.map((line, i) => (
                          <p
                            key={i}
                            className={`text-white leading-snug drop-shadow-[0_4px_18px_rgba(0,0,0,0.85)] ${
                              activeSlide.serif
                                ? 'font-brush italic font-semibold text-xl sm:text-3xl md:text-[32px]'
                                : 'font-bold text-base sm:text-xl md:text-[23px] tracking-tight'
                            }`}
                          >
                            {line}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Mini Control Bar under Stage */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setClearText(false)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11.5px] font-bold transition cursor-pointer ${
                        !clearText
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'text-neutral-400 hover:text-white border border-transparent'
                      }`}
                    >
                      <Radio className="h-3 w-3" />
                      <span>{t.previewLyricsBtn}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setClearText(true)}
                      className={`rounded-lg px-2.5 py-1 text-[11.5px] font-bold transition cursor-pointer ${
                        clearText
                          ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                          : 'text-neutral-400 hover:text-white border border-transparent'
                      }`}
                    >
                      {t.previewClearBtn}
                    </button>
                  </div>

                  {/* Background Switcher Swatches */}
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-medium text-neutral-400 hidden sm:inline">
                      {t.previewBgLabel}:
                    </span>
                    <div className="flex items-center gap-1.5">
                      {DEMO_BACKDROPS.map((bg) => (
                        <button
                          key={bg.id}
                          type="button"
                          onClick={() => setActiveBackdropId(bg.id)}
                          title={bg.name}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-semibold transition cursor-pointer border ${
                            activeBackdrop.id === bg.id
                              ? 'border-sky-400/70 bg-sky-500/15 text-white'
                              : 'border-white/10 bg-white/[0.03] text-neutral-400 hover:text-white'
                          }`}
                        >
                          <span
                            className={`h-2.5 w-2.5 rounded-full bg-gradient-to-br ${bg.swatch}`}
                          />
                          <span className="hidden sm:inline">{bg.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Interactive Slide Deck Selector */}
              <div className="flex flex-col justify-between gap-2 rounded-xl border border-white/[0.07] bg-white/[0.02] p-2.5">
                <div className="space-y-2">
                  {DEMO_SLIDES.map((slide, idx) => {
                    const isActive = slide.id === activeSlide.id && !clearText;
                    return (
                      <button
                        key={slide.id}
                        type="button"
                        onClick={() => {
                          setActiveSlideId(slide.id);
                          setClearText(false);
                        }}
                        className={`w-full text-left rounded-xl border p-3 transition cursor-pointer ${
                          isActive
                            ? 'border-emerald-500/60 bg-emerald-500/[0.09] shadow-sm'
                            : 'border-white/[0.07] bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.05]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span
                            className={`text-[10px] font-extrabold tracking-wider px-1.5 py-0.5 rounded ${
                              isActive
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-white/[0.06] text-neutral-400'
                            }`}
                          >
                            {idx + 1} · {slide.tag}
                          </span>
                          {isActive && (
                            <span className="text-[10px] font-extrabold text-emerald-400">
                              ● LIVE
                            </span>
                          )}
                        </div>
                        <div className="text-[12.5px] font-bold text-white truncate">
                          {slide.title}
                        </div>
                        <p className="mt-1 text-[11.5px] text-neutral-400 line-clamp-2 leading-snug">
                          {slide.lines[0]} / {slide.lines[1]}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-1 space-y-1.5">
                  <Link
                    href="/studio/?auth=signup"
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-white hover:bg-neutral-200 px-4 py-2.5 text-[12.5px] font-extrabold text-slate-950 transition"
                  >
                    <span>{t.previewCtaPrimary}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <Link
                    href="/studio/"
                    className="block w-full text-center text-[11.5px] font-medium text-neutral-400 hover:text-sky-300 py-1 transition"
                  >
                    {t.previewCtaGuest} →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* BENTO FEATURES GRID */}
        <section id="features" className="mx-auto max-w-6xl px-4 sm:px-6 py-16 sm:py-20 border-t border-white/[0.06]">
          <div className="max-w-2xl">
            <span className="text-[11.5px] font-extrabold tracking-widest uppercase text-sky-400">
              {t.featuresEyebrow}
            </span>
            <h2 className="mt-2.5 text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
              {t.featuresTitle}
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-neutral-400">
              {t.featuresSubtitle}
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {t.features.map((feat, idx) => {
              const Icon = FEATURE_ICONS[idx] || Layers;
              return (
                <div
                  key={feat.title}
                  className="group rounded-2xl border border-white/[0.08] bg-white/[0.025] hover:bg-white/[0.045] hover:border-sky-500/35 p-6 transition"
                >
                  <div className="flex items-center justify-between gap-3 mb-4">
                    <div className="h-10 w-10 rounded-xl bg-sky-500/12 border border-sky-400/20 flex items-center justify-center text-sky-400 group-hover:scale-105 transition-transform">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="text-[10.5px] font-bold uppercase tracking-wider text-neutral-400 rounded-full border border-white/10 px-2.5 py-0.5">
                      {feat.badge}
                    </span>
                  </div>
                  <h3 className="text-[16.5px] font-bold text-white leading-snug">{feat.title}</h3>
                  <p className="mt-2 text-[13.5px] leading-relaxed text-neutral-400">
                    {feat.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* 3-STEP WORKFLOW */}
        <section id="steps" className="mx-auto max-w-6xl px-4 sm:px-6 py-16 sm:py-20 border-t border-white/[0.06]">
          <div className="text-center max-w-2xl mx-auto">
            <span className="text-[11.5px] font-extrabold tracking-widest uppercase text-sky-400">
              {t.stepsEyebrow}
            </span>
            <h2 className="mt-2.5 text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
              {t.stepsTitle}
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-5">
            {t.steps.map((step) => (
              <div
                key={step.num}
                className="relative rounded-2xl border border-white/[0.08] bg-gradient-to-b from-white/[0.035] to-transparent p-6"
              >
                <span className="inline-flex items-center justify-center rounded-lg bg-sky-500/15 border border-sky-400/25 px-2.5 py-1 text-[12px] font-extrabold text-sky-300">
                  {step.num}
                </span>
                <h3 className="mt-4 text-[17px] font-bold text-white">{step.title}</h3>
                <p className="mt-2 text-[13.5px] leading-relaxed text-neutral-400">{step.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* WEB VS WINDOWS DESKTOP COMPARISON */}
        <section id="platforms" className="mx-auto max-w-6xl px-4 sm:px-6 py-16 sm:py-20 border-t border-white/[0.06]">
          <div className="text-center max-w-2xl mx-auto">
            <span className="text-[11.5px] font-extrabold tracking-widest uppercase text-sky-400">
              {t.platformEyebrow}
            </span>
            <h2 className="mt-2.5 text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
              {t.platformTitle}
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Web Studio Card */}
            <div className="rounded-2xl border border-white/[0.1] bg-white/[0.025] p-7 flex flex-col justify-between">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] border border-white/10 px-3 py-1 text-[10.5px] font-extrabold tracking-wider text-neutral-300">
                  <Globe className="h-3.5 w-3.5 text-sky-400" />
                  <span>{t.webCardTag}</span>
                </div>
                <h3 className="mt-4 text-2xl font-extrabold text-white">{t.webCardTitle}</h3>
                <p className="mt-2.5 text-[14px] leading-relaxed text-neutral-400">
                  {t.webCardDesc}
                </p>
                <ul className="mt-5 space-y-2.5 text-[13.5px] text-neutral-300">
                  {t.webBullets.map((b) => (
                    <li key={b} className="flex items-start gap-2.5">
                      <Check className="h-4 w-4 text-sky-400 shrink-0 mt-0.5" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-7 flex flex-col sm:flex-row gap-2.5">
                <Link
                  href="/studio/?auth=signup"
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-sky-500 hover:bg-sky-400 px-4 py-3 text-[13.5px] font-extrabold text-slate-950 transition"
                >
                  <span>{t.webCta}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/studio/"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] hover:bg-white/[0.09] px-4 py-3 text-[13px] font-semibold text-neutral-200 transition"
                >
                  <span>{t.webGuestCta}</span>
                </Link>
              </div>
            </div>

            {/* Windows Desktop Card */}
            <div className="rounded-2xl border border-sky-400/30 bg-gradient-to-b from-sky-500/[0.09] to-white/[0.02] p-7 flex flex-col justify-between relative overflow-hidden">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/15 border border-sky-400/30 px-3 py-1 text-[10.5px] font-extrabold tracking-wider text-sky-300">
                  <Tv className="h-3.5 w-3.5 text-sky-400" />
                  <span>{t.exeCardTag}</span>
                </div>
                <h3 className="mt-4 text-2xl font-extrabold text-white">{t.exeCardTitle}</h3>
                <p className="mt-2.5 text-[14px] leading-relaxed text-neutral-300">
                  {t.exeCardDesc}
                </p>
                <ul className="mt-5 space-y-2.5 text-[13.5px] text-neutral-200">
                  {t.exeBullets.map((b) => (
                    <li key={b} className="flex items-start gap-2.5">
                      <Check className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <a
                href={DESKTOP_DOWNLOAD_URL}
                className="mt-7 w-full inline-flex items-center justify-center gap-2 rounded-xl border border-sky-400/40 bg-white/[0.08] hover:bg-white/[0.14] px-5 py-3 text-[14px] font-extrabold text-white transition"
              >
                <Download className="h-4 w-4 text-sky-300" />
                <span>{t.exeCta}</span>
              </a>
            </div>
          </div>

          {/* WINDOWS .EXE INSTALLATION GUIDE */}
          <div
            id="install-exe"
            className="mt-6 rounded-2xl border border-white/[0.09] bg-[#0b0e16]/90 p-6 sm:p-8"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-white/[0.07]">
              <div>
                <span className="text-[11px] font-extrabold tracking-widest uppercase text-sky-400">
                  {t.installGuideEyebrow}
                </span>
                <h3 className="mt-1 text-xl sm:text-2xl font-extrabold text-white">
                  {t.installGuideTitle}
                </h3>
              </div>
              <span className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3 py-1 text-[11.5px] font-semibold text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span>{t.installGuideBadge}</span>
              </span>
            </div>

            <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
              {t.installSteps.map((st) => (
                <div
                  key={st.num}
                  className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-4.5"
                >
                  <div className="flex items-center gap-2.5 mb-2.5">
                    <span className="h-6 w-6 rounded-full bg-sky-500/20 border border-sky-400/35 text-sky-300 text-xs font-extrabold flex items-center justify-center shrink-0">
                      {st.num}
                    </span>
                    <h4 className="text-[14.5px] font-bold text-white">{st.title}</h4>
                  </div>
                  <p className="text-[13px] leading-relaxed text-neutral-400">{st.desc}</p>
                </div>
              ))}
            </div>

            <div className="mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-sky-500/20 bg-sky-500/[0.06] px-4 py-3.5">
              <p className="text-[12.5px] leading-relaxed text-neutral-300">{t.installCloudTip}</p>
              <a
                href={DESKTOP_DOWNLOAD_URL}
                className="shrink-0 inline-flex items-center justify-center gap-2 rounded-lg bg-sky-500 hover:bg-sky-400 px-4 py-2 text-[12.5px] font-extrabold text-slate-950 transition"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Worshell-Setup-1.0.0.exe</span>
              </a>
            </div>
          </div>
        </section>

        {/* FINAL CTA BANNER */}
        <section className="mx-auto max-w-5xl px-4 sm:px-6 pb-20">
          <div
            className="rounded-3xl border border-sky-400/25 p-8 sm:p-12 text-center relative overflow-hidden"
            style={{
              background:
                'radial-gradient(ellipse 80% 90% at 50% 0%, rgba(14,165,233,0.22), transparent 70%), linear-gradient(180deg, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0.015) 100%)',
            }}
          >
            <div className="inline-flex items-center gap-3 text-xs font-semibold text-neutral-300 mb-4">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" /> Church-Safe
              </span>
              <span className="text-neutral-600">•</span>
              <span className="inline-flex items-center gap-1">
                <WifiOff className="h-3.5 w-3.5 text-sky-400" /> Offline Ready
              </span>
              <span className="text-neutral-600">•</span>
              <span className="inline-flex items-center gap-1">
                <Zap className="h-3.5 w-3.5 text-amber-400" /> 100% Gratis
              </span>
            </div>

            <h2 className="mx-auto max-w-2xl text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
              {t.finalTitle}
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-[14.5px] text-neutral-300">{t.finalDesc}</p>

            <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                href="/studio/?auth=signup"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-sky-500 hover:bg-sky-400 px-8 py-3.5 text-[15px] font-extrabold text-slate-950 shadow-xl shadow-sky-500/25 transition"
              >
                <span>{t.finalCta}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/studio/"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] hover:bg-white/[0.1] px-6 py-3.5 text-[14.5px] font-semibold text-neutral-100 transition"
              >
                <span>{t.finalGuestCta}</span>
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* MINIMALIST FOOTER */}
      <footer className="relative z-10 border-t border-white/[0.07] bg-black/40">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-[12.5px] text-neutral-400">
          <div className="flex items-center gap-2.5">
            <WorshellLogo className="h-7 w-7 rounded-md" />
            <span>
              {t.footerMadeBy}{' '}
              <strong className="text-neutral-200 font-semibold">Yoel Siahaan</strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5 font-medium">
            <Link href="/studio/" className="hover:text-white transition">
              {t.footerOpenApp}
            </Link>
            <Link href="/projector/" className="hover:text-white transition">
              {t.footerProjector}
            </Link>
            <a href={DESKTOP_DOWNLOAD_URL} className="hover:text-white transition">
              {t.footerDownload}
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
