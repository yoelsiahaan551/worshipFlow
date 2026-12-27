'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { AppLanguage } from '@/lib/i18n';

interface ShowcaseSlide {
  num: string;
  src: string;
  titleId: string;
  descId: string;
  titleEn: string;
  descEn: string;
  altId: string;
  altEn: string;
}

const SLIDES: ShowcaseSlide[] = [
  {
    num: '01',
    src: '/showcase/step-1-studio.png',
    titleId: 'Pilih Lagu & Kontrol Live',
    descId:
      'Cari dari 4.283 katalog lagu di panel kiri, klik bait di panel kanan untuk langsung menayangkan, dan pantau Slide Berikutnya secara bersamaan.',
    titleEn: 'Pick Songs & Run Live',
    descEn:
      'Search 4,283 worship songs on the left, click any verse card on the right to project instantly, and keep an eye on the Next Slide preview.',
    altId: 'Tampilan asli Worshell Multimedia Studio dengan daftar lagu, LIVE OUTPUT, dan slide deck',
    altEn: 'Real Worshell Multimedia Studio workspace with song library, LIVE OUTPUT, and slide deck',
  },
  {
    num: '02',
    src: '/showcase/step-2-bible.png',
    titleId: 'Buka & Tayangkan Alkitab',
    descId:
      'Pindah ke tab Alkitab (66 kitab lengkap TB, BIS, FAYH, NIV, KJV), pilih kitab dan pasal, lalu klik ayat untuk langsung tampil di proyektor.',
    titleEn: 'Browse & Project Scripture',
    descEn:
      'Switch to the Bible tab (all 66 books across TB, BIS, FAYH, NIV, and KJV), select a passage, and click any verse to project immediately.',
    altId: 'Tampilan tab Alkitab di Worshell Studio menayangkan Mazmur 23:1',
    altEn: 'Bible tab inside Worshell Studio projecting Psalm 23:1 live',
  },
  {
    num: '03',
    src: '/showcase/step-3-welcome.png',
    titleId: 'Layar Sambutan, Countdown & Tipografi',
    descId:
      'Tampilkan layar sambutan ibadah, atur ukuran teks, tingkat gelap background, atau nyalakan hitung mundur pra-ibadah dari panel tengah.',
    titleEn: 'Welcome Screen, Countdown & Typography',
    descEn:
      'Trigger a welcome screen, fine-tune text size and background dimming, or start a pre-service countdown timer from the center dock.',
    altId: 'Tampilan kontrol Sambutan dan tipografi di Worshell Studio',
    altEn: 'Welcome screen and typography controls in Worshell Studio',
  },
  {
    num: '04',
    src: '/showcase/step-4-projector.png',
    titleId: 'Tampilan Bersih di Proyektor Jemaat',
    descId:
      'Layar jemaat tampil penuh 16:9 dengan teks tajam dan latar halus — terpisah sepenuhnya dari tampilan kontrol operator di laptop.',
    titleEn: 'Clean Full-Screen Congregation Output',
    descEn:
      'The congregation sees only a crisp 16:9 full-screen display with smooth dissolves — completely separate from your operator controls.',
    altId: 'Tampilan layar penuh proyektor jemaat Worshell Multimedia',
    altEn: 'Full-screen congregation projector display in Worshell Multimedia',
  },
];

const AUTO_SLIDE_MS = 4500;

interface ShowcaseCarouselProps {
  lang: AppLanguage;
}

