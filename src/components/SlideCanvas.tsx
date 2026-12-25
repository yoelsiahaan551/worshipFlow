'use client';

import React, { useMemo } from 'react';
import { LiveProjectionState } from '@/types/worship';
import { MotionBackground } from '@/components/MotionBackground';

interface SlideCanvasProps {
  state: LiveProjectionState;
  isPreview?: boolean;
  className?: string;
}

export const SlideCanvas: React.FC<SlideCanvasProps> = ({
  state,
  isPreview = false,
  className = '',
}) => {
  const { typography, mode, slideLines, songTitle, songArtist, slideIndex } = state;

  const fontClass = useMemo(() => {
    switch (typography.fontFamily) {
      case 'serif':
        return 'font-serif';
      case 'display':
        return 'font-display';
      case 'clean':
        return 'font-clean';
      case 'rounded':
        return 'font-rounded';
      case 'lora':
        return 'font-lora';
      case 'classic':
        return 'font-classic';
      case 'condensed':
        return 'font-condensed';
      default:
        return 'font-sans';
    }
  }, [typography.fontFamily]);

  const textShadowStyle = useMemo<React.CSSProperties>(() => {
    switch (typography.textShadow) {
      case 'soft':
        return {
          textShadow: '0 2px 16px rgba(0,0,0,0.65), 0 1px 3px rgba(0,0,0,0.8)',
        };
      case 'outline':
        return {
          textShadow:
            '-2px -2px 0 rgba(0,0,0,0.85), 2px -2px 0 rgba(0,0,0,0.85), -2px 2px 0 rgba(0,0,0,0.85), 2px 2px 0 rgba(0,0,0,0.85), 0 4px 18px rgba(0,0,0,0.9)',
        };
      case 'strong':
      default:
        return {
          textShadow:
            '0 4px 24px rgba(0,0,0,0.92), 0 2px 8px rgba(0,0,0,0.95), 0 0 40px rgba(0,0,0,0.55)',
        };
    }
  }, [typography.textShadow]);

  const transitionAnimClass = useMemo(() => {
    switch (typography.transition) {
      case 'slide':
        return 'animate-slide-up-in';
      case 'zoom':
        return 'animate-zoom-in';
      case 'fade':
        return 'animate-fade-in';
      case 'none':
      default:
        return '';
    }
  }, [typography.transition]);

  // Anti-clipping smart font scaling so long slides NEVER cut off any word or line on the projector
  const effectiveFontSizeCqw = useMemo(() => {
    const base = typography.fontSize;
    if (slideLines.length === 0) return base;

    const totalChars = slideLines.reduce((acc, l) => acc + l.length, 0);
    const maxLineLen = slideLines.reduce((acc, l) => Math.max(acc, l.length), 0);
    // Estimate wrapped visual lines at current width (~86cqw container)
    const charsPerLine = Math.max(14, Math.floor(86 / (base * 0.56)));
    const estimatedVisualLines = slideLines.reduce(
      (acc, l) => acc + Math.max(1, Math.ceil(l.length / charsPerLine)),
      0
    );

    let scale = 1;
    if (estimatedVisualLines >= 8) scale = 0.72;
    else if (estimatedVisualLines >= 6) scale = 0.82;
    else if (estimatedVisualLines === 5) scale = 0.9;

    if (maxLineLen > 52 || totalChars > 180) {
      scale = Math.min(scale, 0.84);
    }

    return Math.max(2.6, Number((base * scale).toFixed(2)));
  }, [typography.fontSize, slideLines]);

  const slideKey = `${state.songId ?? 'none'}-${slideIndex}-${slideLines.join('|')}-${mode}`;

  return (
    <div
      className={`relative overflow-hidden select-none bg-black ${className}`}
      style={{ containerType: 'inline-size' }}
    >
      {/* Animated Worship Background */}
      <MotionBackground
        presetId={state.backgroundId}
        customUrl={state.customBackgroundUrl}
        customType={state.customBackgroundType}
        isPreview={isPreview}
      />

      {/* Contrast Scrim for maximum congregation readability */}
      <div
        className="absolute inset-0 transition-opacity duration-500 pointer-events-none"
        style={{
          background: `radial-gradient(circle at center, rgba(0,0,0,${Math.max(
            0,
            typography.overlayOpacity - 0.08
          )}) 0%, rgba(0,0,0,${Math.min(0.92, typography.overlayOpacity + 0.22)}) 100%)`,
        }}
      />

      {/* Mode: LIVE Lyrics */}
      {mode === 'live' && slideLines.length > 0 && (
        <div
          key={slideKey}
          className={`absolute inset-0 flex flex-col justify-center px-[7cqw] py-[5cqw] ${transitionAnimClass} ${
            typography.textAlign === 'center' ? 'items-center text-center' : 'items-start text-left'
          }`}
        >
          <div
            className={`max-w-[86cqw] max-h-full text-white font-semibold tracking-tight leading-[1.3] break-words ${fontClass} ${
              typography.uppercase ? 'uppercase tracking-[0.04em]' : ''
            }`}
            style={{
              fontSize: `${effectiveFontSizeCqw}cqw`,
              ...textShadowStyle,
            }}
          >
            {slideLines.map((line, idx) => (
              <div key={idx} className="my-[0.16em]">
                {line}
              </div>
            ))}
          </div>

          {typography.showSongMeta && songTitle && (
            <div
              className="absolute bottom-[3.2cqw] left-[5cqw] right-[5cqw] flex items-center justify-between text-white/60 font-medium"
              style={{
                fontSize: '1.5cqw',
                textShadow: '0 1px 6px rgba(0,0,0,0.85)',
              }}
            >
              <span className="truncate">{songTitle}</span>
              {songArtist && <span className="truncate ml-4 opacity-80">{songArtist}</span>}
            </div>
          )}
        </div>
      )}

      {/* Mode: LOGO / Welcome Screen */}
      {mode === 'logo' && (
        <div
          key="mode-logo"
          className={`absolute inset-0 flex flex-col items-center justify-center text-center px-[8cqw] ${transitionAnimClass}`}
        >
          <div className="w-[8cqw] h-[0.22cqw] bg-gradient-to-r from-transparent via-amber-300/80 to-transparent mb-[2.4cqw]" />
          <h1
            className={`text-white font-bold tracking-wide ${fontClass}`}
            style={{
              fontSize: '5.6cqw',
              textShadow: '0 6px 32px rgba(0,0,0,0.85)',
            }}
          >
            {typography.churchName || 'Selamat Beribadah'}
          </h1>
          {typography.welcomeMessage && (
            <p
              className="text-amber-100/85 font-medium mt-[1.4cqw] tracking-wider"
              style={{
                fontSize: '2.3cqw',
                textShadow: '0 2px 14px rgba(0,0,0,0.8)',
              }}
            >
              {typography.welcomeMessage}
            </p>
          )}
          <div className="w-[8cqw] h-[0.22cqw] bg-gradient-to-r from-transparent via-amber-300/80 to-transparent mt-[2.4cqw]" />
        </div>
      )}

      {/* Mode: CLEAR shows only MotionBackground (zero text) */}

      {/* Mode: BLACK Screen smooth blackout curtain */}
      <div
        className={`absolute inset-0 bg-black pointer-events-none transition-opacity duration-500 ${
          mode === 'black' ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
};
