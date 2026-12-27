'use client';

import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { WorshellLogo } from '@/components/WorshellLogo';
import { AppLanguage } from '@/lib/i18n';

interface DemoItemSlide {
  label: string;
  lines: string[];
}

interface DemoItem {
  id: string;
  kind: 'song' | 'bible';
  title: string;
  subtitle: string;
  slides: DemoItemSlide[];
}

const DEMO_ITEMS: DemoItem[] = [
  {
    id: 'bapa',
    kind: 'song',
    title: 'Bapa Engkau Sungguh Baik',
    subtitle: 'Nikita • Key G',
    slides: [
      {
        label: 'BAIT 1',
        lines: [
          'Bapa Engkau sungguh baik',
          'Kasih-Mu melimpah di hidupku',
          'Bapa ku berterima kasih',
          'Berkat-Mu hari ini yang Kau sediakan bagiku',
        ],
      },
      {
        label: 'REFF',
        lines: [
          'Ku naikkan syukurku buat hari yang Kau bri',
          'Tak habis-habisnya kasih dan rahmat-Mu',
          'Selalu baru dan tak pernah terlambat pertolongan-Mu',
          'Besar setia-Mu di sepanjang hidupku',
        ],
      },
      {
        label: 'BRIDGE',
        lines: [
          'Sungguh besar kasih-Mu Bapa',
          'Setia-Mu nyata selamanya',
          'Ku bersyukur dan menyembah-Mu',
        ],
      },
    ],
  },
  {
    id: 'kasih',
    kind: 'song',
    title: 'Kasih Setia-Mu',
    subtitle: 'Pujian Rohani • Key D',
    slides: [
      {
        label: 'BAIT 1',
        lines: [
          'Kasih setia-Mu yang kurasakan',
          'Lebih tinggi dari langit biru',
          'Kebaikan-Mu yang t’lah Kau nyatakan',
          'Lebih dalam dari lautan',
        ],
      },
      {
        label: 'REFF',
        lines: [
          'Berkat-Mu yang telah kuterima',
          'Sempat membuatku terpesona',
          'Apa yang tak pernah kupikirkan',
          'Itu yang Kau sediakan bagiku',
        ],
      },
    ],
  },
  {
    id: 'allah-baik',
    kind: 'song',
    title: 'Allah Itu Baik',
    subtitle: 'Pujian Rohani • Key C',
    slides: [
      {
        label: 'BAIT 1',
        lines: [
          'Allah itu baik, sungguh baik bagiku',
          'Ditunjukkan-Nya kasih setia-Nya',
          'Dia menyediakan yang kuperlukan',
          'Menyatakan kebaikan-Nya padaku',
        ],
      },
      {
        label: 'REFF',
        lines: [
          'Kasih setia-Nya tak pernah berubah',
          'Dulu s’karang dan s’lamanya',
          'Ajaiblah kuasa dalam nama-Nya',
          'Yesusku luar biasa',
        ],
      },
    ],
  },
  {
    id: 'hati-hamba',
    kind: 'song',
    title: 'Hati Sebagai Hamba',
    subtitle: 'Jonathan Prawira • Key E',
    slides: [
      {
        label: 'BAIT 1',
        lines: [
          'Ku tak membawa apa pun juga',
          'Saat ku datang ke dunia',
          'Ku tinggal semua pada akhirnya',
          'Saat ku kembali ke surga',
        ],
      },
      {
        label: 'REFF',
        lines: [
          'Inilah yang ku punya, hati sebagai hamba',
          'Yang mau taat dan setia pada-Mu Bapa',
          'Ke mana pun ku bawa, hati yang menyembah',
          'Dalam roh dan kebenaran sampai s’lamanya',
        ],
      },
    ],
  },
  {
    id: 'mazmur-23',
    kind: 'bible',
    title: 'Mazmur 23:1–3',
    subtitle: 'Alkitab TB',
    slides: [
      {
        label: 'AYAT 1–2',
        lines: [
          'TUHAN adalah gembalaku,',
          'takkan kekurangan aku.',
          'Ia membaringkan aku di padang yang berumput hijau,',
          'Ia membimbing aku ke air yang tenang.',
        ],
      },
      {
        label: 'AYAT 3',
        lines: [
          'Ia menyegarkan jiwaku.',
          'Ia menuntun aku di jalan yang benar',
          'oleh karena nama-Nya.',
        ],
      },
    ],
  },
  {
    id: 'yohanes-3-16',
    kind: 'bible',
    title: 'Yohanes 3:16',
    subtitle: 'Alkitab TB',
    slides: [
      {
        label: 'AYAT 16',
        lines: [
          'Karena begitu besar kasih Allah akan dunia ini,',
          'sehingga Ia telah mengaruniakan Anak-Nya yang tunggal,',
          'supaya setiap orang yang percaya kepada-Nya',
          'tidak binasa, melainkan beroleh hidup yang kekal.',
        ],
      },
    ],
  },
  {
    id: 'filipi-4-13',
    kind: 'bible',
    title: 'Filipi 4:13',
    subtitle: 'Alkitab TB',
    slides: [
      {
        label: 'AYAT 13',
        lines: [
          'Segala perkara dapat kutanggung',
          'di dalam Dia yang memberi kekuatan kepadaku.',
        ],
      },
    ],
  },
];

