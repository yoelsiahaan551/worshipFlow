'use client';

import React, { useMemo } from 'react';
import { LiveProjectionState, TextStyleOption } from '@/types/worship';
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

  const activeTextStyle: TextStyleOption = typography.textStyle ?? 'clean-worship';

  const styledTextVisual = useMemo(() => {
    switch (activeTextStyle) {
      case 'golden-glow':
        return {
          wrapperClass: '',
          textClass: 'font-bold tracking-tight',
          textStyle: {
            color: '#FFF9E2',
            textShadow:
              '0 0 24px rgba(251,191,36,0.85), 0 0 50px rgba(245,158,11,0.48), 0 4px 20px rgba(0,0,0,0.95)',
          } as React.CSSProperties,
          lineStyle: undefined as React.CSSProperties | undefined,
        };
      case 'neon-glory':
        return {
          wrapperClass: '',
          textClass: 'font-bold tracking-wide',
          textStyle: {
            color: '#FFFFFF',
            textShadow:
              '0 0 18px rgba(56,189,248,0.95), 0 0 42px rgba(59,130,246,0.68), 0 0 70px rgba(99,102,241,0.45), 0 3px 16px rgba(0,0,0,0.95)',
          } as React.CSSProperties,
          lineStyle: undefined as React.CSSProperties | undefined,
        };
      case 'gold-gradient':
        return {
          wrapperClass: '',
          textClass: 'font-extrabold tracking-tight',
          textStyle: {
            filter: 'drop-shadow(0 4px 14px rgba(0,0,0,0.94)) drop-shadow(0 1px 4px rgba(0,0,0,0.95))',
          } as React.CSSProperties,
          lineStyle: {
            backgroundImage: 'linear-gradient(180deg, #FFFFFF 0%, #FEF08A 52%, #F59E0B 100%)',
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            color: 'transparent',
          } as React.CSSProperties,
        };
      case 'glass-card':
        return {
          wrapperClass:
            'rounded-[2.2cqw] border border-white/25 bg-black/48 px-[4.4cqw] py-[2.8cqw] backdrop-blur-md shadow-[0_16px_48px_rgba(0,0,0,0.58)]',
          textClass: 'text-white font-semibold tracking-tight',
          textStyle: {
            textShadow: '0 2px 14px rgba(0,0,0,0.75)',
          } as React.CSSProperties,
          lineStyle: undefined as React.CSSProperties | undefined,
        };
      case 'cinema-bold':
        return {
          wrapperClass: '',
          textClass: 'text-white font-bold uppercase tracking-[0.08em]',
          textStyle: {
            textShadow:
              '0 6px 26px rgba(0,0,0,0.95), 0 2px 6px rgba(0,0,0,0.95)',
          } as React.CSSProperties,
          lineStyle: undefined as React.CSSProperties | undefined,
        };
      case 'royal-serif':
        return {
          wrapperClass: '',
          textClass: 'font-semibold tracking-[0.02em]',
          textStyle: {
            color: '#FFF6E3',
            textShadow:
              '0 0 22px rgba(253,224,71,0.34), 0 4px 22px rgba(0,0,0,0.92)',
          } as React.CSSProperties,
          lineStyle: undefined as React.CSSProperties | undefined,
        };
      case 'outline-stroke':
        return {
          wrapperClass: '',
          textClass: 'text-white font-extrabold tracking-tight',
          textStyle: {
            WebkitTextStroke: '0.045em rgba(0,0,0,0.92)',
            paintOrder: 'stroke fill',
            textShadow:
              '-2px -2px 0 rgba(0,0,0,0.92), 2px -2px 0 rgba(0,0,0,0.92), -2px 2px 0 rgba(0,0,0,0.92), 2px 2px 0 rgba(0,0,0,0.92), 0 5px 20px rgba(0,0,0,0.95)',
          } as React.CSSProperties,
          lineStyle: undefined as React.CSSProperties | undefined,
        };
      case 'clean-worship':
      default:
        return {
          wrapperClass: '',
          textClass: 'text-white font-semibold tracking-tight',
          textStyle: textShadowStyle,
          lineStyle: undefined as React.CSSProperties | undefined,
        };
    }
  }, [activeTextStyle, textShadowStyle]);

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

  // Anti-clipping smart font scaling so long slides, Bible verses, & announcements NEVER cut off on the projector
  const effectiveFontSizeCqw = useMemo(() => {
    const base =
      state.contentType === 'scripture'
        ? Math.min(typography.fontSize, 4.4)
        : state.contentType === 'announcement'
        ? Math.min(typography.fontSize, state.announcementImageUrl ? 3.2 : 3.9)
        : typography.fontSize;
    if (slideLines.length === 0) return base;

    const totalChars = slideLines.reduce((acc, l) => acc + l.length, 0);
    const maxLineLen = slideLines.reduce((acc, l) => Math.max(acc, l.length), 0);
    const charsPerLine = Math.max(14, Math.floor(86 / (base * 0.56)));
    const estimatedVisualLines = slideLines.reduce(
      (acc, l) => acc + Math.max(1, Math.ceil(l.length / charsPerLine)),
      0
    );

    let scale = 1;
    if (estimatedVisualLines >= 12 || totalChars > 420) scale = 0.6;
    else if (estimatedVisualLines >= 10 || totalChars > 320) scale = 0.68;
    else if (estimatedVisualLines >= 8 || totalChars > 240) scale = 0.74;
    else if (estimatedVisualLines >= 6) scale = 0.82;
    else if (estimatedVisualLines === 5) scale = 0.9;

    if (maxLineLen > 52 || totalChars > 180) {
      scale = Math.min(scale, 0.84);
    }

    return Math.max(2.15, Number((base * scale).toFixed(2)));
  }, [typography.fontSize, slideLines, state.contentType]);

  const slideKey = `${state.songId ?? 'none'}-${slideIndex}-${slideLines.join('|')}-${state.announcementTitle ?? ''}-${state.announcementImageUrl ? 'img' : 'noimg'}-${mode}`;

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

      {/* Contrast Scrim for crisp congregation readability while keeping bright LED glow vibrant */}
      <div
        className="absolute inset-0 transition-opacity duration-500 pointer-events-none"
        style={{
          background: `radial-gradient(circle at center, rgba(0,0,0,${Math.max(
            0,
            typography.overlayOpacity - 0.14
          )}) 0%, rgba(0,0,0,${Math.min(0.78, typography.overlayOpacity + 0.08)}) 100%)`,
        }}
      />

      {/* Mode: LIVE Lyrics, Bible Scripture, or Announcement (Warta Jemaat / Persembahan) */}
      {mode === 'live' &&
        (slideLines.length > 0 ||
          (state.contentType === 'announcement' &&
            Boolean(state.announcementTitle || state.announcementImageUrl))) && (
        <div
          key={slideKey}
          className={`absolute inset-0 flex flex-col justify-center px-[7cqw] py-[5cqw] ${transitionAnimClass} ${
            typography.textAlign === 'center' ? 'items-center text-center' : 'items-start text-left'
          }`}
        >
          {state.contentType === 'announcement' ? (
            <div className="w-full max-w-[88cqw] max-h-full flex flex-col items-center justify-center text-center">
              {state.announcementTitle && (
                <div className="flex flex-col items-center mb-[2.2cqw]">
                  <h2
                    className={`font-bold text-amber-200 tracking-wide uppercase ${fontClass}`}
                    style={{
                      fontSize: '3.6cqw',
                      textShadow: '0 4px 20px rgba(0,0,0,0.9)',
                    }}
                  >
                    {state.announcementTitle}
                  </h2>
                  <div className="w-[9cqw] h-[0.22cqw] bg-gradient-to-r from-transparent via-amber-300/85 to-transparent mt-[1.1cqw]" />
                </div>
              )}

              {state.announcementImageUrl ? (
                <div className="w-full flex items-center justify-center gap-[4cqw]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={state.announcementImageUrl}
                    alt={state.announcementTitle || 'Pengumuman'}
                    className="max-h-[46cqw] max-w-[36cqw] rounded-[1.4cqw] object-contain bg-white/95 p-[1cqw] shadow-2xl"
                  />
                  {slideLines.length > 0 && (
                    <div
                      className={`flex-1 text-left leading-[1.45] break-words ${fontClass} ${styledTextVisual.wrapperClass} ${styledTextVisual.textClass}`}
                      style={{
                        fontSize: `${effectiveFontSizeCqw}cqw`,
                        ...styledTextVisual.textStyle,
                      }}
                    >
                      {slideLines.map((line, idx) => (
                        <div key={idx} className="my-[0.26em]" style={styledTextVisual.lineStyle}>
                          {line}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div
                  className={`max-w-[84cqw] leading-[1.48] break-words ${fontClass} ${styledTextVisual.wrapperClass} ${styledTextVisual.textClass}`}
                  style={{
                    fontSize: `${effectiveFontSizeCqw}cqw`,
                    ...styledTextVisual.textStyle,
                  }}
                >
                  {slideLines.map((line, idx) => (
                    <div key={idx} className="my-[0.26em]" style={styledTextVisual.lineStyle}>
                      {line}
                    </div>
                  ))}
                </div>
              )}

              {state.announcementFooter && (
                <p
                  className={`mt-[2.4cqw] text-amber-100/85 font-medium tracking-wide ${fontClass}`}
                  style={{
                    fontSize: '2.05cqw',
                    textShadow: '0 2px 12px rgba(0,0,0,0.85)',
                  }}
                >
                  {state.announcementFooter}
                </p>
              )}
            </div>
          ) : state.contentType === 'scripture' ? (
            <div className={`max-w-[86cqw] max-h-full flex flex-col justify-center ${styledTextVisual.wrapperClass}`}>
              <div
                className={`leading-[1.42] break-words ${fontClass} ${styledTextVisual.textClass} ${
                  typography.uppercase ? 'uppercase tracking-[0.03em]' : ''
                }`}
                style={{
                  fontSize: `${effectiveFontSizeCqw}cqw`,
                  ...styledTextVisual.textStyle,
                }}
              >
                {slideLines.map((line, idx) => (
                  <div key={idx} className="my-[0.26em]" style={styledTextVisual.lineStyle}>
                    {line}
                  </div>
                ))}
              </div>
              {state.scriptureReference && (
                <div
                  className={`mt-[2.4cqw] flex items-center gap-[1.4cqw] ${
                    typography.textAlign === 'center' ? 'justify-center' : 'justify-start'
                  }`}
                >
                  <span className="h-[0.18cqw] w-[3.2cqw] bg-amber-300/80 rounded-full" />
                  <span
                    className={`font-bold text-amber-200 tracking-wide ${fontClass}`}
                    style={{
                      fontSize: '2.35cqw',
                      textShadow: '0 2px 14px rgba(0,0,0,0.9)',
                    }}
                  >
                    {state.scriptureReference}
                  </span>
                  <span className="h-[0.18cqw] w-[3.2cqw] bg-amber-300/80 rounded-full" />
                </div>
              )}
            </div>
          ) : (
            <div
              className={`max-w-[86cqw] max-h-full leading-[1.3] break-words ${fontClass} ${styledTextVisual.wrapperClass} ${styledTextVisual.textClass} ${
                typography.uppercase ? 'uppercase tracking-[0.04em]' : ''
              }`}
              style={{
                fontSize: `${effectiveFontSizeCqw}cqw`,
                ...styledTextVisual.textStyle,
              }}
            >
              {slideLines.map((line, idx) => (
                <div key={idx} className="my-[0.16em]" style={styledTextVisual.lineStyle}>
                  {line}
                </div>
              ))}
            </div>
          )}

          {state.contentType !== 'scripture' &&
            state.contentType !== 'announcement' &&
            typography.showSongMeta &&
            songTitle && (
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
          <div className={`flex flex-col items-center ${styledTextVisual.wrapperClass}`}>
            <div className="w-[8cqw] h-[0.22cqw] bg-gradient-to-r from-transparent via-amber-300/80 to-transparent mb-[2.4cqw]" />
            <h1
              className={`tracking-wide ${fontClass} ${styledTextVisual.textClass}`}
              style={{
                fontSize: '5.6cqw',
                ...styledTextVisual.textStyle,
              }}
            >
              <span style={styledTextVisual.lineStyle}>
                {typography.churchName || 'Selamat Beribadah'}
              </span>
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