export const ShowcaseCarousel: React.FC<ShowcaseCarouselProps> = ({ lang }) => {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const startXRef = useRef<number | null>(null);
  const isEn = lang === 'en';

  // Automatic smooth carousel advance (like a sleek product reel)
  useEffect(() => {
    if (paused || isDragging) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % SLIDES.length);
    }, AUTO_SLIDE_MS);
    return () => window.clearInterval(timer);
  }, [paused, isDragging, index]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    startXRef.current = e.clientX;
    setIsDragging(true);
    setDragOffsetPx(0);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || startXRef.current === null) return;
    setDragOffsetPx(e.clientX - startXRef.current);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || startXRef.current === null) return;
    const delta = e.clientX - startXRef.current;
    if (delta <= -45) setIndex((prev) => (prev + 1) % SLIDES.length);
    else if (delta >= 45) setIndex((prev) => (prev - 1 + SLIDES.length) % SLIDES.length);
    startXRef.current = null;
    setIsDragging(false);
    setDragOffsetPx(0);
  };

  const current = SLIDES[index];

  return (
    <div
      className="space-y-6"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* Clean Auto-Sliding 16:9 Real Screenshot Reel with Minimal Left/Right Arrows */}
      <div className="relative group">
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          style={{ touchAction: 'pan-y' }}
          className="relative aspect-video w-full rounded-xl overflow-hidden bg-black ring-1 ring-white/[0.12] shadow-2xl shadow-black/70 select-none cursor-grab active:cursor-grabbing"
        >
          <div
            className={`flex h-full w-full ${
              isDragging ? '' : 'transition-transform duration-700 ease-out'
            }`}
            style={{
              transform: `translate3d(calc(-${index * 100}% + ${dragOffsetPx}px), 0, 0)`,
            }}
          >
            {SLIDES.map((slide, i) => (
              <div key={slide.num} className="w-full h-full shrink-0 relative">
                <img
                  src={slide.src}
                  alt={isEn ? slide.altEn : slide.altId}
                  loading={i === 0 ? 'eager' : 'lazy'}
                  decoding="async"
                  draggable={false}
                  className="w-full h-full object-contain"
                />
              </div>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIndex((prev) => (prev - 1 + SLIDES.length) % SLIDES.length)}
          aria-label={isEn ? 'Previous screenshot' : 'Gambar sebelumnya'}
          className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 h-9 w-9 sm:h-10 sm:w-10 rounded-full bg-black/60 hover:bg-black/85 border border-white/15 text-white inline-flex items-center justify-center backdrop-blur-sm transition-opacity sm:opacity-75 sm:group-hover:opacity-100 cursor-pointer"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={() => setIndex((prev) => (prev + 1) % SLIDES.length)}
          aria-label={isEn ? 'Next screenshot' : 'Gambar berikutnya'}
          className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 h-9 w-9 sm:h-10 sm:w-10 rounded-full bg-black/60 hover:bg-black/85 border border-white/15 text-white inline-flex items-center justify-center backdrop-blur-sm transition-opacity sm:opacity-75 sm:group-hover:opacity-100 cursor-pointer"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {/* Clean Auto-Updating Caption */}
      <div className="max-w-2xl pt-1">
        <div className="flex items-center gap-3 font-mono text-[11px] text-neutral-500">
          <span className="text-sky-400">
            {current.num} / 0{SLIDES.length}
          </span>
          <span>·</span>
          <span>{isEn ? 'AUTO PREVIEW' : 'PRATINJAU OTOMATIS'}</span>
        </div>
        <h3 className="mt-2 text-lg sm:text-xl font-semibold text-white">
          {isEn ? current.titleEn : current.titleId}
        </h3>
        <p className="mt-1.5 text-[14px] leading-relaxed text-neutral-400">
          {isEn ? current.descEn : current.descId}
        </p>
      </div>

      {/* 4-Step Animated Progress Indicators */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-3">
        {SLIDES.map((slide, idx) => {
          const active = idx === index;
          return (
            <button
              key={slide.num}
              type="button"
              onClick={() => setIndex(idx)}
              className="text-left group cursor-pointer pt-3 relative"
            >
              <span className="absolute top-0 left-0 right-0 h-[2px] bg-white/[0.1] overflow-hidden">
                {active && (
                  <span
                    key={`${index}-${paused ? 'p' : 'r'}`}
                    className="block h-full w-full bg-white origin-left"
                    style={
                      paused
                        ? { transform: 'scaleX(1)' }
                        : {
                            animation: `showcaseProgress ${AUTO_SLIDE_MS}ms linear forwards`,
                          }
                    }
                  />
                )}
              </span>
              <span
                className={`font-mono text-[10.5px] ${
                  active ? 'text-sky-400' : 'text-neutral-500'
                }`}
              >
                {slide.num}
              </span>
              <div
                className={`mt-1 text-[13px] font-medium leading-snug transition-colors ${
                  active ? 'text-white' : 'text-neutral-400 group-hover:text-neutral-200'
                }`}
              >
                {isEn ? slide.titleEn : slide.titleId}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
