'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, Radio } from 'lucide-react';
import { SlideCanvas } from '@/components/SlideCanvas';
import {
  createSyncChannel,
  loadLiveStateFromStorage,
  PROJECTION_STORAGE_KEY,
  SyncMessage,
} from '@/lib/syncChannel';
import { DEFAULT_PROJECTION_STATE, LiveProjectionState } from '@/types/worship';
import {
  PERF_STORAGE_KEY,
  ResolvedPerformanceTier,
  applyPerformanceClassToDocument,
  loadPerformancePreference,
  resolvePerformanceTier,
} from '@/lib/performanceMode';

export default function ProjectorPage() {
  const [liveState, setLiveState] = useState<LiveProjectionState>(DEFAULT_PROJECTION_STATE);
  const [localMediaUrls, setLocalMediaUrls] = useState<Record<string, string>>({});
  const localMediaUrlsRef = useRef<Record<string, string>>({});
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isDesktopNativeFullscreen, setIsDesktopNativeFullscreen] = useState(false);
  const [perfTier, setPerfTier] = useState<ResolvedPerformanceTier>('full');
  const [showHint, setShowHint] = useState(true);
  const [cursorHidden, setCursorHidden] = useState(false);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Auto-Performance detection & live sync with Operator Console preference
  useEffect(() => {
    const syncPerf = () => {
      const resolved = resolvePerformanceTier(loadPerformancePreference());
      setPerfTier(resolved);
      applyPerformanceClassToDocument(resolved);
    };
    syncPerf();
    const onPerfStorage = (e: StorageEvent) => {
      if (e.key === PERF_STORAGE_KEY) syncPerf();
    };
    window.addEventListener('storage', onPerfStorage);
    return () => window.removeEventListener('storage', onPerfStorage);
  }, []);

  // Sync real-time state from Operator Console via BroadcastChannel + localStorage
  useEffect(() => {
    setLiveState(loadLiveStateFromStorage());

    const channel = createSyncChannel();

    const announceAlive = () => {
      channel?.postMessage({ type: 'PROJECTOR_ALIVE', timestamp: Date.now() } satisfies SyncMessage);
    };

    if (channel) {
      channel.onmessage = (event: MessageEvent<SyncMessage>) => {
        const msg = event.data;
        if (!msg) return;
        if (msg.type === 'STATE_UPDATE') {
          setLiveState(msg.payload);
        } else if (msg.type === 'MEDIA_BLOB' && msg.mediaId && msg.blob) {
          const prevUrl = localMediaUrlsRef.current[msg.mediaId];
          if (prevUrl) URL.revokeObjectURL(prevUrl);
          const nextUrl = URL.createObjectURL(msg.blob);
          localMediaUrlsRef.current = { ...localMediaUrlsRef.current, [msg.mediaId]: nextUrl };
          setLocalMediaUrls(localMediaUrlsRef.current);
        } else if (msg.type === 'PING_PROJECTOR') {
          announceAlive();
        }
      };

      // Ask operator for latest state & announce presence
      channel.postMessage({ type: 'REQUEST_STATE' } satisfies SyncMessage);
      announceAlive();
    }

    const heartbeat = setInterval(announceAlive, 3000);

    const onStorage = (e: StorageEvent) => {
      if (e.key === PROJECTION_STORAGE_KEY && e.newValue) {
        try {
          setLiveState(JSON.parse(e.newValue));
        } catch {
          // Ignore malformed JSON
        }
      }
    };
    window.addEventListener('storage', onStorage);

    const onWindowMessage = (event: MessageEvent<SyncMessage>) => {
      if (event.origin !== window.location.origin) return;
      const msg = event.data;
      if (msg?.type === 'STATE_UPDATE' && msg.payload) {
        setLiveState(msg.payload);
      } else if (msg?.type === 'MEDIA_BLOB' && msg.mediaId && msg.blob) {
        const prevUrl = localMediaUrlsRef.current[msg.mediaId];
        if (prevUrl) URL.revokeObjectURL(prevUrl);
        const nextUrl = URL.createObjectURL(msg.blob);
        localMediaUrlsRef.current = { ...localMediaUrlsRef.current, [msg.mediaId]: nextUrl };
        setLocalMediaUrls(localMediaUrlsRef.current);
      }
    };
    window.addEventListener('message', onWindowMessage);

    const syncLatestState = () => {
      const stored = loadLiveStateFromStorage();
      setLiveState((prev) =>
        (stored.updatedAt || 0) >= (prev.updatedAt || 0) ? stored : prev
      );
      channel?.postMessage({ type: 'REQUEST_STATE' } satisfies SyncMessage);
      announceAlive();
    };
    const onVisibilityChange = () => {
      if (!document.hidden) syncLatestState();
    };
    window.addEventListener('focus', syncLatestState);
    document.addEventListener('visibilitychange', onVisibilityChange);

    const onBeforeUnload = () => {
      channel?.postMessage({ type: 'PROJECTOR_CLOSING' } satisfies SyncMessage);
    };
    window.addEventListener('beforeunload', onBeforeUnload);

    // Native Desktop Electron IPC listeners (zero-latency direct sync across monitors)
    const desktop = window.worshellDesktop;
    const unsubState = desktop?.onStateFromOperator((nextState) => {
      setLiveState(nextState);
    });
    const unsubMedia = desktop?.onMediaBlobFromOperator(({ mediaId, buffer, mimeType }) => {
      if (!mediaId || !buffer) return;
      const prevUrl = localMediaUrlsRef.current[mediaId];
      if (prevUrl) URL.revokeObjectURL(prevUrl);
      const blob = new Blob([buffer], { type: mimeType || 'video/mp4' });
      const nextUrl = URL.createObjectURL(blob);
      localMediaUrlsRef.current = { ...localMediaUrlsRef.current, [mediaId]: nextUrl };
      setLocalMediaUrls(localMediaUrlsRef.current);
    });

    return () => {
      clearInterval(heartbeat);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('message', onWindowMessage);
      window.removeEventListener('focus', syncLatestState);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('beforeunload', onBeforeUnload);
      unsubState?.();
      unsubMedia?.();
      channel?.postMessage({ type: 'PROJECTOR_CLOSING' } satisfies SyncMessage);
      channel?.close();
      Object.values(localMediaUrlsRef.current).forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  // Auto-request fullscreen when launched on an external projector monitor (?external=1 or Desktop ?desktop=1)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('desktop') === '1' && params.get('windowed') !== '1') {
      // Already launched in native borderless fullscreen on Monitor 2 by Worshell Desktop — zero UI from ms 0!
      setIsDesktopNativeFullscreen(true);
      setIsFullscreen(true);
      setShowHint(false);
      setCursorHidden(true);
      return;
    }
    if (params.get('external') === '1') {
      const tryAutoFs = async () => {
        try {
          if (!document.fullscreenElement) {
            await document.documentElement.requestFullscreen();
          }
        } catch {
          // Some browsers require 1 click on the popup window; fallback button stays visible
        }
      };
      void tryAutoFs();
    }
  }, []);

  // Track fullscreen status + auto-hide mouse cursor & hint so congregation sees ZERO UI
  useEffect(() => {
    const onFsChange = () => {
      const fs = Boolean(document.fullscreenElement);
      setIsFullscreen(fs);
      if (fs) {
        setShowHint(false);
        setCursorHidden(true);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);

    const resetIdleTimer = () => {
      setCursorHidden(false);
      if (!document.fullscreenElement) {
        setShowHint(true);
      }
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      hideTimerRef.current = setTimeout(() => {
        setCursorHidden(true);
        setShowHint(false);
      }, 2200);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFullscreen();
      }
    };

    window.addEventListener('mousemove', resetIdleTimer);
    window.addEventListener('keydown', onKeyDown);

    // Initial hide timer
    hideTimerRef.current = setTimeout(() => {
      setCursorHidden(true);
      setShowHint(false);
    }, 4500);

    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('mousemove', resetIdleTimer);
      window.removeEventListener('keydown', onKeyDown);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Browser blocked fullscreen without gesture
    }
  };

  const resolvedState: LiveProjectionState =
    liveState.mediaId && localMediaUrls[liveState.mediaId]
      ? { ...liveState, mediaUrl: localMediaUrls[liveState.mediaId] }
      : liveState;

  return (
    <main
      onDoubleClick={toggleFullscreen}
      className={`relative h-screen w-screen overflow-hidden bg-black select-none ${
        cursorHidden ? 'cursor-none' : 'cursor-default'
      }`}
    >
      {/* 100% Clean Congregation View — ZERO operator UI */}
      <SlideCanvas
        state={resolvedState}
        liteMode={perfTier === 'lite'}
        className="h-full w-full"
      />

      {/* Subtle setup pill ONLY shown briefly before entering Fullscreen in browser mode, never on native Desktop Monitor 2 */}
      {!isDesktopNativeFullscreen && !isFullscreen && showHint && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 rounded-full border border-white/15 bg-black/75 px-5 py-2.5 text-xs text-slate-200 backdrop-blur-md shadow-2xl transition-opacity duration-300">
          <span className="inline-flex items-center gap-1.5 text-emerald-400 font-semibold">
            <Radio className="h-3.5 w-3.5 animate-pulse" />
            Layar Proyektor Jemaat
          </span>
          <span className="text-slate-400 hidden sm:inline">
            Geser jendela ini ke layar Proyektor lalu tekan Fullscreen
          </span>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-3.5 py-1.5 font-semibold text-slate-950 hover:bg-amber-400 transition cursor-pointer"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            Fullscreen (F)
          </button>
        </div>
      )}

      {/* Minimal exit fullscreen button ONLY in browser fullscreen if user moves mouse */}
      {!isDesktopNativeFullscreen && isFullscreen && !cursorHidden && (
        <button
          type="button"
          onClick={toggleFullscreen}
          title="Keluar Fullscreen (Esc)"
          className="fixed top-4 right-4 z-50 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/50 px-3 py-1.5 text-xs text-white/75 backdrop-blur-md hover:bg-black/80 hover:text-white transition cursor-pointer"
        >
          <Minimize2 className="h-3.5 w-3.5" />
          Esc
        </button>
      )}
    </main>
  );
}
