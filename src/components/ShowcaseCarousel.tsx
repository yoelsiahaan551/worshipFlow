'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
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
    src: '/showcase/step-1-studio.jpg',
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
    src: '/showcase/step-2-bible.jpg',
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
    src: '/showcase/step-3-welcome.jpg',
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
    src: '/showcase/step-4-projector.jpg',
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

interface ShowcaseCarouselProps {
  lang: AppLanguage;
}

export const ShowcaseCarousel: React.FC<ShowcaseCarouselProps> = ({ lang }) => {
  const [index, setIndex] = useState(0);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const startXRef = useRef<number | null>(null);
  const isEn = lang === 'en';

  const goTo = useCallback((next: number) => {
    setIndex((next + SLIDES.length) % SLIDES.length);
  }, []);

  const prev = useCallback(() => goTo(index - 1), [goTo, index]);
  const next = useCallback(() => goTo(index + 1), [goTo, index]);

  // Keyboard arrow navigation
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
      if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft') prev();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [next, prev]);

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
    if (delta <= -45) next();
    else if (delta >= 45) prev();
    startXRef.current = null;
    setIsDragging(false);
    setDragOffsetPx(0);
  };

  const current = SLIDES[index];

  return (
    <div className="space-y-6">
      {/* Swipeable 16:9 Real Screenshot Viewport */}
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
              isDragging ? '' : 'transition-transform duration-500 ease-out'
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
                  className="w-full h-full object-cover"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Minimal Left / Right Overlay Controls */}
        <button
          type="button"
          onClick={prev}
          aria-label={isEn ? 'Previous screenshot' : 'Gambar sebelumnya'}
          className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 h-9 w-9 sm:h-10 sm:w-10 rounded-full bg-black/65 hover:bg-black/85 border border-white/15 text-white inline-flex items-center justify-center backdrop-blur-sm transition-opacity sm:opacity-80 sm:group-hover:opacity-100 cursor-pointer"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={next}
          aria-label={isEn ? 'Next screenshot' : 'Gambar berikutnya'}
          className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 h-9 w-9 sm:h-10 sm:w-10 rounded-full bg-black/65 hover:bg-black/85 border border-white/15 text-white inline-flex items-center justify-center backdrop-blur-sm transition-opacity sm:opacity-80 sm:group-hover:opacity-100 cursor-pointer"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {/* Caption & Step Controls (Open Layout, Zero Card Boxes) */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pt-1">
        <div className="max-w-2xl">
          <div className="flex items-center gap-3 font-mono text-[11px] text-neutral-500">
            <span className="text-sky-400">
              {current.num} / 0{SLIDES.length}
            </span>
            <span>·</span>
            <span>{isEn ? 'SWIPE OR CLICK TO BROWSE' : 'GESER ATAU KLIK LANGKAH DI BAWAH'}</span>
          </div>
          <h3 className="mt-2 text-lg sm:text-xl font-semibold text-white">
            {isEn ? current.titleEn : current.titleId}
          </h3>
          <p className="mt-1.5 text-[14px] leading-relaxed text-neutral-400">
            {isEn ? current.descEn : current.descId}
          </p>
        </div>

        {/* Clean Step Indicator Dots / Prev-Next */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={prev}
            className="h-9 px-3 rounded-md border border-white/[0.14] hover:border-white/35 text-[12.5px] font-medium text-neutral-300 hover:text-white transition-colors cursor-pointer"
          >
            ← {isEn ? 'Prev' : 'Sebelumnya'}
          </button>
          <button
            type="button"
            onClick={next}
            className="h-9 px-3.5 rounded-md bg-white hover:bg-neutral-200 text-[12.5px] font-semibold text-black transition-colors cursor-pointer"
          >
            {isEn ? 'Next' : 'Berikutnya'} →
          </button>
        </div>
      </div>

      {/* 4-Step Quick Strip (Open Hairline Tabs) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-white/[0.08]">
        {SLIDES.map((slide, idx) => {
          const active = idx === index;
          return (
            <button
              key={slide.num}
              type="button"
              onClick={() => setIndex(idx)}
              className="text-left group cursor-pointer pt-2 relative"
            >
              <span
                className={`absolute top-0 left-0 right-0 h-[1.5px] transition-colors ${
                  active ? 'bg-white' : 'bg-transparent group-hover:bg-white/25'
                }`}
              />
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
