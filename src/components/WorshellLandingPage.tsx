'use client';

import React, { useCallback, useEffect, useState } from 'react';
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
  meta: string;
  lines: string[];
  italic?: boolean;
}

const DEMO_SLIDES: DemoSlide[] = [
  {
    id: 'bapa',
    num: '01',
    label: 'BAIT 1',
    title: 'Bapa Engkau Sungguh Baik',
    meta: 'Nikita • Key G',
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
    meta: 'Pujian Rohani • Key D',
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
    meta: 'Terjemahan Baru',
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
    heroKicker: 'WORSHELL MULTIMEDIA · WEB & WINDOWS',
    heroTitleLead: 'Presentasi ibadah yang tenang,',
    heroTitleAccent: 'presisi, dan langsung tayang.',
    heroBody:
      'Kelola lirik pujian, ayat Alkitab, jadwal ibadah, dan layar proyektor terpisah dari browser atau aplikasi Windows. Dibuat khusus untuk kenyamanan operator multimedia gereja.',
    ctaSignup: 'Daftar Akun Cloud',
    ctaGuest: 'Masuk Tanpa Akun',
    ctaExeLink: 'Unduh versi Windows (.exe)',
    metrics: [
      { value: '4.283', label: 'Lagu Rohani Siap Cari' },
      { value: '5 Versi', label: 'Alkitab TB, BIS, FAYH, NIV, KJV' },
      { value: '2 Layar', label: 'Operator & Proyektor Terpisah' },
      { value: '100%', label: 'Bisa Offline & Sinkron Cloud' },
    ],
    stageLive: 'LIVE OUTPUT',
    stageCleared: 'Layar Bersih',
    stageBtnLyrics: 'Lirik',
    stageBtnClear: 'Clear',
    stagePrompt: 'Klik slide, ganti latar, atau gunakan tombol panah keyboard.',
    stageNextUp: 'BERIKUTNYA',
    specLabel: 'KEMAMPUAN UTAMA',
    specHeading: 'Dirancang untuk alur ibadah yang sesungguhnya.',
    specSub:
      'Bukan sekadar penampil slide biasa — setiap kontrol ditata agar operator baru sekalipun bisa melayani tanpa panik.',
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
    heroKicker: 'WORSHELL MULTIMEDIA · WEB & WINDOWS',
    heroTitleLead: 'Worship presentation built for',
    heroTitleAccent: 'clarity, calm, and zero friction.',
    heroBody:
      'Manage worship lyrics, Bible passages, service schedules, and a clean dual-screen projector output directly from your browser or the Windows desktop app.',
    ctaSignup: 'Create Cloud Account',
    ctaGuest: 'Continue Without Account',
    ctaExeLink: 'Download for Windows (.exe)',
    metrics: [
      { value: '4,283', label: 'Ready Worship Songs' },
      { value: '5 Versions', label: 'TB, BIS, FAYH, NIV, KJV Bible' },
      { value: '2 Displays', label: 'Separate Operator & Projector' },
      { value: '100%', label: 'Offline Ready & Cloud Synced' },
    ],
    stageLive: 'LIVE OUTPUT',
    stageCleared: 'Screen Cleared',
    stageBtnLyrics: 'Lyrics',
    stageBtnClear: 'Clear',
    stagePrompt: 'Select slides, switch backdrops, or use arrow keys to preview.',
    stageNextUp: 'NEXT SLIDE',
    specLabel: 'CORE CAPABILITIES',
    specHeading: 'Designed around real Sunday production workflows.',
    specSub:
      'More than a basic slide viewer — every control is arranged so even first-time volunteers can run live visuals calmly.',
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
    footerStudio: 'Web Studio',
    footerProjector: 'Projector',
    footerExe: 'Windows (.exe)',
  },
} as const;