interface DemoBg {
  id: string;
  name: string;
  style: string;
}

const DEMO_BGS: DemoBg[] = [
  {
    id: 'cathedral',
    name: 'Cathedral Light',
    style:
      'radial-gradient(ellipse 85% 65% at 50% 0%, rgba(56,189,248,0.42), transparent 65%), radial-gradient(ellipse 65% 55% at 88% 95%, rgba(245,158,11,0.28), transparent 65%), linear-gradient(160deg, #060e1f 0%, #0d1a35 50%, #141226 100%)',
  },
  {
    id: 'electric',
    name: 'Electric Blue',
    style:
      'radial-gradient(ellipse 80% 70% at 20% 15%, rgba(99,102,241,0.45), transparent 65%), radial-gradient(ellipse 75% 65% at 85% 85%, rgba(14,165,233,0.4), transparent 65%), linear-gradient(160deg, #040714 0%, #0b1437 52%, #06182c 100%)',
  },
  {
    id: 'golden',
    name: 'Golden Glory',
    style:
      'radial-gradient(ellipse 85% 65% at 50% 8%, rgba(245,158,11,0.38), transparent 65%), radial-gradient(ellipse 65% 55% at 15% 92%, rgba(225,29,72,0.24), transparent 65%), linear-gradient(160deg, #160b06 0%, #24130b 52%, #0e0a12 100%)',
  },
  {
    id: 'violet',
    name: 'Violet Silk',
    style:
      'radial-gradient(ellipse 80% 65% at 75% 15%, rgba(192,38,211,0.34), transparent 65%), radial-gradient(ellipse 70% 65% at 20% 85%, rgba(59,130,246,0.32), transparent 65%), linear-gradient(160deg, #0e0717 0%, #1a0f2e 52%, #091124 100%)',
  },
];

type OutputMode = 'live' | 'clear' | 'welcome' | 'black';

interface InteractiveStudioDemoProps {
  lang: AppLanguage;
}

