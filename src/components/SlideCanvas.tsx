'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  const ytIframeRef = useRef<HTMLIFrameElement | null>(null);
  const ytLoadedRef = useRef<boolean>(false);
  const [countdownNow, setCountdownNow] = useState<number>(() => Date.now());

  // Tick live countdown display smoothly (250ms) when countdown content is active and running
  useEffect(() => {
    if (
      mode !== 'live' ||
      state.contentType !== 'countdown' ||
      state.countdownPaused ||
      !state.countdownTargetAt
    ) {
      return;
    }
    setCountdownNow(Date.now());
    const id = window.setInterval(() => {
      setCountdownNow(Date.now());
    }, 250);
    return () => window.clearInterval(id);
  }, [mode, state.contentType, state.countdownPaused, state.countdownTargetAt]);

  const countdownRemainingSec = useMemo(() => {
    if (state.contentType !== 'countdown') return 0;
    if (state.countdownPaused || !state.countdownTargetAt) {
      return Math.max(0, Math.round(state.countdownDurationSec ?? 300));
    }
    return Math.max(0, Math.ceil((state.countdownTargetAt - countdownNow) / 1000));
  }, [
    state.contentType,
    state.countdownPaused,
    state.countdownTargetAt,
    state.countdownDurationSec,
    countdownNow,
  ]);

  const countdownFormatted = useMemo(() => {
    const mins = Math.floor(countdownRemainingSec / 60);
    const secs = countdownRemainingSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }, [countdownRemainingSec]);

  const countdownProgress = useMemo(() => {
    const total = Math.max(1, state.countdownDurationSec ?? 300);
    return Math.max(0, Math.min(1, countdownRemainingSec / total));
  }, [countdownRemainingSec, state.countdownDurationSec]);

  // Build stable embed URL that ONLY changes when videoId or explicit restart/launch seq changes (never on Play/Pause/Mute!)
  const liveYtEmbedSrc = useMemo(() => {
    if (mode !== 'live' || state.contentType !== 'youtube' || !state.youtubeVideoId) return '';
    const startSec = Math.max(0, Math.floor(state.youtubeSeekTime ?? 0));
    const originParam =
      typeof window !== 'undefined' && window.location.origin.startsWith('http')
        ? `&origin=${encodeURIComponent(window.location.origin)}`
        : '';
    return `https://www.youtube.com/embed/${state.youtubeVideoId}?enablejsapi=1&autoplay=1&mute=${
      isPreview || state.youtubeMuted ? 1 : 0
    }&start=${startSec}&rel=0&modestbranding=1&playsinline=1&iv_load_policy=3&controls=${
      isPreview ? 0 : 1
    }${originParam}`;
    // Intentionally keyed on videoId + commandSeq + isPreview so Play/Pause/Mute use postMessage instead of reloading iframe!
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, state.contentType, state.youtubeVideoId, state.youtubeCommandSeq, isPreview]);

  // Reset loaded flag when iframe URL changes
  useEffect(() => {
    ytLoadedRef.current = false;
  }, [liveYtEmbedSrc]);

  const sendYtCommand = (func: string, args: unknown[] = []) => {
    if (!ytLoadedRef.current) return;
    try {
      ytIframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: 'command', func, args }),
        'https://www.youtube.com'
      );
    } catch {
      // Ignore cross-origin postMessage errors
    }
  };

  // Sync Play / Pause / Mute commands cleanly via YouTube postMessage API after iframe has loaded
  useEffect(() => {
    if (mode !== 'live' || state.contentType !== 'youtube' || !state.youtubeVideoId) return;
    const timer = window.setTimeout(() => {
      if (!ytLoadedRef.current) return;
      if (state.youtubePlaying === false) {
        sendYtCommand('pauseVideo');
      } else {
        sendYtCommand('playVideo');
      }
      if (isPreview || state.youtubeMuted) {
        sendYtCommand('mute');
      } else {
        sendYtCommand('unMute');
      }
    }, 150);

    return () => window.clearTimeout(timer);
  }, [
    mode,
    state.contentType,
    state.youtubeVideoId,
    state.youtubePlaying,
    state.youtubeMuted,
    isPreview,
  ]);

  const fontClass = useMemo(() => {
    switch (typography.fontFamily) {
      case 'serif':
        return 'font-serif font-medium tracking-normal';
      case 'display':
        return 'font-display font-medium tracking-normal';
      case 'rounded':
        return 'font-rounded font-medium tracking-normal';
      case 'condensed':
        return 'font-condensed font-medium tracking-[0.03em]';
      case 'script':
        return 'font-script font-medium tracking-wide';
      case 'brush':
        return 'font-brush italic font-medium tracking-wide';
      case 'handwriting':
        return 'font-handwriting font-medium tracking-wide';
      default:
        return 'font-sans font-medium tracking-tight';
    }
  }, [typography.fontFamily]);

  const isCursiveFamily =
    typography.fontFamily === 'script' ||
    typography.fontFamily === 'brush' ||
    typography.fontFamily === 'handwriting';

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

  const activeTextColor = typography.textColor || '#ffffff';

  const styledTextVisual = useMemo(() => {
    return {
      wrapperClass: '',
      textClass: 'font-medium',
      textStyle: {
        ...textShadowStyle,
        color: activeTextColor,
      } as React.CSSProperties,
      lineStyle: undefined as React.CSSProperties | undefined,
    };
  }, [textShadowStyle, activeTextColor]);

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

  // Anti-clipping smart font scaling so long slides, Bible verses, PPT, & announcements NEVER cut off on the projector
  const effectiveFontSizeCqw = useMemo(() => {
    const base =
      state.contentType === 'scripture'
        ? Math.min(typography.fontSize, 4.4)
        : state.contentType === 'announcement'
        ? Math.min(typography.fontSize, state.announcementImageUrl ? 3.2 : 3.9)
        : state.contentType === 'ppt'
        ? Math.min(typography.fontSize, state.pptImageUrl ? 3.1 : 3.8)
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

    const cursiveBoost = isCursiveFamily ? 1.15 : 1;
    return Math.max(2.15, Number((base * scale * cursiveBoost).toFixed(2)));
  }, [typography.fontSize, slideLines, state.contentType, state.announcementImageUrl, state.pptImageUrl, isCursiveFamily]);

  const fitCqw = (val: number) => `min(${val}cqw, ${(val * 1.78).toFixed(2)}cqh)`;

  const slideKey = `${state.songId ?? 'none'}-${slideIndex}-${slideLines.join('|')}-${state.announcementTitle ?? ''}-${state.announcementImageUrl ? 'img' : 'noimg'}-${state.mediaUrl ?? ''}-${state.pptTitle ?? ''}-${state.pptImageUrl ? 'pimg' : 'nopimg'}-${mode}-${typography.fontFamily}-${activeTextColor}-${typography.textAlign}-${typography.uppercase ? 'U' : 'n'}`;

  // ================= 1. ZERO-FLICKER FRAME-0 BACKGROUND CROSSFADE STACK =================
  const bgKey = `${state.backgroundId}::${state.customBackgroundUrl ?? ''}::${state.customBackgroundType ?? ''}`;
  type BgSnapshot = {
    key: string;
    presetId: LiveProjectionState['backgroundId'];
    customUrl?: string;
    customType?: 'image' | 'video';
  };
  const currentBgSnapshot: BgSnapshot = {
    key: bgKey,
    presetId: state.backgroundId,
    customUrl: state.customBackgroundUrl,
    customType: state.customBackgroundType,
  };
  const [bgStack, setBgStack] = useState<{ active: BgSnapshot; prev: BgSnapshot | null }>(() => ({
    active: currentBgSnapshot,
    prev: null,
  }));

  // Render-phase transition trigger: holds previous background underneath BEFORE Frame-0 paint (zero flash!)
  if (bgStack.active.key !== bgKey) {
    setBgStack({
      active: currentBgSnapshot,
      prev: bgStack.active,
    });
  }

  useEffect(() => {
    if (!bgStack.prev) return;
    const outgoingKey = bgStack.prev.key;
    const timer = window.setTimeout(() => {
      setBgStack((cur) => (cur.prev?.key === outgoingKey ? { ...cur, prev: null } : cur));
    }, 1480);
    return () => window.clearTimeout(timer);
  }, [bgStack.prev]);

  const prevBg = bgStack.prev;

  // ================= 2. ZERO-FLICKER FRAME-0 TEXT / LOGO EXIT TRANSITION LAYER =================
  type FgSnapshot = {
    key: string;
    hasVisibleContent: boolean;
    mode: LiveProjectionState['mode'];
    contentType: LiveProjectionState['contentType'];
    slideLines: string[];
    scriptureReference?: string;
    announcementTitle?: string;
    announcementFooter?: string;
    pptTitle?: string;
    churchName?: string;
    welcomeMessage?: string;
    fontClass: string;
    fontSizeCqw: number;
    textAlign: LiveProjectionState['typography']['textAlign'];
    uppercase: boolean;
    textColor: string;
    textShadow: React.CSSProperties;
  };

  const hasVisibleTextualContent =
    (mode === 'live' &&
      state.contentType !== 'youtube' &&
      state.contentType !== 'media' &&
      state.contentType !== 'countdown' &&
      (slideLines.length > 0 ||
        Boolean(state.announcementTitle) ||
        Boolean(state.pptTitle))) ||
    mode === 'logo';

  const currentFgSnapshot: FgSnapshot = {
    key: slideKey,
    hasVisibleContent: hasVisibleTextualContent,
    mode,
    contentType: state.contentType,
    slideLines: [...slideLines],
    scriptureReference: state.scriptureReference,
    announcementTitle: state.announcementTitle,
    announcementFooter: state.announcementFooter,
    pptTitle: state.pptTitle,
    churchName: typography.churchName,
    welcomeMessage: typography.welcomeMessage,
    fontClass,
    fontSizeCqw: effectiveFontSizeCqw,
    textAlign: typography.textAlign,
    uppercase: typography.uppercase,
    textColor: activeTextColor,
    textShadow: textShadowStyle,
  };

  const [fgStack, setFgStack] = useState<{ active: FgSnapshot; exiting: FgSnapshot | null }>(() => ({
    active: currentFgSnapshot,
    exiting: null,
  }));

  // Render-phase transition trigger: keeps outgoing slide visible on Frame-0 while smoothly fading out!
  if (fgStack.active.key !== slideKey) {
    setFgStack({
      active: currentFgSnapshot,
      exiting:
        fgStack.active.hasVisibleContent && typography.transition !== 'none'
          ? fgStack.active
          : null,
    });
  }

  useEffect(() => {
    if (!fgStack.exiting) return;
    const outgoingKey = fgStack.exiting.key;
    const timer = window.setTimeout(() => {
      setFgStack((cur) => (cur.exiting?.key === outgoingKey ? { ...cur, exiting: null } : cur));
    }, 390);
    return () => window.clearTimeout(timer);
  }, [fgStack.exiting]);

  const exitingLayer = fgStack.exiting;

  return (
    <div
      className={`relative overflow-hidden select-none bg-black ${className}`}
      style={{ containerType: 'size' }}
    >
      {/* Previous Background Layer held briefly underneath for silky zero-flash crossfade */}
      {prevBg && (
        <div key={`prev-bg-${prevBg.key}`} className="absolute inset-0 pointer-events-none">
          <MotionBackground
            presetId={prevBg.presetId}
            customUrl={prevBg.customUrl}
            customType={prevBg.customType}
            isPreview={isPreview}
          />
        </div>
      )}

      {/* Active Animated Worship Background (smoothly dissolves in when changed) */}
      <div
        key={`active-bg-${bgKey}`}
        className={`absolute inset-0 ${prevBg ? 'animate-bg-crossfade-in' : ''}`}
      >
        <MotionBackground
          presetId={state.backgroundId}
          customUrl={state.customBackgroundUrl}
          customType={state.customBackgroundType}
          isPreview={isPreview}
        />
      </div>

      {/* Precision Exiting Text / Logo Layer (smoothly dissolves out on slide switch, Clear, or Sambutan close!) */}
      {exitingLayer && (
        <div
          key={`exit-${exitingLayer.key}`}
          className={`absolute inset-0 z-[5] flex flex-col justify-center px-[7cqw] py-[5cqw] pointer-events-none animate-slide-out-fade ${
            exitingLayer.mode === 'logo' || exitingLayer.textAlign === 'center'
              ? 'items-center text-center'
              : exitingLayer.textAlign === 'right'
              ? 'items-end text-right'
              : 'items-start text-left'
          }`}
        >
          {exitingLayer.mode === 'logo' ? (
            <div className="flex flex-col items-center">
              <div className="w-[8cqw] h-[0.22cqw] bg-gradient-to-r from-transparent via-amber-300/80 to-transparent mb-[2.4cqw]" />
              <h1
                className={`tracking-wide font-medium ${exitingLayer.fontClass}`}
                style={{
                  fontSize: fitCqw(5.6),
                  ...exitingLayer.textShadow,
                  color: exitingLayer.textColor,
                }}
              >
                {exitingLayer.churchName || 'Selamat Beribadah'}
              </h1>
              {exitingLayer.welcomeMessage && (
                <p
                  className="text-amber-100/85 font-medium mt-[1.4cqw] tracking-wider"
                  style={{
                    fontSize: fitCqw(2.3),
                    textShadow: '0 2px 14px rgba(0,0,0,0.8)',
                  }}
                >
                  {exitingLayer.welcomeMessage}
                </p>
              )}
              <div className="w-[8cqw] h-[0.22cqw] bg-gradient-to-r from-transparent via-amber-300/80 to-transparent mt-[2.4cqw]" />
            </div>
          ) : (
            <div
              className={`max-w-[86cqw] max-h-full leading-[1.3] break-words font-medium ${exitingLayer.fontClass} ${
                exitingLayer.uppercase ? 'uppercase tracking-[0.04em]' : ''
              }`}
              style={{
                fontSize:
                  exitingLayer.contentType === 'scripture' ||
                  exitingLayer.contentType === 'announcement' ||
                  exitingLayer.contentType === 'ppt'
                    ? fitCqw(exitingLayer.fontSizeCqw)
                    : `${exitingLayer.fontSizeCqw}cqw`,
                ...exitingLayer.textShadow,
                color: exitingLayer.textColor,
              }}
            >
              {exitingLayer.announcementTitle && (
                <div className="text-amber-200 font-bold mb-[1.2cqw]">
                  {exitingLayer.announcementTitle}
                </div>
              )}
              {exitingLayer.pptTitle && (
                <div className="text-amber-200 font-bold mb-[1.2cqw]">
                  {exitingLayer.pptTitle}
                </div>
              )}
              {exitingLayer.slideLines.map((line, idx) => (
                <div key={idx} className="my-[0.16em]">
                  {line}
                </div>
              ))}
              {exitingLayer.scriptureReference && (
                <div
                  className="mt-[2cqw] font-bold text-amber-200"
                  style={{ fontSize: fitCqw(2.35) }}
                >
                  {exitingLayer.scriptureReference}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Contrast Scrim for crisp congregation readability while keeping bright LED glow vibrant */}
      <div
        className="absolute inset-0 z-[2] transition-all duration-500 ease-out pointer-events-none"
        style={{
          background: `radial-gradient(circle at center, rgba(0,0,0,${Math.max(
            0,
            typography.overlayOpacity - 0.14
          )}) 0%, rgba(0,0,0,${Math.min(0.78, typography.overlayOpacity + 0.08)}) 100%)`,
        }}
      />

      {/* Mode: LIVE YouTube Video — Full-Screen Synchronized Projection */}
      {mode === 'live' && state.contentType === 'youtube' && state.youtubeVideoId && liveYtEmbedSrc && (
        <div
          key={`yt-live-${state.youtubeVideoId}-${state.youtubeCommandSeq ?? 0}`}
          className={`absolute inset-0 z-10 bg-black flex items-center justify-center ${transitionAnimClass}`}
        >
          <iframe
            ref={ytIframeRef}
            src={liveYtEmbedSrc}
            onLoad={() => {
              ytLoadedRef.current = true;
            }}
            title={state.songTitle || 'Video YouTube'}
            sandbox="allow-scripts allow-same-origin allow-presentation"
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            className={`h-full w-full border-0 ${isPreview ? 'pointer-events-none' : ''}`}
          />
        </div>
      )}

      {/* Mode: LIVE Uploaded Media (Image / Video) — Full-Bleed Clean Projection */}
      {mode === 'live' && state.contentType === 'media' && state.mediaUrl && (
        <div
          key={`media-${state.mediaId ?? state.mediaUrl}`}
          className={`absolute inset-0 z-10 bg-black flex items-center justify-center ${transitionAnimClass}`}
        >
          {state.mediaType === 'video' ? (
            <video
              key={state.mediaUrl}
              src={state.mediaUrl}
              autoPlay
              loop
              muted={isPreview ? true : (state.mediaMuted ?? false)}
              playsInline
              disablePictureInPicture
              style={{ filter: 'brightness(0.98) contrast(1.02)' }}
              className="h-full w-full object-contain bg-black"
            />
          ) : (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={state.mediaUrl}
              alt={state.songTitle || 'Media'}
              className="h-full w-full object-contain bg-black"
            />
          )}
        </div>
      )}

      {/* Mode: LIVE Full-Slide Image PPT (e.g. Canva-exported PPTX slide with no/minimal text) */}
      {mode === 'live' &&
        state.contentType === 'ppt' &&
        state.pptImageUrl &&
        !state.pptTitle &&
        slideLines.length === 0 && (
          <div
            key={`ppt-img-${slideKey}`}
            className={`absolute inset-0 z-10 bg-black flex items-center justify-center ${transitionAnimClass}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={state.pptImageUrl}
              alt={state.songTitle || 'Slide PPT'}
              className="h-full w-full object-contain bg-black"
            />
          </div>
        )}

      {/* Mode: LIVE Countdown Ibadah — Synchronized Millisecond-Accurate Timer */}
      {mode === 'live' && state.contentType === 'countdown' && (
        <div
          key={`countdown-${state.countdownTitle ?? ''}-${state.countdownDurationSec ?? 300}`}
          className={`absolute inset-0 z-10 flex flex-col items-center justify-center text-center px-[8cqw] ${transitionAnimClass}`}
        >
          <div className="flex flex-col items-center max-w-[84cqw]">
            {state.countdownTitle && (
              <p
                className="font-sans font-bold uppercase tracking-[0.26em] text-sky-200/95 mb-[1.6cqw]"
                style={{
                  fontSize: fitCqw(2.15),
                  textShadow: '0 2px 16px rgba(0,0,0,0.9)',
                }}
              >
                {state.countdownTitle}
              </p>
            )}

            {countdownRemainingSec > 0 ? (
              <>
                <div
                  className="font-display font-bold tabular-nums tracking-[0.06em] text-white leading-none"
                  style={{
                    fontSize: fitCqw(13.5),
                    textShadow:
                      '0 6px 34px rgba(0,0,0,0.88), 0 0 42px rgba(56,189,248,0.45)',
                  }}
                >
                  {countdownFormatted}
                </div>

                <div className="mt-[2.2cqw] h-[0.38cqw] w-[36cqw] overflow-hidden rounded-full bg-white/15 backdrop-blur-xs">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-400 via-cyan-300 to-white transition-all duration-300"
                    style={{ width: `${(countdownProgress * 100).toFixed(1)}%` }}
                  />
                </div>
              </>
            ) : (
              <div
                className={`font-bold tracking-wide text-white leading-tight ${fontClass}`}
                style={{
                  fontSize: fitCqw(6.2),
                  textShadow:
                    '0 6px 28px rgba(0,0,0,0.9), 0 0 36px rgba(56,189,248,0.45)',
                }}
              >
                {typography.churchName || 'Ibadah Dimulai'}
              </div>
            )}

            {state.countdownSubtitle && (
              <p
                className="mt-[2.4cqw] font-sans font-medium text-white/85 tracking-wide"
                style={{
                  fontSize: fitCqw(2.2),
                  textShadow: '0 2px 14px rgba(0,0,0,0.88)',
                }}
              >
                {state.countdownSubtitle}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Mode: LIVE Lyrics, Bible Scripture, PPT Slide, or Announcement (Warta Jemaat / Persembahan) */}
      {mode === 'live' &&
        state.contentType !== 'media' &&
        state.contentType !== 'youtube' &&
        state.contentType !== 'countdown' &&
        !(
          state.contentType === 'ppt' &&
          state.pptImageUrl &&
          !state.pptTitle &&
          slideLines.length === 0
        ) &&
        (slideLines.length > 0 ||
          (state.contentType === 'announcement' &&
            Boolean(state.announcementTitle || state.announcementImageUrl)) ||
          (state.contentType === 'ppt' && Boolean(state.pptTitle || state.pptImageUrl))) && (
        <div
          key={slideKey}
          className={`absolute inset-0 z-10 flex flex-col justify-center px-[7cqw] py-[5cqw] transition-[color,font-size] duration-300 ease-out ${transitionAnimClass} ${
            typography.textAlign === 'center'
              ? 'items-center text-center'
              : typography.textAlign === 'right'
              ? 'items-end text-right'
              : 'items-start text-left'
          }`}
        >
          {state.contentType === 'ppt' ? (
            <div className="w-full max-w-[88cqw] max-h-full flex flex-col items-center justify-center text-center">
              {state.pptTitle && (
                <div className="flex flex-col items-center mb-[2.2cqw]">
                  <h2
                    className="font-sans font-bold text-amber-200 tracking-wide"
                    style={{
                      fontSize: fitCqw(3.6),
                      textShadow: '0 4px 20px rgba(0,0,0,0.9)',
                    }}
                  >
                    {state.pptTitle}
                  </h2>
                  <div className="w-[9cqw] h-[0.22cqw] bg-gradient-to-r from-transparent via-amber-300/85 to-transparent mt-[1.1cqw]" />
                </div>
              )}

              {state.pptImageUrl ? (
                <div className="w-full flex items-center justify-center gap-[3.5cqw]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={state.pptImageUrl}
                    alt={state.pptTitle || 'Slide PPT'}
                    className="max-h-[46cqw] max-w-[42cqw] rounded-[1.2cqw] object-contain shadow-2xl"
                  />
                  {slideLines.length > 0 && (
                    <div
                      className={`flex-1 text-left leading-[1.42] break-words font-sans ${styledTextVisual.wrapperClass} ${styledTextVisual.textClass}`}
                      style={{
                        fontSize: fitCqw(effectiveFontSizeCqw),
                        ...styledTextVisual.textStyle,
                      }}
                    >
                      {slideLines.map((line, idx) => (
                        <div key={idx} className="my-[0.24em]" style={styledTextVisual.lineStyle}>
                          {line}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div
                  className={`max-w-[84cqw] leading-[1.45] break-words font-sans ${styledTextVisual.wrapperClass} ${styledTextVisual.textClass}`}
                  style={{
                    fontSize: fitCqw(effectiveFontSizeCqw),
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
          ) : state.contentType === 'announcement' ? (
            <div className="w-full max-w-[88cqw] max-h-full flex flex-col items-center justify-center text-center">
              {state.announcementTitle && (
                <div className="flex flex-col items-center mb-[2.2cqw]">
                  <h2
                    className="font-sans font-bold text-amber-200 tracking-wide uppercase"
                    style={{
                      fontSize: fitCqw(3.6),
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
                      className={`flex-1 text-left leading-[1.45] break-words font-sans ${styledTextVisual.wrapperClass} ${styledTextVisual.textClass}`}
                      style={{
                        fontSize: fitCqw(effectiveFontSizeCqw),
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
                  className={`max-w-[84cqw] leading-[1.48] break-words font-sans ${styledTextVisual.wrapperClass} ${styledTextVisual.textClass}`}
                  style={{
                    fontSize: fitCqw(effectiveFontSizeCqw),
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
                    fontSize: fitCqw(2.05),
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
                  fontSize: fitCqw(effectiveFontSizeCqw),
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
                    typography.textAlign === 'center'
                      ? 'justify-center'
                      : typography.textAlign === 'right'
                      ? 'justify-end'
                      : 'justify-start'
                  }`}
                >
                  <span className="h-[0.18cqw] w-[3.2cqw] bg-amber-300/80 rounded-full" />
                  <span
                    className={`font-bold text-amber-200 tracking-wide ${fontClass}`}
                    style={{
                      fontSize: fitCqw(2.35),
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
          className={`absolute inset-0 z-10 flex flex-col items-center justify-center text-center px-[8cqw] ${transitionAnimClass}`}
        >
          <div className={`flex flex-col items-center ${styledTextVisual.wrapperClass}`}>
            <div className="w-[8cqw] h-[0.22cqw] bg-gradient-to-r from-transparent via-amber-300/80 to-transparent mb-[2.4cqw]" />
            <h1
              className={`tracking-wide ${fontClass} ${styledTextVisual.textClass}`}
              style={{
                fontSize: fitCqw(5.6),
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
                  fontSize: fitCqw(2.3),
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
        className={`absolute inset-0 z-20 bg-black pointer-events-none transition-opacity duration-500 ease-out ${
          mode === 'black' ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
};