/** Architectural corner registration crosshair (+) at section grid intersections */
const CornerCrosshair: React.FC<{ position: 'tl' | 'tr' | 'bl' | 'br' }> = ({ position }) => {
  const posClass =
    position === 'tl'
      ? '-top-[5px] -left-[5px]'
      : position === 'tr'
        ? '-top-[5px] -right-[5px]'
        : position === 'bl'
          ? '-bottom-[5px] -left-[5px]'
          : '-bottom-[5px] -right-[5px]';

  return (
    <span
      aria-hidden
      className={`pointer-events-none hidden lg:block absolute ${posClass} h-[9px] w-[9px] z-20`}
    >
      <span className="absolute top-1/2 left-0 w-full h-px bg-white/25 -translate-y-1/2" />
      <span className="absolute left-1/2 top-0 h-full w-px bg-white/25 -translate-x-1/2" />
    </span>
  );
};

export const WorshellLandingPage: React.FC = () => {
  const [lang, setLang] = useState<AppLanguage>('id');
  const [activeSlideIdx, setActiveSlideIdx] = useState<number>(0);
  const [activeBackdropId, setActiveBackdropId] = useState<string>(DEMO_BACKDROPS[0].id);
  const [clearText, setClearText] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('');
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

  // Scroll-Spy to illuminate active navbar link while scrolling
  useEffect(() => {
    if (typeof window === 'undefined' || forwarding) return;
    const ids = ['preview', 'features', 'install-exe'];
    const handleScroll = () => {
      const scrollY = window.scrollY + 140;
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

  // Tactile keyboard shortcut support right inside the landing page demo (ArrowLeft/Right & C)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey
      ) {
        return;
      }
      if (e.key === 'ArrowRight') {
        setClearText(false);
        setActiveSlideIdx((prev) => (prev + 1) % DEMO_SLIDES.length);
      } else if (e.key === 'ArrowLeft') {
        setClearText(false);
        setActiveSlideIdx((prev) => (prev - 1 + DEMO_SLIDES.length) % DEMO_SLIDES.length);
      } else if (e.key === 'c' || e.key === 'C') {
        setClearText((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Silky cubic ease-in-out smooth scroll animation for navbar & anchor clicks
  const smoothScrollTo = useCallback((e: React.MouseEvent<HTMLAnchorElement>, sectionId: string) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    const target = document.getElementById(sectionId);
    if (!target) return;

    const headerOffset = 72;
    const startY = window.scrollY;
    const targetY = Math.max(0, target.getBoundingClientRect().top + window.scrollY - headerOffset);
    const distance = targetY - startY;
    const duration = Math.min(820, Math.max(460, Math.abs(distance) * 0.45));
    let startTime: number | null = null;

    const easeInOutCubic = (x: number) =>
      x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

    const step = (timestamp: number) => {
      if (startTime === null) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const progress = Math.min(1, elapsed / duration);
      window.scrollTo(0, startY + distance * easeInOutCubic(progress));
      if (progress < 1) {
        window.requestAnimationFrame(step);
      } else {
        window.history.replaceState(null, '', `#${sectionId}`);
      }
    };

    window.requestAnimationFrame(step);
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
  const activeSlide = DEMO_SLIDES[activeSlideIdx] || DEMO_SLIDES[0];
  const nextSlide = DEMO_SLIDES[(activeSlideIdx + 1) % DEMO_SLIDES.length];
  const activeBackdrop =
    DEMO_BACKDROPS.find((b) => b.id === activeBackdropId) || DEMO_BACKDROPS[0];

  if (forwarding) {
    return (
      <div className="min-h-screen bg-[#08090b] text-white flex flex-col items-center justify-center gap-3">
        <WorshellLogo className="h-11 w-11 animate-pulse" />
        <p className="text-xs font-mono tracking-wider uppercase text-neutral-500">
          Opening Worshell Studio...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#08090b] text-neutral-100 selection:bg-white selection:text-black relative overflow-x-clip">
      {/* Subtle Architectural Micro-Dot Grid & Soft Top Backlight */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          backgroundImage:
            'radial-gradient(rgba(255,255,255,0.065) 1px, transparent 1px), radial-gradient(ellipse 75% 40% at 50% 0%, rgba(56,189,248,0.09), transparent 70%)',
          backgroundSize: '28px 28px, 100% 100%',
          maskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.35) 55%, rgba(0,0,0,0.12) 100%)',
        }}
      />

      {/* ARCHITECTURAL STICKY NAVBAR */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#08090b]/85 backdrop-blur-xl">
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-12 h-16 flex items-center justify-between gap-4">
          <Link
            href="/"
            onClick={(e) => {
              if (window.scrollY > 40) {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
            className="flex items-center gap-2.5 shrink-0"
          >
            <WorshellLogo className="h-8 w-8 rounded-md" />
            <span className="font-semibold text-[15.5px] tracking-tight text-white">
              Worshell
            </span>
          </Link>

          <nav
            aria-label="Navigasi"
            className="hidden md:flex items-center gap-8 text-[13.5px] h-full"
          >
            {(
              [
                { id: 'preview', label: t.navPreview },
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
                  className={`relative h-full inline-flex items-center transition-colors ${
                    isActive ? 'text-white font-medium' : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  <span>{item.label}</span>
                  <span
                    className={`absolute bottom-0 left-0 right-0 h-[1.5px] bg-white transition-transform duration-300 origin-left ${
                      isActive ? 'scale-x-100' : 'scale-x-0'
                    }`}
                  />
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5">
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
              className="inline-flex items-center justify-center rounded-md border border-white/[0.14] hover:border-white/35 px-3.5 py-1.5 text-[12.5px] sm:text-[13px] font-medium text-neutral-200 hover:text-white transition-colors"
            >
              {t.navLogin}
            </Link>

            <Link
              href="/studio/?auth=signup"
              className="inline-flex items-center justify-center rounded-md bg-white hover:bg-neutral-200 px-3.5 sm:px-4 py-1.5 text-[12.5px] sm:text-[13px] font-semibold text-black transition-colors"
            >
              {t.navSignup}
            </Link>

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

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-white/[0.08] bg-[#0b0c10] px-5 py-4 space-y-3">
            <div className="flex flex-col space-y-2.5 text-[14px] text-neutral-300">
              <a
                href="#preview"
                onClick={(e) => smoothScrollTo(e, 'preview')}
                className="py-1.5 hover:text-white"
              >
                {t.navPreview}
              </a>
              <a
                href="#features"
                onClick={(e) => smoothScrollTo(e, 'features')}
                className="py-1.5 hover:text-white"
              >
                {t.navFeatures}
              </a>
              <a
                href="#install-exe"
                onClick={(e) => smoothScrollTo(e, 'install-exe')}
                className="py-1.5 hover:text-white"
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

      {/* ARCHITECTURAL PAGE FRAME WITH CONTINUOUS VERTICAL GUIDE RAILS ON WIDE DESKTOP */}
      <main className="relative z-10 mx-auto max-w-[1320px] lg:border-x border-white/[0.06]">
        {/* HERO SECTION — SPACIOUS, BALANCED, BREATHING */}
        <section className="relative px-5 sm:px-8 lg:px-12 pt-16 sm:pt-24 lg:pt-28 pb-16 sm:pb-24">
          <div className="flex items-center gap-3 mb-7">
            <span className="h-px w-6 bg-sky-400/70" />
            <p className="font-mono text-[11px] tracking-[0.16em] uppercase text-neutral-400">
              {t.heroKicker}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-end">
            <div className="lg:col-span-7">
              <h1 className="text-[36px] sm:text-5xl lg:text-[62px] font-semibold tracking-[-0.035em] leading-[1.06] text-white">
                {t.heroTitleLead}{' '}
                <span className="font-brush italic font-medium text-neutral-200 tracking-[-0.01em] text-[1.07em]">
                  {t.heroTitleAccent}
                </span>
              </h1>
            </div>

            <div className="lg:col-span-5 flex flex-col gap-6 lg:pb-1">
              <p className="text-[15px] sm:text-[16px] leading-[1.7] text-neutral-400">
                {t.heroBody}
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <Link
                  href="/studio/?auth=signup"
                  className="inline-flex items-center justify-center gap-2 rounded-md bg-white hover:bg-neutral-200 px-6 py-3 text-[13.5px] font-semibold text-black transition-colors"
                >
                  <span>{t.ctaSignup}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>

                <Link
                  href="/studio/"
                  className="inline-flex items-center justify-center gap-1.5 rounded-md border border-white/[0.16] hover:border-white/35 bg-white/[0.02] hover:bg-white/[0.05] px-5 py-3 text-[13.5px] font-medium text-neutral-200 hover:text-white transition-colors"
                >
                  <span>{t.ctaGuest}</span>
                </Link>
              </div>

              <div>
                <a
                  href="#install-exe"
                  onClick={(e) => smoothScrollTo(e, 'install-exe')}
                  className="inline-flex items-center gap-1.5 text-[13px] text-neutral-400 hover:text-white underline underline-offset-4 decoration-white/25 hover:decoration-white transition-colors"
                >
                  <span>{t.ctaExeLink}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </div>

          {/* Architectural 4-Column Metric Bar — Tactile Spec Strip (Zero Pills / Zero Emojis) */}
          <div className="mt-14 sm:mt-20 grid grid-cols-2 lg:grid-cols-4 border border-white/[0.08] bg-[#0b0c10]/80 divide-y lg:divide-y-0 divide-x divide-white/[0.08]">
            {t.metrics.map((m) => (
              <div key={m.label} className="px-5 py-5 sm:px-6 sm:py-6">
                <div className="font-mono text-xl sm:text-2xl font-semibold tracking-tight text-white">
                  {m.value}
                </div>
                <div className="mt-1.5 text-[12.5px] text-neutral-400 leading-snug">{m.label}</div>
              </div>
            ))}
          </div>
        </section>

        {/* INTERACTIVE STAGE MONITOR — SPACIOUS & TACTILE */}
        <section
          id="preview"
          className="relative border-t border-white/[0.08] px-5 sm:px-8 lg:px-12 py-16 sm:py-24 lg:py-28"
        >
          <CornerCrosshair position="tl" />
          <CornerCrosshair position="tr" />

          {/* Subtle ambient stage backlight behind the monitor */}
          <div className="relative">
            <div
              aria-hidden
              className="pointer-events-none absolute -inset-x-6 -top-8 h-48 blur-3xl opacity-50"
              style={{
                background:
                  'radial-gradient(ellipse 65% 70% at 35% 50%, rgba(14,165,233,0.16), transparent 70%)',
              }}
            />

            <div className="relative border border-white/[0.11] bg-[#0c0d11]/95 shadow-2xl shadow-black/60">
              {/* Broadcast Telemetry Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-white/[0.08] text-[11px] font-mono text-neutral-400">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="inline-flex items-center gap-2 text-neutral-100 shrink-0">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        clearText ? 'bg-neutral-500' : 'bg-emerald-400'
                      }`}
                    />
                    {t.stageLive}
                  </span>
                  <span className="text-neutral-600">/</span>
                  <span className="truncate text-neutral-300">{activeSlide.title}</span>
                  <span className="hidden sm:inline text-neutral-600">·</span>
                  <span className="hidden sm:inline text-neutral-500">
                    {activeSlide.num} / 0{DEMO_SLIDES.length}
                  </span>
                </div>

                {/* Tactile Keyboard Shortcut Keycaps */}
                <div className="hidden md:flex items-center gap-4 text-[11px] text-neutral-500">
                  <span>{t.stagePrompt}</span>
                  <div className="flex items-center gap-1.5 text-neutral-400">
                    <kbd className="px-1.5 py-0.5 rounded border border-white/[0.14] bg-white/[0.04] text-[10px]">
                      ←
                    </kbd>
                    <kbd className="px-1.5 py-0.5 rounded border border-white/[0.14] bg-white/[0.04] text-[10px]">
                      →
                    </kbd>
                    <kbd className="px-1.5 py-0.5 rounded border border-white/[0.14] bg-white/[0.04] text-[10px]">
                      C
                    </kbd>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12">
                {/* 16:9 Live Projector Canvas */}
                <div className="lg:col-span-8 p-4 sm:p-6 lg:border-r border-white/[0.08] flex flex-col gap-4">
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

                    <div className="absolute bottom-3 left-4 z-20 font-mono text-[10.5px] text-white/50">
                      {activeSlide.title}
                    </div>
                    <div className="absolute bottom-3 right-4 z-20 font-mono text-[10.5px] text-white/40">
                      16:9 · 60FPS
                    </div>

                    <div className="relative z-10 h-full w-full flex items-center justify-center px-6 sm:px-12 text-center">
                      {clearText ? (
                        <span className="font-mono text-[11px] uppercase tracking-widest text-white/50">
                          {t.stageCleared}
                        </span>
                      ) : (
                        <div key={activeSlide.id} className="space-y-1.5 sm:space-y-2.5 animate-fade-in">
                          {activeSlide.lines.map((line, i) => (
                            <p
                              key={i}
                              className={`text-white leading-snug drop-shadow-[0_4px_16px_rgba(0,0,0,0.85)] ${
                                activeSlide.italic
                                  ? 'font-brush italic font-semibold text-xl sm:text-3xl md:text-[34px]'
                                  : 'font-semibold text-base sm:text-2xl md:text-[26px] tracking-tight'
                              }`}
                            >
                              {line}
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Control Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-[12px]">
                    <div className="inline-flex items-center border border-white/[0.12] rounded-md overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setClearText(false)}
                        className={`px-3.5 py-1.5 font-medium transition-colors cursor-pointer ${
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
                        className={`px-3.5 py-1.5 font-medium border-l border-white/[0.12] transition-colors cursor-pointer ${
                          clearText
                            ? 'bg-white text-black'
                            : 'text-neutral-400 hover:text-white'
                        }`}
                      >
                        {t.stageBtnClear}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {DEMO_BACKDROPS.map((bg) => (
                        <button
                          key={bg.id}
                          type="button"
                          onClick={() => setActiveBackdropId(bg.id)}
                          className={`px-3 py-1.5 rounded-md font-mono text-[11px] border transition-colors cursor-pointer ${
                            activeBackdrop.id === bg.id
                              ? 'border-white/50 bg-white/[0.1] text-white'
                              : 'border-white/[0.08] text-neutral-400 hover:text-white hover:border-white/25'
                          }`}
                        >
                          {bg.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Slide Queue & Next-Up Preview Rail */}
                <div className="lg:col-span-4 border-t lg:border-t-0 border-white/[0.08] flex flex-col justify-between bg-[#0a0b0e]">
                  <div className="divide-y divide-white/[0.08]">
                    {DEMO_SLIDES.map((slide, idx) => {
                      const isActive = idx === activeSlideIdx && !clearText;
                      return (
                        <button
                          key={slide.id}
                          type="button"
                          onClick={() => {
                            setActiveSlideIdx(idx);
                            setClearText(false);
                          }}
                          className={`w-full text-left px-5 py-4 transition-colors cursor-pointer ${
                            isActive ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 font-mono text-[10.5px] mb-1.5">
                            <span className={isActive ? 'text-white' : 'text-neutral-500'}>
                              {slide.num} — {slide.label}
                            </span>
                            {isActive ? (
                              <span className="text-emerald-400">ON AIR</span>
                            ) : (
                              <span className="text-neutral-600">{slide.meta}</span>
                            )}
                          </div>
                          <div className="text-[14px] font-medium text-white truncate">
                            {slide.title}
                          </div>
                          <p className="mt-1 text-[12.5px] text-neutral-500 line-clamp-2 leading-relaxed">
                            {slide.lines[0]} / {slide.lines[1]}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  {/* Next-Up Cue + Studio Entry */}
                  <div className="p-5 border-t border-white/[0.08] bg-[#08090b] space-y-4">
                    <div className="flex items-center justify-between gap-3 text-[11.5px]">
                      <span className="font-mono uppercase tracking-wider text-neutral-500">
                        {t.stageNextUp}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setClearText(false);
                          setActiveSlideIdx((prev) => (prev + 1) % DEMO_SLIDES.length);
                        }}
                        className="text-neutral-300 hover:text-white truncate cursor-pointer transition-colors"
                      >
                        {nextSlide.num} · {nextSlide.title} →
                      </button>
                    </div>

                    <div className="flex flex-col gap-2">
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
            </div>
          </div>
        </section>

        {/* CAPABILITIES SECTION — 2 FEATURED SCHEMATIC PANELS + 4 ARCHITECTURAL CELLS */}
        <section
          id="features"
          className="relative border-t border-white/[0.08] px-5 sm:px-8 lg:px-12 py-20 sm:py-28 lg:py-32"
        >
          <CornerCrosshair position="tl" />
          <CornerCrosshair position="tr" />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-end mb-14 sm:mb-16">
            <div className="lg:col-span-7">
              <p className="font-mono text-[11px] tracking-[0.16em] uppercase text-neutral-500">
                {t.specLabel}
              </p>
              <h2 className="mt-3 text-3xl sm:text-4xl lg:text-[42px] font-semibold tracking-[-0.03em] leading-[1.12] text-white">
                {t.specHeading}
              </h2>
            </div>
            <div className="lg:col-span-5">
              <p className="text-[15px] leading-relaxed text-neutral-400">{t.specSub}</p>
            </div>
          </div>

          {/* Top 2 Featured Panels with Authentic Monochrome UI Schematics */}
          <div className="grid grid-cols-1 lg:grid-cols-2 border border-white/[0.08] divide-y lg:divide-y-0 lg:divide-x divide-white/[0.08] bg-[#0b0c10]/70">
            {/* Featured 01: Dual-Screen Signal Schematic */}
            <div className="p-6 sm:p-9 flex flex-col justify-between gap-8">
              <div>
                <span className="font-mono text-[11px] text-neutral-500">01</span>
                <h3 className="mt-3 text-xl sm:text-2xl font-semibold tracking-tight text-white">
                  {t.featuredDualTitle}
                </h3>
                <p className="mt-3 text-[14.5px] leading-relaxed text-neutral-400">
                  {t.featuredDualDesc}
                </p>
              </div>

              {/* Clean Technical Dual-Monitor Diagram */}
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-3 pt-2">
                <div className="border border-white/[0.1] bg-[#08090b] p-3.5 space-y-2.5">
                  <div className="font-mono text-[9.5px] tracking-wider text-neutral-500">
                    {t.featuredDualMon1}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 h-16">
                    <div className="border border-white/[0.08] bg-white/[0.03] p-1.5 space-y-1">
                      <div className="h-1 w-4/5 bg-white/25" />
                      <div className="h-1 w-3/5 bg-white/15" />
                      <div className="h-1 w-4/5 bg-white/15" />
                    </div>
                    <div className="col-span-2 border border-sky-400/35 bg-sky-500/[0.08] flex items-center justify-center">
                      <span className="font-mono text-[9px] text-sky-300">LIVE</span>
                    </div>
                  </div>
                </div>

                <div className="flex sm:flex-col items-center justify-center gap-1.5 py-1">
                  <span className="h-px w-6 sm:w-px sm:h-4 bg-white/20" />
                  <span className="font-mono text-[9.5px] tracking-wider text-neutral-400 px-2 py-0.5 border border-white/[0.1] bg-[#08090b] whitespace-nowrap">
                    {t.featuredDualCable}
                  </span>
                  <span className="h-px w-6 sm:w-px sm:h-4 bg-white/20" />
                </div>

                <div className="border border-emerald-500/35 bg-[#08090b] p-3.5 space-y-2.5">
                  <div className="font-mono text-[9.5px] tracking-wider text-emerald-400">
                    {t.featuredDualMon2}
                  </div>
                  <div
                    className="h-16 border border-white/[0.08] flex flex-col items-center justify-center px-2 text-center"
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

            {/* Featured 02: Instant Search & Scripture Lookup Visual */}
            <div className="p-6 sm:p-9 flex flex-col justify-between gap-8">
              <div>
                <span className="font-mono text-[11px] text-neutral-500">02</span>
                <h3 className="mt-3 text-xl sm:text-2xl font-semibold tracking-tight text-white">
                  {t.featuredSearchTitle}
                </h3>
                <p className="mt-3 text-[14.5px] leading-relaxed text-neutral-400">
                  {t.featuredSearchDesc}
                </p>
              </div>

              {/* Clean Mini Command Search Preview */}
              <div className="border border-white/[0.1] bg-[#08090b] divide-y divide-white/[0.07]">
                <div className="px-3.5 py-2.5 flex items-center justify-between text-[12px]">
                  <span className="font-mono text-white">
                    {t.featuredSearchPlaceholder}
                    <span className="inline-block w-1.5 h-3.5 bg-sky-400 ml-0.5 align-middle animate-pulse" />
                  </span>
                  <span className="font-mono text-[10px] text-neutral-500">3 HASIL</span>
                </div>
                <div className="px-3.5 py-2 flex items-center justify-between text-[12px] bg-white/[0.04]">
                  <span className="text-white font-medium">Kasih Setia-Mu</span>
                  <span className="font-mono text-[10px] text-neutral-400">PUJIAN · OFFLINE</span>
                </div>
                <div className="px-3.5 py-2 flex items-center justify-between text-[12px]">
                  <span className="text-neutral-300">Besar Setia-Mu (Great Is Thy Faithfulness)</span>
                  <span className="font-mono text-[10px] text-neutral-500">HIMNE</span>
                </div>
                <div className="px-3.5 py-2 flex items-center justify-between text-[12px]">
                  <span className="text-neutral-300">Mazmur 23:1–6</span>
                  <span className="font-mono text-[10px] text-neutral-500">ALKITAB · TB</span>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom 4 Architectural Cells */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-x border-b border-white/[0.08] divide-y sm:divide-y-0 sm:divide-x divide-white/[0.08]">
            {t.capabilities.map((cap) => (
              <div
                key={cap.num}
                className="p-6 sm:p-8 hover:bg-white/[0.02] transition-colors flex flex-col justify-between"
              >
                <div>
                  <span className="font-mono text-[11px] text-neutral-500">{cap.num}</span>
                  <h3 className="mt-3.5 text-[16px] font-semibold tracking-tight text-white">
                    {cap.title}
                  </h3>
                  <p className="mt-2.5 text-[13.5px] leading-[1.65] text-neutral-400">
                    {cap.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* WINDOWS DESKTOP (.EXE) & INSTALLATION GUIDE */}
        <section
          id="install-exe"
          className="relative border-t border-white/[0.08] px-5 sm:px-8 lg:px-12 py-20 sm:py-28 lg:py-32"
        >
          <CornerCrosshair position="tl" />
          <CornerCrosshair position="tr" />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
            {/* Left Column: Overview + Technical Spec Table + Download */}
            <div className="lg:col-span-5 space-y-7">
              <div>
                <p className="font-mono text-[11px] tracking-[0.16em] uppercase text-neutral-500">
                  {t.installKicker}
                </p>
                <h2 className="mt-3 text-3xl sm:text-4xl font-semibold tracking-[-0.03em] text-white leading-[1.12]">
                  {t.installHeading}
                </h2>
                <p className="mt-4 text-[15px] leading-[1.7] text-neutral-400">{t.installIntro}</p>
              </div>

              {/* Clean Architectural Spec Sheet */}
              <dl className="border border-white/[0.08] bg-[#0b0c10]/80 divide-y divide-white/[0.07] text-[13px]">
                {t.installSpecs.map((row) => (
                  <div key={row.key} className="px-4 py-3 flex items-center justify-between gap-4">
                    <dt className="font-mono text-[11px] uppercase tracking-wider text-neutral-500">
                      {row.key}
                    </dt>
                    <dd className="text-neutral-200 font-medium text-right">{row.val}</dd>
                  </div>
                ))}
              </dl>

              <div>
                <a
                  href={DESKTOP_DOWNLOAD_URL}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 rounded-md bg-white hover:bg-neutral-200 px-6 py-3 text-[13.5px] font-semibold text-black transition-colors"
                >
                  <Download className="h-4 w-4" />
                  <span>{t.installBtn}</span>
                </a>
              </div>
            </div>

            {/* Right Column: Spacious Numbered Installation Steps */}
            <div className="lg:col-span-7 border border-white/[0.08] bg-[#0b0c10]/60 p-6 sm:p-9">
              <p className="font-mono text-[11px] tracking-[0.16em] uppercase text-neutral-500 pb-5 border-b border-white/[0.08]">
                {t.installStepsLabel}
              </p>

              <ol className="divide-y divide-white/[0.08]">
                {t.installSteps.map((step) => (
                  <li
                    key={step.num}
                    className="py-6 sm:py-7 grid grid-cols-[2.5rem_1fr] gap-4 items-baseline"
                  >
                    <span className="font-mono text-[12px] text-neutral-500">{step.num}</span>
                    <div>
                      <h3 className="text-[16px] font-semibold text-white">{step.title}</h3>
                      <p className="mt-2 text-[14px] leading-[1.7] text-neutral-400">{step.desc}</p>
                    </div>
                  </li>
                ))}
              </ol>

              <div className="mt-2 pt-5 border-t border-white/[0.08] text-[13px] leading-relaxed text-neutral-400">
                {t.installSyncNote}
              </div>
            </div>
          </div>
        </section>

        {/* QUIET EDITORIAL CLOSING BAND */}
        <section className="relative border-t border-white/[0.08] px-5 sm:px-8 lg:px-12 py-20 sm:py-24">
          <CornerCrosshair position="tl" />
          <CornerCrosshair position="tr" />

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
            <div className="max-w-xl">
              <h2 className="text-2xl sm:text-4xl font-semibold tracking-[-0.03em] text-white">
                {t.closingTitle}
              </h2>
              <p className="mt-3 text-[15px] text-neutral-400">{t.closingSub}</p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
              <Link
                href="/studio/?auth=signup"
                className="inline-flex items-center justify-center gap-2 rounded-md bg-white hover:bg-neutral-200 px-6 py-3 text-[13.5px] font-semibold text-black transition-colors"
              >
                <span>{t.ctaSignup}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/studio/"
                className="inline-flex items-center justify-center rounded-md border border-white/[0.16] hover:border-white/35 px-5 py-3 text-[13.5px] font-medium text-neutral-200 hover:text-white transition-colors"
              >
                {t.ctaGuest}
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* MINIMALIST FOOTER */}
      <footer className="relative z-10 border-t border-white/[0.08]">
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-12 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[12.5px] text-neutral-500">
          <div className="flex items-center gap-2.5">
            <WorshellLogo className="h-6 w-6 rounded" />
            <span className="text-neutral-300 font-medium">Worshell</span>
            <span>·</span>
            <span>{t.footerAuthor}</span>
          </div>

          <div className="flex flex-wrap items-center gap-6">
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