export const InteractiveStudioDemo: React.FC<InteractiveStudioDemoProps> = ({ lang }) => {
  const [leftTab, setLeftTab] = useState<'song' | 'bible'>('song');
  const [selectedId, setSelectedId] = useState<string>(DEMO_ITEMS[0].id);
  const [slideIdx, setSlideIdx] = useState<number>(0);
  const [mode, setMode] = useState<OutputMode>('live');
  const [bgId, setBgId] = useState<string>(DEMO_BGS[0].id);
  const [italicFont, setItalicFont] = useState<boolean>(false);

  const selectedItem = DEMO_ITEMS.find((i) => i.id === selectedId) || DEMO_ITEMS[0];
  const activeSlide = selectedItem.slides[slideIdx] || selectedItem.slides[0];
  const nextSlide =
    slideIdx + 1 < selectedItem.slides.length ? selectedItem.slides[slideIdx + 1] : null;
  const activeBg = DEMO_BGS.find((b) => b.id === bgId) || DEMO_BGS[0];
  const filteredItems = DEMO_ITEMS.filter((i) => i.kind === leftTab);
  const scheduleItems = [DEMO_ITEMS[0], DEMO_ITEMS[1], DEMO_ITEMS[4]];

  const selectItem = (item: DemoItem) => {
    setSelectedId(item.id);
    setSlideIdx(0);
    setMode('live');
    setLeftTab(item.kind);
  };

  const stepSlide = (delta: number) => {
    setMode('live');
    setSlideIdx((prev) => {
      const next = prev + delta;
      if (next < 0) return 0;
      if (next >= selectedItem.slides.length) return selectedItem.slides.length - 1;
      return next;
    });
  };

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
        setMode('live');
        setSlideIdx((prev) => Math.min(selectedItem.slides.length - 1, prev + 1));
      } else if (e.key === 'ArrowLeft') {
        setMode('live');
        setSlideIdx((prev) => Math.max(0, prev - 1));
      } else if (e.key === 'c' || e.key === 'C') {
        setMode((m) => (m === 'clear' ? 'live' : 'clear'));
      } else if (e.key === 'b' || e.key === 'B') {
        setMode((m) => (m === 'black' ? 'live' : 'black'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedItem.slides.length]);

  const isEn = lang === 'en';

  return (
    <div className="w-full rounded-xl border border-white/[0.12] bg-[#08080a] overflow-hidden shadow-2xl shadow-black/75">
      {/* MINI STUDIO TOP HEADER (Authentic Replica of Worshell Operator Console) */}
      <div className="h-11 px-3.5 border-b border-white/[0.08] bg-[#09090b] flex items-center justify-between gap-3 text-[11px]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-1.5 shrink-0">
            <WorshellLogo className="h-5 w-5 rounded" />
            <span className="font-bold text-white text-[12px] tracking-tight">Worshell</span>
            <span className="hidden sm:inline text-[9px] font-extrabold tracking-widest text-sky-400">
              MULTIMEDIA
            </span>
          </div>
          <div className="hidden md:flex items-center gap-3.5 text-neutral-500 text-[11px] pl-1">
            <span>File</span>
            <span>{isEn ? 'Schedule' : 'Jadwal'}</span>
            <span>{isEn ? 'Songs' : 'Lagu'}</span>
            <span>Live</span>
            <span>{isEn ? 'Settings' : 'Pengaturan'}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline-flex items-center gap-1.5 rounded-md bg-emerald-600/20 border border-emerald-500/35 px-2.5 py-1 text-[10.5px] font-semibold text-emerald-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            {isEn ? 'Projector Live' : 'Proyektor Sedang Tayang'}
          </span>
          <span className="font-mono text-[10px] text-neutral-500 uppercase">
            {isEn ? 'Interactive Demo' : 'Demo Interaktif'}
          </span>
        </div>
      </div>

      {/* MOBILE QUICK PICKER (Shows on small screens where 3-column rail stacks) */}
      <div className="lg:hidden border-b border-white/[0.08] bg-[#0a0b0e] px-3 py-2.5 flex items-center gap-2 overflow-x-auto">
        {DEMO_ITEMS.slice(0, 5).map((item) => {
          const active = item.id === selectedItem.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => selectItem(item)}
              className={`shrink-0 rounded-md px-2.5 py-1 text-[11.5px] font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-white text-black'
                  : 'border border-white/[0.1] text-neutral-300 hover:text-white'
              }`}
            >
              {item.title}
            </button>
          );
        })}
      </div>

      {/* SIGNATURE 3-COLUMN WORSHELL STUDIO WORKSPACE */}
      <div className="grid grid-cols-1 lg:grid-cols-[215px_1fr_255px] min-h-[430px]">
        {/* COLUMN 1: LEFT PUSTAKA RAIL (Songs & Bible) */}
        <aside className="hidden lg:flex flex-col border-r border-white/[0.08] bg-[#0a0a0d]">
          <div className="p-2.5 border-b border-white/[0.08] grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={() => setLeftTab('song')}
              className={`rounded-md py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                leftTab === 'song'
                  ? 'bg-white/[0.12] text-white'
                  : 'text-neutral-500 hover:text-neutral-200'
              }`}
            >
              {isEn ? 'Songs' : 'Lagu'}
            </button>
            <button
              type="button"
              onClick={() => setLeftTab('bible')}
              className={`rounded-md py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                leftTab === 'bible'
                  ? 'bg-white/[0.12] text-white'
                  : 'text-neutral-500 hover:text-neutral-200'
              }`}
            >
              {isEn ? 'Bible' : 'Alkitab'}
            </button>
          </div>

          <div className="p-2 space-y-1 flex-1">
            {filteredItems.map((item) => {
              const isSelected = item.id === selectedItem.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectItem(item)}
                  className={`w-full text-left rounded-lg px-2.5 py-2 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-sky-500/15 border border-sky-400/35 text-white'
                      : 'border border-transparent text-neutral-300 hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="text-[12px] font-medium truncate">{item.title}</div>
                  <div className="text-[10px] text-neutral-500 truncate mt-0.5">
                    {item.subtitle}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="px-3 py-2 border-t border-white/[0.08] font-mono text-[10px] text-neutral-500 flex items-center justify-between">
            <span>{leftTab === 'song' ? '4.283 lagu' : 'TB · NIV · KJV'}</span>
            <span className="text-emerald-400">Offline</span>
          </div>
        </aside>

        {/* COLUMN 2: CENTER HERO LIVE OUTPUT + SLIDE BERIKUTNYA + CONTROLS + BACKGROUNDS */}
        <div className="p-3 sm:p-4 flex flex-col justify-between gap-3 bg-[#08080a] min-w-0">
          {/* Top Jadwal Quick-Pill Ribbon */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <span className="font-mono text-[10px] uppercase tracking-wider text-neutral-500 shrink-0">
              {isEn ? 'SCHEDULE' : 'JADWAL'}
            </span>
            {scheduleItems.map((item, idx) => {
              const active = item.id === selectedItem.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectItem(item)}
                  className={`shrink-0 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                      : 'bg-white/[0.03] text-neutral-400 border border-white/[0.08] hover:text-white'
                  }`}
                >
                  {idx + 1}. {item.title}
                </button>
              );
            })}
          </div>

          {/* Asymmetric 2-Monitor Broadcast Deck (64% LIVE OUTPUT + 36% SLIDE BERIKUTNYA) */}
          <div className="grid grid-cols-1 md:grid-cols-[1.6fr_1fr] gap-3 items-stretch">
            {/* Primary Hero LIVE OUTPUT */}
            <div className="flex flex-col gap-1.5 min-w-0">
              <div className="flex items-center justify-between text-[10px] font-mono">
                <span className="inline-flex items-center gap-1.5 text-emerald-400 font-semibold">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  LIVE OUTPUT
                </span>
                <span className="text-neutral-400 truncate pl-2">
                  {selectedItem.title} · {slideIdx + 1}/{selectedItem.slides.length}
                </span>
              </div>

              <div className="relative aspect-video w-full rounded-lg overflow-hidden border border-emerald-500/50 bg-black">
                {mode !== 'black' &&
                  DEMO_BGS.map((bg) => (
                    <div
                      key={bg.id}
                      className="absolute inset-0 transition-opacity duration-1000 ease-in-out"
                      style={{
                        background: bg.style,
                        opacity: activeBg.id === bg.id ? 1 : 0,
                      }}
                    />
                  ))}

                <div className="relative z-10 h-full w-full flex items-center justify-center px-5 sm:px-7 text-center">
                  {mode === 'black' ? (
                    <span className="font-mono text-[10px] uppercase tracking-widest text-neutral-600">
                      {isEn ? 'BLACK SCREEN' : 'LAYAR GELAP'}
                    </span>
                  ) : mode === 'clear' ? (
                    <span className="font-mono text-[10px] uppercase tracking-widest text-white/45">
                      {isEn ? 'CLEAR' : 'TEKS DIKOSONGKAN'}
                    </span>
                  ) : mode === 'welcome' ? (
                    <div key="welcome" className="space-y-1 animate-fade-in">
                      <p className="font-mono text-[10px] tracking-[0.2em] uppercase text-sky-300">
                        {isEn ? 'WELCOME' : 'SELAMAT DATANG'}
                      </p>
                      <p className="font-brush italic text-xl sm:text-2xl text-white font-semibold">
                        {isEn ? 'Sunday Worship Service' : 'Ibadah Raya Minggu'}
                      </p>
                      <p className="text-[11px] text-white/70">
                        {isEn ? 'God bless you' : 'Tuhan Yesus Memberkati'}
                      </p>
                    </div>
                  ) : (
                    <div
                      key={`${selectedItem.id}-${slideIdx}-${italicFont ? 'i' : 's'}`}
                      className="space-y-1 animate-fade-in"
                    >
                      {activeSlide.lines.map((line, idx) => (
                        <p
                          key={idx}
                          className={`text-white leading-snug drop-shadow-[0_3px_12px_rgba(0,0,0,0.85)] ${
                            italicFont
                              ? 'font-brush italic font-semibold text-base sm:text-xl'
                              : 'font-semibold text-[13px] sm:text-[16px] tracking-tight'
                          }`}
                        >
                          {line}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Secondary Monitor: SLIDE BERIKUTNYA */}
            <div className="hidden md:flex flex-col justify-between gap-2 rounded-lg border border-white/[0.08] bg-[#0c0d10] p-2">
              <div className="flex items-center justify-between text-[10px] font-mono text-neutral-400">
                <span>{isEn ? 'NEXT SLIDE' : 'SLIDE BERIKUTNYA'}</span>
                {nextSlide && (
                  <span className="text-sky-400">
                    {slideIdx + 2}/{selectedItem.slides.length}
                  </span>
                )}
              </div>

              {nextSlide ? (
                <button
                  type="button"
                  onClick={() => stepSlide(1)}
                  className="relative aspect-video w-full rounded-md overflow-hidden border border-white/[0.08] hover:border-sky-400/50 transition-colors cursor-pointer text-center px-3 flex items-center justify-center"
                  style={{ background: activeBg.style }}
                >
                  <div className="space-y-0.5">
                    {nextSlide.lines.slice(0, 3).map((line, i) => (
                      <p
                        key={i}
                        className="text-[9.5px] leading-tight text-white/90 font-medium drop-shadow"
                      >
                        {line}
                      </p>
                    ))}
                  </div>
                </button>
              ) : (
                <div className="aspect-video w-full rounded-md border border-dashed border-white/[0.1] flex items-center justify-center text-[10px] font-mono text-neutral-500">
                  {isEn ? 'END OF SLIDES' : 'AKHIR SLIDE'}
                </div>
              )}

              <button
                type="button"
                disabled={!nextSlide}
                onClick={() => stepSlide(1)}
                className="w-full rounded-md bg-white hover:bg-neutral-200 disabled:opacity-35 disabled:cursor-not-allowed py-1.5 text-[11px] font-semibold text-black transition-colors cursor-pointer"
              >
                {isEn ? 'Next Slide →' : 'Maju Berikutnya →'}
              </button>
            </div>
          </div>

          {/* 1-Row Broadcast Control Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                aria-label="Slide sebelumnya"
                onClick={() => stepSlide(-1)}
                disabled={slideIdx === 0}
                className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-white/[0.12] text-neutral-300 hover:text-white disabled:opacity-35 cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Slide berikutnya"
                onClick={() => stepSlide(1)}
                disabled={slideIdx >= selectedItem.slides.length - 1}
                className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-white/[0.12] text-neutral-300 hover:text-white disabled:opacity-35 cursor-pointer"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>

              {(
                [
                  { id: 'live', label: isEn ? 'Lyrics' : 'Lirik' },
                  { id: 'clear', label: 'Clear' },
                  { id: 'welcome', label: isEn ? 'Welcome' : 'Sambutan' },
                  { id: 'black', label: isEn ? 'Black' : 'Gelap' },
                ] as const
              ).map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setMode(btn.id)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold border transition-colors cursor-pointer ${
                    mode === btn.id
                      ? btn.id === 'live'
                        ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-300'
                        : 'border-white/40 bg-white/[0.12] text-white'
                      : 'border-white/[0.1] text-neutral-400 hover:text-white'
                  }`}
                >
                  {btn.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setItalicFont((v) => !v)}
              className="rounded-md border border-white/[0.12] hover:border-white/30 px-2.5 py-1 text-[11px] text-neutral-300 hover:text-white transition-colors cursor-pointer"
            >
              {italicFont
                ? isEn
                  ? 'Font: Serif Italic'
                  : 'Font: Miring Elegan'
                : isEn
                  ? 'Font: Modern Sans'
                  : 'Font: Modern Bersih'}
            </button>
          </div>

          {/* Mini Background Picker (Studio Dock) */}
          <div className="pt-2 border-t border-white/[0.08]">
            <div className="font-mono text-[10px] uppercase tracking-wider text-neutral-500 mb-2">
              {isEn ? 'BACKGROUND PRESETS' : 'PILIH BACKGROUND'}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {DEMO_BGS.map((bg) => {
                const active = bg.id === activeBg.id;
                return (
                  <button
                    key={bg.id}
                    type="button"
                    onClick={() => {
                      setBgId(bg.id);
                      if (mode === 'black') setMode('live');
                    }}
                    className={`group rounded-md overflow-hidden border text-left transition-all cursor-pointer ${
                      active
                        ? 'border-sky-400 ring-1 ring-sky-400/40'
                        : 'border-white/[0.1] hover:border-white/30'
                    }`}
                  >
                    <div className="h-10 w-full" style={{ background: bg.style }} />
                    <div className="px-2 py-1 bg-[#0c0d11] text-[10px] font-medium text-neutral-300 truncate">
                      {bg.name}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* COLUMN 3: RIGHT SLIDE DECK */}
        <aside className="border-t lg:border-t-0 lg:border-l border-white/[0.08] bg-[#0a0a0d] p-3 flex flex-col gap-2.5">
          <div className="pb-2 border-b border-white/[0.08]">
            <div className="text-[13px] font-semibold text-white truncate">
              {selectedItem.title}
            </div>
            <div className="text-[10.5px] text-neutral-500 mt-0.5">
              {selectedItem.subtitle} · {selectedItem.slides.length} Slide
            </div>
          </div>

          <div className="space-y-2 flex-1">
            {selectedItem.slides.map((sl, idx) => {
              const isLive = idx === slideIdx && mode === 'live';
              return (
                <button
                  key={`${selectedItem.id}-${idx}`}
                  type="button"
                  onClick={() => {
                    setSlideIdx(idx);
                    setMode('live');
                  }}
                  className={`w-full text-left rounded-lg border p-2.5 transition-colors cursor-pointer ${
                    isLive
                      ? 'border-emerald-500/70 bg-emerald-500/[0.08]'
                      : 'border-white/[0.08] bg-[#0f1014] hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-[9.5px] mb-1">
                    <span className={isLive ? 'text-emerald-300 font-semibold' : 'text-neutral-500'}>
                      {idx + 1} · {sl.label}
                    </span>
                    {isLive && <span className="text-emerald-400 font-bold">● LIVE</span>}
                  </div>
                  <p className="text-[11.5px] text-neutral-200 leading-snug line-clamp-3">
                    {sl.lines.join(' / ')}
                  </p>
                </button>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
};
