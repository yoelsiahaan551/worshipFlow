'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  MonitorPlay,
  Plus,
  Edit3,
  Trash2,
  ListMusic,
  BookOpen,
  Sparkles,
  Globe,
  HardDrive,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  EyeOff,
  Square,
  Tv,
  Maximize2,
  Minimize2,
  HelpCircle,
  Download,
  Upload,
  Check,
  Loader2,
  Sliders,
  Image as ImageIcon,
  Radio,
  BookmarkPlus,
  AlignCenter,
  AlignLeft,
  X,
  Play,
  Disc3,
  ExternalLink,
  CloudDownload,
} from 'lucide-react';
import {
  CatalogSongEntry,
  ERA_LABELS,
  WORSHIP_CATALOG,
  WorshipEra,
} from '@/data/worshipCatalog';
import {
  BACKGROUND_PRESETS,
  BackgroundPresetId,
  DEFAULT_PROJECTION_STATE,
  DEFAULT_TYPOGRAPHY,
  FontFamilyOption,
  LiveProjectionState,
  OnlineSongResult,
  ProjectionMode,
  Song,
  TextShadowOption,
  TransitionOption,
  TypographySettings,
} from '@/types/worship';
import {
  getSectionAccentBorder,
  getSectionBadgeClasses,
  parseLyricsToSlides,
} from '@/lib/lyricsParser';
import { searchOnlineLyrics } from '@/lib/lyricsApi';
import {
  createSyncChannel,
  loadLiveStateFromStorage,
  saveLiveStateToStorage,
  SyncMessage,
} from '@/lib/syncChannel';
import {
  loadScheduleIds,
  loadSongs,
  loadTypographySettings,
  recoverSongsFromIdb,
  saveScheduleIds,
  saveSongs,
  saveTypographySettings,
} from '@/lib/storage';
import { SlideCanvas } from '@/components/SlideCanvas';
import { SongEditorModal } from '@/components/SongEditorModal';
import { ProjectorGuideModal } from '@/components/ProjectorGuideModal';

export const OperatorConsole: React.FC = () => {
  // Core Data
  const [songs, setSongs] = useState<Song[]>([]);
  const [scheduleIds, setScheduleIds] = useState<string[]>([]);
  const [selectedSong, setSelectedSong] = useState<Song | null>(null);
  const [hydrated, setHydrated] = useState(false);

  // Live Projection State (synced to /projector)
  const [liveState, setLiveState] = useState<LiveProjectionState>(DEFAULT_PROJECTION_STATE);
  const [liveSongRef, setLiveSongRef] = useState<Song | null>(null);
  const [projectorConnected, setProjectorConnected] = useState(false);

  // Search, Catalog & Online Lyrics
  const [leftTab, setLeftTab] = useState<'search' | 'catalog' | 'schedule'>('search');
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'local' | 'online'>('all');
  const [eraFilter, setEraFilter] = useState<'all' | WorshipEra>('all');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogLimit, setCatalogLimit] = useState(80);
  const [loadingCatalogId, setLoadingCatalogId] = useState<string | null>(null);
  const [editingReferenceUrl, setEditingReferenceUrl] = useState<string | undefined>(undefined);
  const [onlineResults, setOnlineResults] = useState<OnlineSongResult[]>([]);
  const [onlineLoading, setOnlineLoading] = useState(false);
  const [onlineError, setOnlineError] = useState('');
  const [hasSearchedOnline, setHasSearchedOnline] = useState(false);
  const [altVersions, setAltVersions] = useState<OnlineSongResult[]>([]);
  const [altVersionIdx, setAltVersionIdx] = useState(0);

  // Right Studio Tabs & Custom BG
  const [studioTab, setStudioTab] = useState<'backgrounds' | 'typography'>('backgrounds');
  const [customBgUrlInput, setCustomBgUrlInput] = useState('');
  const [customBgTypeInput, setCustomBgTypeInput] = useState<'image' | 'video'>('image');

  // Modals & Single-Screen Fullscreen
  const [editingSong, setEditingSong] = useState<Song | null | undefined>(undefined); // undefined = closed, null = new
  const [showGuide, setShowGuide] = useState(false);
  const [singleScreenFullscreen, setSingleScreenFullscreen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Refs for BroadcastChannel, Projector window & file inputs
  const channelRef = useRef<BroadcastChannel | null>(null);
  const projectorWindowRef = useRef<Window | null>(null);
  const liveStateRef = useRef<LiveProjectionState>(liveState);
  const lastHeartbeatRef = useRef<number>(0);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const bgUploadInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    liveStateRef.current = liveState;
  }, [liveState]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2800);
  }, []);

  // Broadcast live state to /projector immediately
  const broadcastLiveState = useCallback((nextState: LiveProjectionState) => {
    setLiveState(nextState);
    liveStateRef.current = nextState;
    saveLiveStateToStorage(nextState);
    channelRef.current?.postMessage({
      type: 'STATE_UPDATE',
      payload: nextState,
    } satisfies SyncMessage);
  }, []);

  // Initial hydration from localStorage + BroadcastChannel setup
  useEffect(() => {
    const initialSongs = loadSongs();
    const initialSchedule = loadScheduleIds();
    const initialTypography = loadTypographySettings();
    const storedLive = loadLiveStateFromStorage();

    setSongs(initialSongs);
    setScheduleIds(initialSchedule);
    if (initialSongs.length > 0) {
      setSelectedSong(initialSongs[0]);
    }

    // Recover any extra songs from IndexedDB mirror so saved lyrics are NEVER lost
    void recoverSongsFromIdb().then((idbSongs) => {
      if (idbSongs && idbSongs.length > initialSongs.length) {
        const map = new Map(initialSongs.map((s) => [s.id, s]));
        for (const s of idbSongs) {
          if (!map.has(s.id)) map.set(s.id, s);
        }
        const recovered = Array.from(map.values());
        setSongs(recovered);
        saveSongs(recovered);
      }
    });

    const mergedLive: LiveProjectionState = {
      ...storedLive,
      typography: {
        ...DEFAULT_TYPOGRAPHY,
        ...initialTypography,
      },
    };
    setLiveState(mergedLive);
    liveStateRef.current = mergedLive;

    if (mergedLive.songId) {
      const found = initialSongs.find((s) => s.id === mergedLive.songId);
      if (found) setLiveSongRef(found);
    }

    setHydrated(true);

    const channel = createSyncChannel();
    channelRef.current = channel;

    if (channel) {
      channel.onmessage = (event: MessageEvent<SyncMessage>) => {
        const msg = event.data;
        if (!msg) return;
        if (msg.type === 'REQUEST_STATE') {
          channel.postMessage({
            type: 'STATE_UPDATE',
            payload: liveStateRef.current,
          } satisfies SyncMessage);
          lastHeartbeatRef.current = Date.now();
          setProjectorConnected(true);
        } else if (msg.type === 'PROJECTOR_ALIVE') {
          lastHeartbeatRef.current = Date.now();
          setProjectorConnected(true);
        } else if (msg.type === 'PROJECTOR_CLOSING') {
          lastHeartbeatRef.current = 0;
          setProjectorConnected(false);
        }
      };

      channel.postMessage({ type: 'PING_PROJECTOR' } satisfies SyncMessage);
    }

    const watchdog = setInterval(() => {
      if (lastHeartbeatRef.current > 0 && Date.now() - lastHeartbeatRef.current > 7000) {
        setProjectorConnected(false);
      }
    }, 3000);

    return () => {
      clearInterval(watchdog);
      channel?.close();
    };
  }, []);

  // Debounced Online Lyrics Search via LRCLIB
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2 || sourceFilter === 'local') {
      setOnlineResults([]);
      setOnlineLoading(false);
      setOnlineError('');
      setHasSearchedOnline(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setOnlineLoading(true);
      setOnlineError('');
      try {
        const data = await searchOnlineLyrics(q, controller.signal);
        setOnlineResults(data);
        setHasSearchedOnline(true);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setOnlineError('Gagal mencari online. Periksa koneksi internet Anda.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setOnlineLoading(false);
        }
      }
    }, 450);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, sourceFilter]);

  // Filtered Local Songs
  const filteredLocalSongs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return songs;
    return songs.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.artist.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.rawLyrics.toLowerCase().includes(q)
    );
  }, [songs, searchQuery]);

  // Filtered Master Catalog (90s -> Modern + KJ + Barat)
  const filteredCatalog = useMemo(() => {
    const q = (leftTab === 'catalog' ? catalogSearch : searchQuery).trim().toLowerCase();
    return WORSHIP_CATALOG.filter((entry) => {
      if (leftTab === 'catalog' && eraFilter !== 'all' && entry.era !== eraFilter) {
        return false;
      }
      if (!q) return true;
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.artist.toLowerCase().includes(q) ||
        entry.category.toLowerCase().includes(q) ||
        (entry.hymnCode && entry.hymnCode.toLowerCase().includes(q))
      );
    });
  }, [leftTab, catalogSearch, searchQuery, eraFilter]);

  const findLocalMatchForCatalog = useCallback(
    (entry: CatalogSongEntry): Song | undefined => {
      if (entry.builtinSongId) {
        const byBuiltin = songs.find((s) => s.id === entry.builtinSongId);
        if (byBuiltin) return byBuiltin;
      }
      const byCatalogId = songs.find((s) => s.id === entry.id);
      if (byCatalogId) return byCatalogId;
      const cleanTitle = entry.title.replace(/^(KJ|NKB|PKJ)\s*\d+\s*[—-]\s*/i, '').toLowerCase();
      return songs.find((s) => s.title.toLowerCase().includes(cleanTitle));
    },
    [songs]
  );

  // Instant 1-Click Catalog Fetch & Offline Cache
  const handleSelectCatalogEntry = async (entry: CatalogSongEntry) => {
    const localMatch = findLocalMatchForCatalog(entry);
    if (localMatch) {
      setSelectedSong(localMatch);
      setAltVersions([]);
      setAltVersionIdx(0);
      return;
    }

    setLoadingCatalogId(entry.id);
    try {
      const results = await searchOnlineLyrics(entry.searchQuery);
      if (results.length > 0) {
        const best = results[0];
        const newSong: Song = {
          id: entry.id,
          title: entry.title,
          artist: best.artist || entry.artist,
          language: entry.era === 'western' ? 'EN' : 'ID',
          category: entry.category,
          rawLyrics: best.rawLyrics,
          source: 'custom',
          updatedAt: Date.now(),
        };
        const updated = [newSong, ...songs.filter((s) => s.id !== newSong.id)];
        setSongs(updated);
        saveSongs(updated);
        setSelectedSong(newSong);
        setAltVersions(results.slice(0, 8));
        setAltVersionIdx(0);
        showToast(
          results.length > 1
            ? `Lirik "${entry.title}" dimuat & disimpan offline! (${results.length} versi tersedia)`
            : `Lirik "${entry.title}" berhasil dimuat & disimpan offline!`
        );
      } else {
        showToast(`Lirik "${entry.title}" belum ada di database online — klik tombol sumber & paste cepat.`);
        setEditingReferenceUrl(entry.referenceUrl);
        setEditingSong({
          id: entry.id,
          title: entry.title,
          artist: entry.artist,
          language: entry.era === 'western' ? 'EN' : 'ID',
          category: entry.category,
          rawLyrics: '[Bait 1]\n\n[Reff]\n',
          source: 'custom',
          updatedAt: Date.now(),
        });
      }
    } catch {
      showToast('Gagal memuat lirik online. Periksa koneksi internet Anda.');
    } finally {
      setLoadingCatalogId(null);
    }
  };

  // Switch between alternative online lyrics versions if user wants a fuller/different arrangement
  const handleCycleAltVersion = () => {
    if (!selectedSong || altVersions.length <= 1) return;
    const nextIdx = (altVersionIdx + 1) % altVersions.length;
    const picked = altVersions[nextIdx];
    const updatedSong: Song = {
      ...selectedSong,
      artist: picked.artist || selectedSong.artist,
      rawLyrics: picked.rawLyrics,
      updatedAt: Date.now(),
    };
    const updatedList = songs.map((s) => (s.id === updatedSong.id ? updatedSong : s));
    setSongs(updatedList);
    saveSongs(updatedList);
    setSelectedSong(updatedSong);
    setAltVersionIdx(nextIdx);
    showToast(`Beralih ke Versi ${nextIdx + 1}/${altVersions.length}: ${picked.artist}`);
  };

  // Schedule Songs
  const scheduleSongs = useMemo(() => {
    const map = new Map(songs.map((s) => [s.id, s]));
    return scheduleIds.map((id) => map.get(id)).filter((s): s is Song => Boolean(s));
  }, [songs, scheduleIds]);

  // Slides for currently selected (previewed) song
  const selectedSlides = useMemo(
    () => (selectedSong ? parseLyricsToSlides(selectedSong.rawLyrics) : []),
    [selectedSong]
  );

  // Slides for currently LIVE song (for Prev/Next navigation even if operator browses another song!)
  const liveSlides = useMemo(() => {
    if (!liveSongRef) return [];
    return parseLyricsToSlides(liveSongRef.rawLyrics);
  }, [liveSongRef]);

  // Go Live on a specific song & slide index
  const projectSlide = useCallback(
    (song: Song, slideIndex: number) => {
      const slides = parseLyricsToSlides(song.rawLyrics);
      if (slides.length === 0) return;
      const safeIndex = Math.max(0, Math.min(slideIndex, slides.length - 1));
      const slide = slides[safeIndex];
      setLiveSongRef(song);
      broadcastLiveState({
        ...liveStateRef.current,
        songId: song.id,
        songTitle: song.title,
        songArtist: song.artist,
        slideIndex: safeIndex,
        slideLabel: slide.label,
        slideLines: slide.lines,
        totalSlides: slides.length,
        mode: 'live',
        updatedAt: Date.now(),
      });
    },
    [broadcastLiveState]
  );

  const stepLiveSlide = useCallback(
    (delta: number) => {
      const targetSong = liveSongRef || selectedSong;
      if (!targetSong) return;
      const slides = parseLyricsToSlides(targetSong.rawLyrics);
      if (slides.length === 0) return;

      const currentIdx = liveStateRef.current.songId === targetSong.id ? liveStateRef.current.slideIndex : -1;
      const nextIdx = Math.max(0, Math.min(slides.length - 1, currentIdx + delta));
      projectSlide(targetSong, nextIdx);
    },
    [liveSongRef, selectedSong, projectSlide]
  );

  const setProjectionMode = useCallback(
    (mode: ProjectionMode) => {
      if (mode === 'live' && liveStateRef.current.slideLines.length === 0 && selectedSong) {
        projectSlide(selectedSong, 0);
        return;
      }
      broadcastLiveState({
        ...liveStateRef.current,
        mode,
        updatedAt: Date.now(),
      });
    },
    [broadcastLiveState, selectedSong, projectSlide]
  );

  const setBackground = useCallback(
    (presetId: BackgroundPresetId, customUrl?: string, customType?: 'image' | 'video') => {
      broadcastLiveState({
        ...liveStateRef.current,
        backgroundId: presetId,
        customBackgroundUrl: customUrl ?? liveStateRef.current.customBackgroundUrl,
        customBackgroundType: customType ?? liveStateRef.current.customBackgroundType,
        updatedAt: Date.now(),
      });
    },
    [broadcastLiveState]
  );

  const updateTypography = useCallback(
    (patch: Partial<TypographySettings>) => {
      const nextTypography: TypographySettings = {
        ...liveStateRef.current.typography,
        ...patch,
      };
      saveTypographySettings(nextTypography);
      broadcastLiveState({
        ...liveStateRef.current,
        typography: nextTypography,
        updatedAt: Date.now(),
      });
    },
    [broadcastLiveState]
  );

  // Open Dedicated Clean Congregation Projector Window (/projector/)
  const openProjectorWindow = useCallback(() => {
    if (projectorWindowRef.current && !projectorWindowRef.current.closed) {
      projectorWindowRef.current.focus();
      showToast('Jendela Proyektor sudah terbuka — fokuskan ke layar kedua');
      return;
    }

    saveLiveStateToStorage(liveStateRef.current);
    const popup = window.open(
      '/projector/',
      'WorshipFlowProjector',
      'popup=yes,width=1280,height=720,menubar=no,toolbar=no,location=no,status=no'
    );

    if (!popup) {
      showToast('Pop-up diblokir browser! Izinkan pop-up untuk membuka layar proyektor.');
      return;
    }

    projectorWindowRef.current = popup;
    showToast('Layar Proyektor dibuka! Geser ke monitor proyektor & tekan F untuk Fullscreen.');
  }, [showToast]);

  // Toggle Single-Screen Clean Fullscreen Mode
  const toggleSingleScreenFullscreen = useCallback(async () => {
    if (!singleScreenFullscreen) {
      setSingleScreenFullscreen(true);
      try {
        await document.documentElement.requestFullscreen();
      } catch {
        // Still works as full viewport overlay
      }
    } else {
      setSingleScreenFullscreen(false);
      if (document.fullscreenElement) {
        try {
          await document.exitFullscreen();
        } catch {
          // Ignore
        }
      }
    }
  }, [singleScreenFullscreen]);

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement && singleScreenFullscreen) {
        setSingleScreenFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [singleScreenFullscreen]);

  // Global Operator Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Ignore shortcuts when typing in inputs/textareas or modal is open
      const tag = (e.target as HTMLElement)?.tagName;
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (isTyping || editingSong !== undefined || showGuide) return;

      if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === ' ') {
        e.preventDefault();
        stepLiveSlide(1);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        stepLiveSlide(-1);
      } else if (e.key === 'b' || e.key === 'B') {
        e.preventDefault();
        setProjectionMode(liveStateRef.current.mode === 'black' ? 'live' : 'black');
      } else if (e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        setProjectionMode(liveStateRef.current.mode === 'clear' ? 'live' : 'clear');
      } else if (e.key === 'l' || e.key === 'L') {
        e.preventDefault();
        setProjectionMode(liveStateRef.current.mode === 'logo' ? 'live' : 'logo');
      } else if (e.key === 'Escape' && singleScreenFullscreen) {
        e.preventDefault();
        toggleSingleScreenFullscreen();
      } else if (e.key >= '1' && e.key <= '9') {
        const idx = parseInt(e.key, 10) - 1;
        const activeSong = liveSongRef || selectedSong;
        if (activeSong) {
          const slides = parseLyricsToSlides(activeSong.rawLyrics);
          if (idx < slides.length) {
            e.preventDefault();
            projectSlide(activeSong, idx);
          }
        }
      } else if (e.key === '/') {
        e.preventDefault();
        setLeftTab('search');
        searchInputRef.current?.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    editingSong,
    showGuide,
    stepLiveSlide,
    setProjectionMode,
    singleScreenFullscreen,
    toggleSingleScreenFullscreen,
    liveSongRef,
    selectedSong,
    projectSlide,
  ]);

  // Song CRUD Handlers
  const handleSaveSong = (saved: Song) => {
    const exists = songs.some((s) => s.id === saved.id);
    const updatedSongs = exists
      ? songs.map((s) => (s.id === saved.id ? saved : s))
      : [saved, ...songs];
    setSongs(updatedSongs);
    saveSongs(updatedSongs);
    setSelectedSong(saved);
    setEditingSong(undefined);
    setEditingReferenceUrl(undefined);

    // If this song is currently LIVE on projector, seamlessly live-update the congregation screen!
    if (liveStateRef.current.songId === saved.id) {
      const updatedSlides = parseLyricsToSlides(saved.rawLyrics);
      if (updatedSlides.length > 0) {
        const idx = Math.min(liveStateRef.current.slideIndex, updatedSlides.length - 1);
        setLiveSongRef(saved);
        broadcastLiveState({
          ...liveStateRef.current,
          songTitle: saved.title,
          songArtist: saved.artist,
          slideIndex: idx,
          slideLabel: updatedSlides[idx].label,
          slideLines: updatedSlides[idx].lines,
          totalSlides: updatedSlides.length,
          updatedAt: Date.now(),
        });
      }
    }

    showToast(exists ? 'Perubahan lirik disimpan!' : `"${saved.title}" ditambahkan ke Library!`);
  };

  const handleDeleteSong = (songId: string) => {
    const target = songs.find((s) => s.id === songId);
    if (!target) return;
    if (!window.confirm(`Hapus lagu "${target.title}" dari library lokal?`)) return;

    const updatedSongs = songs.filter((s) => s.id !== songId);
    setSongs(updatedSongs);
    saveSongs(updatedSongs);

    const updatedSchedule = scheduleIds.filter((id) => id !== songId);
    setScheduleIds(updatedSchedule);
    saveScheduleIds(updatedSchedule);

    if (selectedSong?.id === songId) {
      setSelectedSong(updatedSongs[0] || null);
    }
    showToast(`"${target.title}" dihapus dari library.`);
  };

  const convertOnlineToSong = (res: OnlineSongResult): Song => ({
    id: `online-${res.id}`,
    title: res.title,
    artist: res.artist,
    language: 'ID',
    category: 'Pencarian Online',
    rawLyrics: res.rawLyrics,
    source: 'online',
    updatedAt: Date.now(),
  });

  const handleSelectOnlineSong = (res: OnlineSongResult) => {
    const existing = songs.find(
      (s) =>
        s.id === `online-${res.id}` ||
        (s.title.toLowerCase() === res.title.toLowerCase() &&
          s.artist.toLowerCase() === res.artist.toLowerCase())
    );
    if (existing) {
      setSelectedSong(existing);
    } else {
      setSelectedSong(convertOnlineToSong(res));
    }
  };

  const handleSaveOnlineToLibrary = (songToSave: Song) => {
    const exists = songs.some((s) => s.id === songToSave.id);
    if (exists) {
      showToast('Lagu ini sudah tersimpan di Library Anda.');
      return songToSave;
    }
    const localCopy: Song = { ...songToSave, source: 'custom', updatedAt: Date.now() };
    const updated = [localCopy, ...songs];
    setSongs(updated);
    saveSongs(updated);
    if (selectedSong?.id === songToSave.id) {
      setSelectedSong(localCopy);
    }
    showToast(`"${localCopy.title}" disimpan ke Library lokal!`);
    return localCopy;
  };

  // Schedule Management
  const toggleInSchedule = (song: Song) => {
    // Auto-save online song first so schedule always resolves it
    let targetSong = song;
    if (!songs.some((s) => s.id === song.id)) {
      targetSong = handleSaveOnlineToLibrary(song);
    }

    if (scheduleIds.includes(targetSong.id)) {
      const next = scheduleIds.filter((id) => id !== targetSong.id);
      setScheduleIds(next);
      saveScheduleIds(next);
      showToast(`"${targetSong.title}" dihapus dari Jadwal Ibadah`);
    } else {
      const next = [...scheduleIds, targetSong.id];
      setScheduleIds(next);
      saveScheduleIds(next);
      showToast(`"${targetSong.title}" masuk Jadwal Ibadah`);
    }
  };

  const moveScheduleItem = (index: number, direction: -1 | 1) => {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= scheduleIds.length) return;
    const copy = [...scheduleIds];
    const [moved] = copy.splice(index, 1);
    copy.splice(nextIndex, 0, moved);
    setScheduleIds(copy);
    saveScheduleIds(copy);
  };

  // Export & Import Library Backup JSON
  const handleExportBackup = () => {
    const payload = {
      app: 'WorshipFlow',
      exportedAt: new Date().toISOString(),
      songs,
      scheduleIds,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `worshipflow-library-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup library lagu berhasil diunduh (.json)');
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const existingIds = new Set(songs.map((s) => s.id));
    const existingTitles = new Set(songs.map((s) => s.title.toLowerCase()));
    const added: Song[] = [];

    for (const file of files) {
      const text = await file.text();
      if (file.name.toLowerCase().endsWith('.json')) {
        try {
          const parsed = JSON.parse(text);
          const importedSongs: Song[] = Array.isArray(parsed)
            ? parsed
            : Array.isArray(parsed.songs)
            ? parsed.songs
            : [];
          for (const s of importedSongs) {
            if (s.title && s.rawLyrics && !existingIds.has(s.id)) {
              existingIds.add(s.id);
              added.push(s);
            }
          }
        } catch {
          // Skip invalid JSON
        }
      } else {
        // Bulk .txt song import: filename becomes song title, contents become slides
        const cleanTitle = file.name.replace(/\.(txt|lrc|md)$/i, '').replace(/[_-]+/g, ' ').trim();
        const cleanedBody = text.replace(/\[\d{1,2}:\d{2}(?:\.\d{1,3})?\]\s*/g, '').trim();
        if (cleanTitle && cleanedBody.length > 5 && !existingTitles.has(cleanTitle.toLowerCase())) {
          existingTitles.add(cleanTitle.toLowerCase());
          added.push({
            id: `import-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            title: cleanTitle,
            artist: 'Import File',
            language: 'ID',
            category: 'Import Gereja',
            rawLyrics: cleanedBody,
            source: 'custom',
            updatedAt: Date.now(),
          });
        }
      }
    }

    if (added.length === 0) {
      showToast('Tidak ada lagu baru yang ditemukan dari file yang dipilih.');
    } else {
      const merged = [...added, ...songs];
      setSongs(merged);
      saveSongs(merged);
      setSelectedSong(added[0]);
      showToast(`Berhasil mengimpor ${added.length} lagu baru ke Library!`);
    }
    e.target.value = '';
  };

  // Custom Local Image Upload (compressed to sync fast across BroadcastChannel/localStorage)
  const handleLocalBgUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type.startsWith('video/')) {
      const objectUrl = URL.createObjectURL(file);
      setBackground('custom-video', objectUrl, 'video');
      showToast('Video lokal diterapkan! (Untuk proyektor multi-tab, gunakan URL video langsung)');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        const maxW = 1280;
        const scale = Math.min(1, maxW / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL('image/jpeg', 0.72);
        setBackground('custom-image', compressed, 'image');
        showToast('Gambar background diterapkan & tersinkron ke proyektor!');
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleApplyCustomUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const url = customBgUrlInput.trim();
    if (!url) return;
    setBackground(
      customBgTypeInput === 'video' ? 'custom-video' : 'custom-image',
      url,
      customBgTypeInput
    );
    showToast('Custom background URL aktif di proyektor!');
  };

  const isSelectedSavedLocally = selectedSong ? songs.some((s) => s.id === selectedSong.id) : false;
  const isSelectedInSchedule = selectedSong ? scheduleIds.includes(selectedSong.id) : false;

  if (!hydrated) {
    return (
      <div className="h-screen w-screen bg-[#070a10] flex items-center justify-center text-slate-400 text-sm gap-2">
        <Loader2 className="h-5 w-5 animate-spin text-amber-400" />
        Memuat WorshipFlow Studio...
      </div>
    );
  }

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#070a10] text-slate-100">
      {/* Hidden File Inputs */}
      <input
        ref={importInputRef}
        type="file"
        multiple
        accept="application/json,.json,.txt,.lrc"
        onChange={handleImportBackup}
        className="hidden"
      />
      <input
        ref={bgUploadInputRef}
        type="file"
        accept="image/*,video/mp4,video/webm"
        onChange={handleLocalBgUpload}
        className="hidden"
      />

      {/* TOP STUDIO HEADER BAR */}
      <header className="h-14 shrink-0 border-b border-slate-800/90 bg-[#0b101b]/95 backdrop-blur-md px-4 flex items-center justify-between gap-3 z-20">
        {/* Brand + Projector Live Status */}
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 shadow-lg shadow-amber-500/20">
              <Sparkles className="h-4.5 w-4.5" />
            </div>
            <div className="leading-tight">
              <div className="font-bold text-sm tracking-tight text-white flex items-center gap-1.5">
                WorshipFlow
                <span className="hidden sm:inline-block rounded bg-amber-500/15 border border-amber-500/30 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                  PRO CONSOLE
                </span>
              </div>
              <div className="text-[11px] text-slate-400 hidden md:block">
                Panel Operator • Lirik &amp; Motion Background ala EasyWorship
              </div>
            </div>
          </div>

          <div className="h-5 w-px bg-slate-800 hidden sm:block" />

          {/* Live Connection Indicator */}
          <div
            className={`hidden sm:inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-semibold ${
              projectorConnected
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : 'border-slate-700/80 bg-slate-900 text-slate-400'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                projectorConnected ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
              }`}
            />
            {projectorConnected ? 'Layar Proyektor Terhubung' : 'Proyektor Belum Dibuka'}
          </div>
        </div>

        {/* Right Header Actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setEditingSong(null)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/90 bg-slate-900/90 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-amber-500/50 hover:text-amber-300 transition cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Lagu Baru</span>
          </button>

          <button
            type="button"
            onClick={handleExportBackup}
            title="Backup semua lagu (.json)"
            className="hidden lg:inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800 hover:text-white transition cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            title="Import backup .json atau banyak file lirik .txt sekaligus"
            className="hidden lg:inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800 hover:text-white transition cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShowGuide(true)}
            title="Panduan Setup Proyektor (Agar klik operator tidak kelihatan)"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/90 bg-slate-900/90 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition cursor-pointer"
          >
            <HelpCircle className="h-3.5 w-3.5 text-amber-400" />
            <span className="hidden xl:inline">Setup Proyektor</span>
          </button>

          <button
            type="button"
            onClick={toggleSingleScreenFullscreen}
            title="Mode Fullscreen 1 Layar (Navigasi pakai panah keyboard)"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/90 bg-slate-900/90 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 transition cursor-pointer"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">1 Layar</span>
          </button>

          <button
            type="button"
            onClick={openProjectorWindow}
            className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-amber-500 to-amber-400 px-3.5 py-1.5 text-xs font-bold text-slate-950 shadow-lg shadow-amber-500/20 hover:from-amber-400 hover:to-amber-300 transition cursor-pointer"
          >
            <MonitorPlay className="h-4 w-4" />
            <span>Buka Layar Proyektor</span>
          </button>
        </div>
      </header>

      {/* MAIN 3-COLUMN EASYWORSHIP WORKSPACE */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[335px_1fr_375px] xl:grid-cols-[360px_1fr_410px] divide-y lg:divide-y-0 lg:divide-x divide-slate-800/80 overflow-y-auto lg:overflow-hidden">
        {/* ================= LEFT COLUMN: SEARCH, LIBRARY & JADWAL ================= */}
        <section className="flex flex-col min-h-[380px] lg:min-h-0 bg-[#0a0f1a]">
          {/* Switcher Tabs */}
          <div className="grid grid-cols-3 p-2 gap-1 border-b border-slate-800/80 bg-[#0d1320]">
            <button
              type="button"
              onClick={() => setLeftTab('search')}
              className={`flex items-center justify-center gap-1 rounded-lg py-2 text-[11px] font-semibold transition cursor-pointer ${
                leftTab === 'search'
                  ? 'bg-slate-800 text-white shadow-sm border border-slate-700/80'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              Cari
            </button>
            <button
              type="button"
              onClick={() => setLeftTab('catalog')}
              className={`flex items-center justify-center gap-1 rounded-lg py-2 text-[11px] font-semibold transition cursor-pointer ${
                leftTab === 'catalog'
                  ? 'bg-slate-800 text-white shadow-sm border border-slate-700/80'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              <Disc3 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              Katalog 1.1K+
            </button>
            <button
              type="button"
              onClick={() => setLeftTab('schedule')}
              className={`flex items-center justify-center gap-1 rounded-lg py-2 text-[11px] font-semibold transition cursor-pointer ${
                leftTab === 'schedule'
                  ? 'bg-slate-800 text-white shadow-sm border border-slate-700/80'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              <ListMusic className="h-3.5 w-3.5 text-sky-400 shrink-0" />
              Jadwal
              <span className="rounded-full bg-sky-500/20 px-1.5 py-0.2 text-[10px] text-sky-300">
                {scheduleSongs.length}
              </span>
            </button>
          </div>

          {leftTab === 'search' ? (
            <div className="flex-1 min-h-0 flex flex-col">
              {/* Unified Search Bar */}
              <div className="p-3 space-y-2.5 border-b border-slate-800/70 bg-[#0b111e]">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari lirik rohani (lokal & online)..."
                    className="w-full rounded-xl border border-slate-700/80 bg-slate-950/90 pl-9 pr-8 py-2.5 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none transition"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {/* Source Filter Pills */}
                <div className="flex items-center gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setSourceFilter('all')}
                    className={`rounded-md px-2.5 py-1 font-medium transition cursor-pointer ${
                      sourceFilter === 'all'
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-slate-200'
                    }`}
                  >
                    Semua
                  </button>
                  <button
                    type="button"
                    onClick={() => setSourceFilter('local')}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition cursor-pointer ${
                      sourceFilter === 'local'
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-slate-200'
                    }`}
                  >
                    <HardDrive className="h-3 w-3" />
                    Lokal ({songs.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSourceFilter('online')}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition cursor-pointer ${
                      sourceFilter === 'online'
                        ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                        : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-slate-200'
                    }`}
                  >
                    <Globe className="h-3 w-3" />
                    Online
                  </button>
                </div>
              </div>

              {/* Song Results Scroll Area */}
              <div className="flex-1 overflow-y-auto p-2.5 space-y-4">
                {/* LOCAL SONGS */}
                {sourceFilter !== 'online' && (
                  <div>
                    <div className="flex items-center justify-between px-1.5 mb-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Library Lokal ({filteredLocalSongs.length})
                      </span>
                    </div>

                    {filteredLocalSongs.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-800 p-4 text-center text-xs text-slate-500">
                        Tidak ditemukan di library lokal.
                        {searchQuery.trim().length >= 2 && (
                          <span className="block mt-1 text-sky-400">
                            Lihat hasil Pencarian Online di bawah ↓
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-1">
                        {filteredLocalSongs.map((song) => {
                          const isSelected = selectedSong?.id === song.id;
                          const isLive = liveState.songId === song.id && liveState.mode === 'live';
                          const inSchedule = scheduleIds.includes(song.id);

                          return (
                            <div
                              key={song.id}
                              onClick={() => setSelectedSong(song)}
                              className={`group rounded-xl border p-2.5 transition cursor-pointer ${
                                isSelected
                                  ? 'border-amber-500/60 bg-amber-500/10'
                                  : 'border-transparent hover:border-slate-800 hover:bg-slate-900/75'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5">
                                    {isLive && (
                                      <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-emerald-400 animate-pulse" />
                                    )}
                                    <p className="text-xs font-semibold text-slate-100 truncate">
                                      {song.title}
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-slate-400 truncate">
                                    <span className="truncate">{song.artist}</span>
                                    {song.musicalKey && (
                                      <span className="shrink-0 rounded bg-slate-800 px-1 py-0.2 text-[10px] text-slate-300">
                                        {song.musicalKey}
                                      </span>
                                    )}
                                  </div>
                                </div>

                                <div
                                  className="flex items-center gap-0.5 opacity-80 group-hover:opacity-100 shrink-0"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <button
                                    type="button"
                                    onClick={() => toggleInSchedule(song)}
                                    title={inSchedule ? 'Hapus dari Jadwal' : 'Tambah ke Jadwal Ibadah'}
                                    className={`rounded-md p-1.5 transition cursor-pointer ${
                                      inSchedule
                                        ? 'text-sky-400 bg-sky-500/15'
                                        : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                                    }`}
                                  >
                                    {inSchedule ? (
                                      <Check className="h-3.5 w-3.5" />
                                    ) : (
                                      <ListMusic className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingSong(song)}
                                    title="Edit lirik lagu"
                                    className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-amber-300 transition cursor-pointer"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                  </button>
                                  {song.source !== 'builtin' && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteSong(song.id)}
                                      title="Hapus lagu"
                                      className="rounded-md p-1.5 text-slate-500 hover:bg-rose-500/15 hover:text-rose-400 transition cursor-pointer"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* MATCHING CATALOG HITS (1,180+ KJ / PKJ / NKB / 90s–Modern) */}
                {searchQuery.trim().length >= 2 && filteredCatalog.length > 0 && (
                  <div>
                    <div className="flex items-center justify-between px-1.5 mb-1.5">
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                        <Disc3 className="h-3 w-3" />
                        Katalog 1.1K+ ({filteredCatalog.length})
                      </span>
                    </div>
                    <div className="space-y-1">
                      {filteredCatalog.slice(0, 6).map((entry) => {
                        const cachedLocal = findLocalMatchForCatalog(entry);
                        const isLoading = loadingCatalogId === entry.id;
                        return (
                          <button
                            key={entry.id}
                            type="button"
                            disabled={isLoading}
                            onClick={() => handleSelectCatalogEntry(entry)}
                            className="w-full text-left rounded-xl border border-slate-800/70 bg-slate-900/40 hover:border-emerald-500/50 hover:bg-slate-900/80 p-2.5 transition cursor-pointer flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="shrink-0 rounded bg-emerald-500/15 border border-emerald-500/30 px-1.5 py-0.2 text-[9px] font-bold text-emerald-300">
                                  {entry.hymnCode || entry.category}
                                </span>
                                <p className="text-xs font-semibold text-slate-100 truncate">
                                  {entry.title}
                                </p>
                              </div>
                              <p className="text-[11px] text-slate-400 truncate mt-0.5">
                                {entry.artist}
                              </p>
                            </div>
                            <span className="shrink-0 text-[10px] font-semibold text-emerald-300">
                              {isLoading ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : cachedLocal ? (
                                'Siap'
                              ) : (
                                'Muat'
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* ONLINE LYRICS SEARCH RESULTS (LRCLIB) */}
                {sourceFilter !== 'local' && (
                  <div>
                    <div className="flex items-center justify-between px-1.5 mb-1.5">
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sky-400">
                        <Globe className="h-3 w-3" />
                        Pencarian Lirik Online (Global)
                      </span>
                      {onlineLoading && (
                        <Loader2 className="h-3 w-3 animate-spin text-sky-400" />
                      )}
                    </div>

                    {searchQuery.trim().length < 2 ? (
                      <div className="rounded-xl border border-slate-800/80 bg-slate-900/40 p-3.5 text-[11px] text-slate-400 leading-relaxed">
                        Ketik judul lagu rohani apa saja (misal:{' '}
                        <button
                          type="button"
                          onClick={() => setSearchQuery('Goodness of God')}
                          className="text-sky-400 hover:underline cursor-pointer"
                        >
                          Goodness of God
                        </button>
                        ,{' '}
                        <button
                          type="button"
                          onClick={() => setSearchQuery('Sbab Kau Besar')}
                          className="text-sky-400 hover:underline cursor-pointer"
                        >
                          Sbab Kau Besar
                        </button>
                        ,{' '}
                        <button
                          type="button"
                          onClick={() => setSearchQuery('Way Maker')}
                          className="text-sky-400 hover:underline cursor-pointer"
                        >
                          Way Maker
                        </button>
                        ,{' '}
                        <button
                          type="button"
                          onClick={() => setSearchQuery('Bapa Yang Kekal')}
                          className="text-sky-400 hover:underline cursor-pointer"
                        >
                          Bapa Yang Kekal
                        </button>
                        ) untuk mencari lirik otomatis dari internet!
                      </div>
                    ) : onlineLoading ? (
                      <div className="flex items-center justify-center gap-2 py-6 text-xs text-slate-400">
                        <Loader2 className="h-4 w-4 animate-spin text-sky-400" />
                        Mencari &ldquo;{searchQuery}&rdquo; secara online...
                      </div>
                    ) : onlineError ? (
                      <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
                        {onlineError}
                      </div>
                    ) : onlineResults.length === 0 && hasSearchedOnline ? (
                      <div className="rounded-xl border border-dashed border-slate-800 p-4 text-center space-y-2.5">
                        <p className="text-xs text-slate-400">
                          Lirik &ldquo;{searchQuery}&rdquo; belum ada di database online otomatis.
                        </p>
                        <div className="flex flex-wrap items-center justify-center gap-2">
                          <a
                            href={`https://www.google.com/search?q=${encodeURIComponent(
                              `lirik lagu rohani ${searchQuery.trim()}`
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500/15 border border-sky-500/40 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/25 transition"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            Cari di Google
                          </a>
                          <button
                            type="button"
                            onClick={() =>
                              setEditingSong({
                                id: '',
                                title: searchQuery.trim(),
                                artist: '',
                                language: 'ID',
                                category: 'Pujian & Penyembahan',
                                rawLyrics: '[Bait 1]\n\n[Reff]\n',
                                source: 'custom',
                                updatedAt: Date.now(),
                              })
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/15 border border-amber-500/40 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/25 transition cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Paste Lirik
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {onlineResults.map((res) => {
                          const isSelected = selectedSong?.id === `online-${res.id}`;
                          return (
                            <div
                              key={res.id}
                              onClick={() => handleSelectOnlineSong(res)}
                              className={`group rounded-xl border p-2.5 transition cursor-pointer ${
                                isSelected
                                  ? 'border-sky-500/60 bg-sky-500/10'
                                  : 'border-slate-800/60 bg-slate-900/40 hover:border-sky-500/40 hover:bg-slate-900/80'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5">
                                    <span className="shrink-0 rounded bg-sky-500/15 border border-sky-500/30 px-1 py-0.2 text-[9px] font-bold text-sky-300">
                                      ONLINE
                                    </span>
                                    <p className="text-xs font-semibold text-slate-100 truncate">
                                      {res.title}
                                    </p>
                                  </div>
                                  <p className="text-[11px] text-slate-400 truncate mt-0.5">
                                    {res.artist}
                                    {res.album ? ` • ${res.album}` : ''}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSaveOnlineToLibrary(convertOnlineToSong(res));
                                  }}
                                  title="Simpan permanen ke Library lokal"
                                  className="shrink-0 rounded-md p-1.5 text-slate-400 hover:bg-amber-500/15 hover:text-amber-300 transition cursor-pointer"
                                >
                                  <BookmarkPlus className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : leftTab === 'catalog' ? (
            /* MASTER CATALOG TAB: 90s -> 2000s -> MODERN -> KIDUNG -> BARAT */
            <div className="flex-1 min-h-0 flex flex-col">
              <div className="p-3 space-y-2.5 border-b border-slate-800/70 bg-[#0b111e]">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={catalogSearch}
                    onChange={(e) => {
                      setCatalogSearch(e.target.value);
                      setCatalogLimit(80);
                    }}
                    placeholder="Filter 1.180+ lagu (misal: KJ 240, PKJ 15, NKB 100, Nikita...)"
                    className="w-full rounded-xl border border-slate-700/80 bg-slate-950/90 pl-9 pr-8 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none transition"
                  />
                  {catalogSearch && (
                    <button
                      type="button"
                      onClick={() => setCatalogSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {/* Era Filter Pills */}
                <div className="flex flex-wrap gap-1">
                  {ERA_LABELS.map((era) => (
                    <button
                      key={era.id}
                      type="button"
                      onClick={() => {
                        setEraFilter(era.id);
                        setCatalogLimit(80);
                      }}
                      className={`rounded-md px-2 py-1 text-[10px] font-semibold transition cursor-pointer ${
                        eraFilter === era.id
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-slate-200'
                      }`}
                    >
                      {era.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-between text-[10px] text-slate-400">
                  <span>Klik judul mana saja → lirik otomatis dimuat &amp; disimpan offline</span>
                  <span className="font-mono text-emerald-400">{filteredCatalog.length}</span>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
                {filteredCatalog.slice(0, catalogLimit).map((entry) => {
                  const cachedLocal = findLocalMatchForCatalog(entry);
                  const isLoading = loadingCatalogId === entry.id;
                  const isSelected =
                    selectedSong &&
                    (selectedSong.id === entry.id ||
                      (cachedLocal && selectedSong.id === cachedLocal.id));

                  return (
                    <button
                      key={entry.id}
                      type="button"
                      disabled={isLoading}
                      onClick={() => handleSelectCatalogEntry(entry)}
                      className={`w-full text-left rounded-xl border p-2.5 transition cursor-pointer flex items-center justify-between gap-2 ${
                        isSelected
                          ? 'border-emerald-500/60 bg-emerald-500/10'
                          : 'border-slate-800/60 bg-slate-900/35 hover:border-slate-700 hover:bg-slate-900/80'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`shrink-0 rounded px-1.5 py-0.2 text-[9px] font-bold uppercase ${
                              entry.era === '90s'
                                ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                                : entry.era === '2000s'
                                ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                                : entry.era === 'modern'
                                ? 'bg-violet-500/15 text-violet-300 border border-violet-500/30'
                                : entry.era === 'kj' || entry.era === 'pkj' || entry.era === 'nkb'
                                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                : entry.era === 'natal'
                                ? 'bg-red-500/15 text-red-300 border border-red-500/30'
                                : entry.era === 'katolik'
                                ? 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/30'
                                : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                            }`}
                          >
                            {entry.hymnCode ||
                              (entry.era === '90s'
                                ? '90-AN'
                                : entry.era === '2000s'
                                ? '2000-AN'
                                : entry.era === 'modern'
                                ? 'MODERN'
                                : entry.era === 'natal'
                                ? 'NATAL'
                                : entry.era === 'katolik'
                                ? 'KATOLIK'
                                : 'BARAT')}
                          </span>
                          <p className="text-xs font-semibold text-slate-100 truncate">
                            {entry.title}
                          </p>
                        </div>
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">
                          {entry.artist}
                        </p>
                      </div>

                      <div className="shrink-0">
                        {isLoading ? (
                          <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
                        ) : cachedLocal ? (
                          <span
                            title="Sudah tersimpan offline"
                            className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 border border-emerald-500/30 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300"
                          >
                            <Check className="h-3 w-3" />
                            Siap
                          </span>
                        ) : (
                          <span
                            title="Klik untuk memuat lirik otomatis"
                            className="inline-flex items-center gap-1 rounded-md bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300"
                          >
                            <CloudDownload className="h-3 w-3 text-sky-400" />
                            Muat
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
                {filteredCatalog.length > catalogLimit && (
                  <button
                    type="button"
                    onClick={() => setCatalogLimit((prev) => prev + 100)}
                    className="w-full rounded-xl border border-slate-700/80 bg-slate-900/90 py-2.5 text-xs font-semibold text-emerald-300 hover:bg-slate-800 transition cursor-pointer mt-2"
                  >
                    Tampilkan 100 Lagu Berikutnya (Tersisa {filteredCatalog.length - catalogLimit})
                  </button>
                )}
              </div>
            </div>
          ) : (
            /* SCHEDULE / JADWAL IBADAH TAB */
            <div className="flex-1 min-h-0 flex flex-col">
              <div className="p-3 border-b border-slate-800/70 flex items-center justify-between bg-[#0b111e]">
                <span className="text-xs text-slate-400">
                  Urutan lagu ibadah hari ini
                </span>
                {scheduleSongs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setScheduleIds([]);
                      saveScheduleIds([]);
                    }}
                    className="text-[11px] text-slate-500 hover:text-rose-400 transition cursor-pointer"
                  >
                    Kosongkan
                  </button>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
                {scheduleSongs.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-500 space-y-2">
                    <ListMusic className="h-7 w-7 mx-auto text-slate-700" />
                    <p>Belum ada lagu di Jadwal Ibadah.</p>
                    <p className="text-[11px] text-slate-600">
                      Klik ikon jadwal pada lagu di tab Cari &amp; Library untuk menambahkan.
                    </p>
                  </div>
                ) : (
                  scheduleSongs.map((song, idx) => {
                    const isSelected = selectedSong?.id === song.id;
                    const isLive = liveState.songId === song.id && liveState.mode === 'live';

                    return (
                      <div
                        key={song.id}
                        onClick={() => setSelectedSong(song)}
                        className={`flex items-center gap-2 rounded-xl border p-2.5 transition cursor-pointer ${
                          isSelected
                            ? 'border-amber-500/60 bg-amber-500/10'
                            : 'border-slate-800/70 bg-slate-900/40 hover:bg-slate-900/80'
                        }`}
                      >
                        <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-[11px] font-bold text-slate-300">
                          {idx + 1}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            {isLive && (
                              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                            )}
                            <p className="text-xs font-semibold text-white truncate">
                              {song.title}
                            </p>
                          </div>
                          <p className="text-[11px] text-slate-400 truncate">{song.artist}</p>
                        </div>

                        <div
                          className="flex items-center gap-0.5 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => moveScheduleItem(idx, -1)}
                            disabled={idx === 0}
                            className="p-1 text-slate-400 hover:text-white disabled:opacity-25 cursor-pointer"
                          >
                            <ChevronUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveScheduleItem(idx, 1)}
                            disabled={idx === scheduleSongs.length - 1}
                            className="p-1 text-slate-400 hover:text-white disabled:opacity-25 cursor-pointer"
                          >
                            <ChevronDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleInSchedule(song)}
                            className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </section>

        {/* ================= CENTER COLUMN: SLIDE DECK & INSTANT CONTROLS ================= */}
        <section className="flex flex-col min-h-[420px] lg:min-h-0 bg-[#080c15]">
          {selectedSong ? (
            <>
              {/* Active Song Toolbar */}
              <div className="shrink-0 border-b border-slate-800/80 bg-[#0c1220] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="text-base font-bold text-white truncate">
                      {selectedSong.title}
                    </h1>
                    {selectedSong.musicalKey && (
                      <span className="rounded-md bg-slate-800 border border-slate-700 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                        Key: {selectedSong.musicalKey}
                      </span>
                    )}
                    {liveState.songId === selectedSong.id && liveState.mode === 'live' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/40 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                        <Radio className="h-2.5 w-2.5 animate-pulse" />
                        SEDANG LIVE
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 truncate mt-0.5">
                    {selectedSong.artist} • {selectedSlides.length} Slide
                    {!isSelectedSavedLocally && ' • Sumber Online (Klik Edit/Simpan untuk menyimpan permanen)'}
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {altVersions.length > 1 && (
                    <button
                      type="button"
                      onClick={handleCycleAltVersion}
                      title="Coba versi lirik lain yang lebih lengkap jika aransemen berbeda"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/15 px-3 py-1.5 text-xs font-semibold text-violet-200 hover:bg-violet-500/25 transition cursor-pointer"
                    >
                      <Globe className="h-3.5 w-3.5" />
                      Versi {altVersionIdx + 1}/{altVersions.length}
                    </button>
                  )}

                  {!isSelectedSavedLocally && (
                    <button
                      type="button"
                      onClick={() => handleSaveOnlineToLibrary(selectedSong)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/25 transition cursor-pointer"
                    >
                      <BookmarkPlus className="h-3.5 w-3.5" />
                      Simpan
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => toggleInSchedule(selectedSong)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      isSelectedInSchedule
                        ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                        : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {isSelectedInSchedule ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Di Jadwal
                      </>
                    ) : (
                      <>
                        <ListMusic className="h-3.5 w-3.5" />
                        + Jadwal
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setEditingSong(selectedSong)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-amber-500/50 hover:text-amber-300 transition cursor-pointer"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit Lirik
                  </button>

                  <button
                    type="button"
                    onClick={() => projectSlide(selectedSong, 0)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 shadow-lg shadow-emerald-500/15 transition cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Tampilkan Live
                  </button>
                </div>
              </div>

              {/* Slide Grid */}
              <div className="flex-1 overflow-y-auto p-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3 gap-3">
                  {selectedSlides.map((slide, idx) => {
                    const isThisSlideLive =
                      liveState.songId === selectedSong.id &&
                      liveState.slideIndex === idx &&
                      liveState.mode === 'live';

                    return (
                      <button
                        key={slide.id}
                        type="button"
                        onClick={() => projectSlide(selectedSong, idx)}
                        className={`group relative text-left rounded-xl border border-l-4 p-3.5 transition-all cursor-pointer flex flex-col justify-between min-h-[128px] ${getSectionAccentBorder(
                          slide.type
                        )} ${
                          isThisSlideLive
                            ? 'border-amber-400/90 bg-gradient-to-br from-amber-500/15 via-slate-900 to-slate-900 shadow-lg shadow-amber-500/15 ring-1 ring-amber-400/60'
                            : 'border-slate-800/90 bg-[#0d1321] hover:border-slate-600 hover:bg-[#11192b]'
                        }`}
                      >
                        {/* Slide Top Row */}
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span
                            className={`inline-block rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${getSectionBadgeClasses(
                              slide.type
                            )}`}
                          >
                            {slide.label}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {isThisSlideLive && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 text-[9px] font-extrabold text-slate-950 tracking-wider">
                                LIVE
                              </span>
                            )}
                            <span className="text-[11px] font-mono text-slate-500">
                              #{idx + 1}
                            </span>
                          </div>
                        </div>

                        {/* Slide Lyrics Lines */}
                        <div className="text-[13px] font-medium leading-relaxed text-slate-100 whitespace-pre-line my-auto">
                          {slide.lines.join('\n')}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Operator Keyboard Hint Strip */}
              <div className="shrink-0 border-t border-slate-800/80 bg-[#0a0f1a] px-4 py-2 flex items-center justify-between text-[11px] text-slate-500 flex-wrap gap-2">
                <span>
                  Klik slide mana saja untuk langsung tampil di layar jemaat
                </span>
                <div className="hidden sm:flex items-center gap-3">
                  <span><kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">← →</kbd> Ganti Slide</span>
                  <span><kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">C</kbd> Clear</span>
                  <span><kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">B</kbd> Black</span>
                  <span><kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">L</kbd> Sambutan</span>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-slate-500">
              <BookOpen className="h-10 w-10 mb-3 text-slate-700" />
              <p className="text-sm font-semibold text-slate-300">Pilih atau Cari Lagu Rohani</p>
              <p className="text-xs mt-1 max-w-sm">
                Pilih lagu dari library di sebelah kiri atau ketik judul lagu untuk mencari lirik
                secara online.
              </p>
            </div>
          )}
        </section>

        {/* ================= RIGHT COLUMN: LIVE MONITOR, CONTROLS & BACKGROUNDS ================= */}
        <section className="flex flex-col min-h-[460px] lg:min-h-0 bg-[#0a0f1a]">
          {/* LIVE OUTPUT MONITOR (16:9 WYSIWYG) */}
          <div className="shrink-0 p-3.5 border-b border-slate-800/80 bg-[#0d1321] space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider ${
                    liveState.mode === 'live'
                      ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                      : liveState.mode === 'clear'
                      ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                      : liveState.mode === 'logo'
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                      : 'bg-slate-800 text-slate-300 border border-slate-700'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      liveState.mode === 'live' ? 'bg-rose-400 animate-pulse' : 'bg-current'
                    }`}
                  />
                  {liveState.mode === 'live'
                    ? 'ON AIR • JEMAAT'
                    : liveState.mode === 'clear'
                    ? 'CLEAR TEKS'
                    : liveState.mode === 'logo'
                    ? 'LAYAR SAMBUTAN'
                    : 'LAYAR HITAM'}
                </span>
              </div>
              <span className="text-[11px] text-slate-400 truncate max-w-[170px]">
                {liveState.songTitle
                  ? `${liveState.songTitle} (${liveState.slideIndex + 1}/${liveState.totalSlides})`
                  : 'Standby'}
              </span>
            </div>

            {/* 16:9 Live Preview Canvas */}
            <div className="relative w-full aspect-video rounded-xl overflow-hidden border border-slate-700/80 shadow-xl ring-1 ring-white/5">
              <SlideCanvas state={liveState} isPreview className="h-full w-full" />
            </div>

            {/* Quick Prev / Next Live Navigation */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => stepLiveSlide(-1)}
                disabled={liveSlides.length === 0 && selectedSlides.length === 0}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-40 transition cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
                Slide Sebelumnya
              </button>
              <button
                type="button"
                onClick={() => stepLiveSlide(1)}
                disabled={liveSlides.length === 0 && selectedSlides.length === 0}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-40 transition cursor-pointer"
              >
                Slide Berikutnya
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* EasyWorship 4 Instant Output Mode Controls */}
            <div className="grid grid-cols-4 gap-1.5">
              <button
                type="button"
                onClick={() => setProjectionMode('live')}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-lg border py-2 text-[10px] font-bold transition cursor-pointer ${
                  liveState.mode === 'live'
                    ? 'border-emerald-500/70 bg-emerald-500/20 text-emerald-300'
                    : 'border-slate-800 bg-slate-900/80 text-slate-400 hover:text-white hover:border-slate-700'
                }`}
              >
                <Radio className="h-3.5 w-3.5" />
                LIVE
              </button>
              <button
                type="button"
                onClick={() => setProjectionMode('clear')}
                title="Hapus teks saja, animasi background tetap berjalan (Shortcut: C)"
                className={`flex flex-col items-center justify-center gap-0.5 rounded-lg border py-2 text-[10px] font-bold transition cursor-pointer ${
                  liveState.mode === 'clear'
                    ? 'border-sky-500/70 bg-sky-500/20 text-sky-300'
                    : 'border-slate-800 bg-slate-900/80 text-slate-400 hover:text-white hover:border-slate-700'
                }`}
              >
                <EyeOff className="h-3.5 w-3.5" />
                CLEAR
              </button>
              <button
                type="button"
                onClick={() => setProjectionMode('logo')}
                title="Tampilkan layar Selamat Beribadah (Shortcut: L)"
                className={`flex flex-col items-center justify-center gap-0.5 rounded-lg border py-2 text-[10px] font-bold transition cursor-pointer ${
                  liveState.mode === 'logo'
                    ? 'border-amber-500/70 bg-amber-500/20 text-amber-300'
                    : 'border-slate-800 bg-slate-900/80 text-slate-400 hover:text-white hover:border-slate-700'
                }`}
              >
                <Tv className="h-3.5 w-3.5" />
                SAMBUTAN
              </button>
              <button
                type="button"
                onClick={() => setProjectionMode('black')}
                title="Layar Hitam penuh (Shortcut: B)"
                className={`flex flex-col items-center justify-center gap-0.5 rounded-lg border py-2 text-[10px] font-bold transition cursor-pointer ${
                  liveState.mode === 'black'
                    ? 'border-rose-500/70 bg-rose-500/20 text-rose-300'
                    : 'border-slate-800 bg-slate-900/80 text-slate-400 hover:text-white hover:border-slate-700'
                }`}
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                BLACK
              </button>
            </div>
          </div>

          {/* BOTTOM STUDIO DOCK: MOTION BACKGROUNDS & TYPOGRAPHY */}
          <div className="flex-1 min-h-0 flex flex-col">
            <div className="grid grid-cols-2 p-2 gap-1.5 border-b border-slate-800/80 bg-[#0b111d]">
              <button
                type="button"
                onClick={() => setStudioTab('backgrounds')}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition cursor-pointer ${
                  studioTab === 'backgrounds'
                    ? 'bg-slate-800 text-white border border-slate-700/80'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <ImageIcon className="h-3.5 w-3.5 text-amber-400" />
                Background Animasi
              </button>
              <button
                type="button"
                onClick={() => setStudioTab('typography')}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition cursor-pointer ${
                  studioTab === 'typography'
                    ? 'bg-slate-800 text-white border border-slate-700/80'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Sliders className="h-3.5 w-3.5 text-sky-400" />
                Teks &amp; Tampilan
              </button>
            </div>

            {studioTab === 'backgrounds' ? (
              <div className="flex-1 overflow-y-auto p-3 space-y-3.5">
                <div className="grid grid-cols-2 gap-2.5">
                  {BACKGROUND_PRESETS.map((preset) => {
                    const active = liveState.backgroundId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setBackground(preset.id)}
                        className={`group relative overflow-hidden rounded-xl border text-left transition cursor-pointer ${
                          active
                            ? 'border-amber-400 ring-2 ring-amber-400/35'
                            : 'border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        <div
                          className="h-16 w-full relative"
                          style={{ background: preset.previewGradient }}
                        >
                          <span className="absolute top-1.5 left-1.5 rounded bg-black/55 px-1.5 py-0.5 text-[9px] font-semibold text-white/90 backdrop-blur-sm">
                            {preset.mood}
                          </span>
                          {active && (
                            <span className="absolute top-1.5 right-1.5 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-amber-400 text-slate-950">
                              <Check className="h-3 w-3 stroke-[3]" />
                            </span>
                          )}
                        </div>
                        <div className="bg-slate-900/95 px-2.5 py-1.5">
                          <p className="text-[11px] font-semibold text-slate-100 truncate">
                            {preset.name}
                          </p>
                          <p className="text-[10px] text-slate-400 truncate">{preset.subtitle}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Custom Image / Video Background */}
                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-200">
                      Background Custom (Gambar / Video)
                    </span>
                    <button
                      type="button"
                      onClick={() => bgUploadInputRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded-md bg-slate-800 border border-slate-700 px-2 py-1 text-[10px] font-semibold text-amber-300 hover:bg-slate-700 transition cursor-pointer"
                    >
                      <Upload className="h-3 w-3" />
                      Upload File
                    </button>
                  </div>

                  <form onSubmit={handleApplyCustomUrl} className="space-y-2">
                    <div className="flex gap-1.5">
                      <select
                        value={customBgTypeInput}
                        onChange={(e) => setCustomBgTypeInput(e.target.value as 'image' | 'video')}
                        className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-[11px] text-slate-200 focus:border-amber-500 focus:outline-none"
                      >
                        <option value="image">Gambar</option>
                        <option value="video">Video MP4</option>
                      </select>
                      <input
                        type="url"
                        value={customBgUrlInput}
                        onChange={(e) => setCustomBgUrlInput(e.target.value)}
                        placeholder="https://... (URL gambar/video)"
                        className="flex-1 min-w-0 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full rounded-lg bg-slate-800 hover:bg-slate-700 py-1.5 text-[11px] font-semibold text-slate-200 transition cursor-pointer"
                    >
                      Terapkan URL Background
                    </button>
                  </form>
                </div>
              </div>
            ) : (
              /* TYPOGRAPHY & DISPLAY SETTINGS TAB */
              <div className="flex-1 overflow-y-auto p-3.5 space-y-4 text-xs">
                {/* Font Family */}
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1.5">
                    Jenis Huruf (Font)
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: 'sans', label: 'Modern Sans' },
                        { id: 'serif', label: 'Classic Serif' },
                        { id: 'display', label: 'Bold Worship' },
                        { id: 'clean', label: 'Clean Inter' },
                      ] as { id: FontFamilyOption; label: string }[]
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => updateTypography({ fontFamily: f.id })}
                        className={`rounded-lg border py-1.5 px-2 text-xs font-medium transition cursor-pointer ${
                          liveState.typography.fontFamily === f.id
                            ? 'border-amber-500/70 bg-amber-500/15 text-amber-300'
                            : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Font Size Slider */}
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="font-semibold text-slate-400">Ukuran Lirik</span>
                    <span className="font-mono text-amber-300">
                      {Math.round(liveState.typography.fontSize * 12)}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={3.0}
                    max={7.2}
                    step={0.2}
                    value={liveState.typography.fontSize}
                    onChange={(e) => updateTypography({ fontSize: parseFloat(e.target.value) })}
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                </div>

                {/* Background Darkness / Contrast Scrim */}
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="font-semibold text-slate-400">Gelapkan Background (Kontras)</span>
                    <span className="font-mono text-amber-300">
                      {Math.round(liveState.typography.overlayOpacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={0.82}
                    step={0.04}
                    value={liveState.typography.overlayOpacity}
                    onChange={(e) =>
                      updateTypography({ overlayOpacity: parseFloat(e.target.value) })
                    }
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                </div>

                {/* Alignment & Case */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Perataan Teks
                    </label>
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        onClick={() => updateTypography({ textAlign: 'center' })}
                        className={`flex items-center justify-center rounded-lg border py-1.5 transition cursor-pointer ${
                          liveState.typography.textAlign === 'center'
                            ? 'border-amber-500/70 bg-amber-500/15 text-amber-300'
                            : 'border-slate-800 bg-slate-900 text-slate-400'
                        }`}
                      >
                        <AlignCenter className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateTypography({ textAlign: 'left' })}
                        className={`flex items-center justify-center rounded-lg border py-1.5 transition cursor-pointer ${
                          liveState.typography.textAlign === 'left'
                            ? 'border-amber-500/70 bg-amber-500/15 text-amber-300'
                            : 'border-slate-800 bg-slate-900 text-slate-400'
                        }`}
                      >
                        <AlignLeft className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Transisi Slide
                    </label>
                    <select
                      value={liveState.typography.transition}
                      onChange={(e) =>
                        updateTypography({ transition: e.target.value as TransitionOption })
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-amber-500 focus:outline-none"
                    >
                      <option value="fade">Fade Halus</option>
                      <option value="slide">Slide Naik</option>
                      <option value="zoom">Zoom Halus</option>
                      <option value="none">Tanpa Animasi</option>
                    </select>
                  </div>
                </div>

                {/* Shadow Style */}
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Efek Bayangan / Garis Tepi Lirik
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'soft', label: 'Lembut' },
                        { id: 'strong', label: 'Tegas' },
                        { id: 'outline', label: 'Outline' },
                      ] as { id: TextShadowOption; label: string }[]
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => updateTypography({ textShadow: s.id })}
                        className={`rounded-lg border py-1.5 text-[11px] font-medium transition cursor-pointer ${
                          liveState.typography.textShadow === s.id
                            ? 'border-amber-500/70 bg-amber-500/15 text-amber-300'
                            : 'border-slate-800 bg-slate-900 text-slate-400'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Toggles */}
                <div className="space-y-2 pt-1">
                  <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 cursor-pointer">
                    <span className="text-slate-300">HURUF BESAR SEMUA (ALL CAPS)</span>
                    <input
                      type="checkbox"
                      checked={liveState.typography.uppercase}
                      onChange={(e) => updateTypography({ uppercase: e.target.checked })}
                      className="accent-amber-400 h-4 w-4 cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 cursor-pointer">
                    <span className="text-slate-300">Tampilkan Judul Lagu di Pojok</span>
                    <input
                      type="checkbox"
                      checked={liveState.typography.showSongMeta}
                      onChange={(e) => updateTypography({ showSongMeta: e.target.checked })}
                      className="accent-amber-400 h-4 w-4 cursor-pointer"
                    />
                  </label>
                </div>

                {/* Welcome / Logo Screen Text */}
                <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3 space-y-2">
                  <span className="block text-[11px] font-semibold text-amber-300">
                    Teks Layar Sambutan (Mode Logo)
                  </span>
                  <input
                    type="text"
                    value={liveState.typography.churchName}
                    onChange={(e) => updateTypography({ churchName: e.target.value })}
                    placeholder="Selamat Beribadah"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:border-amber-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={liveState.typography.welcomeMessage}
                    onChange={(e) => updateTypography({ welcomeMessage: e.target.value })}
                    placeholder="Tuhan Yesus Memberkati"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* SINGLE-SCREEN CLEAN FULLSCREEN OVERLAY */}
      {singleScreenFullscreen && (
        <div className="fixed inset-0 z-50 bg-black">
          <SlideCanvas state={liveState} className="h-full w-full" />
          <button
            type="button"
            onClick={toggleSingleScreenFullscreen}
            title="Keluar Fullscreen (Esc)"
            className="fixed top-4 right-4 z-50 opacity-0 hover:opacity-100 focus:opacity-100 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/65 px-3 py-1.5 text-xs text-white backdrop-blur-md transition cursor-pointer"
          >
            <Minimize2 className="h-3.5 w-3.5" />
            Keluar (Esc)
          </button>
        </div>
      )}

      {/* SONG EDITOR MODAL */}
      {editingSong !== undefined && (
        <SongEditorModal
          song={editingSong}
          referenceUrl={editingReferenceUrl}
          onSave={handleSaveSong}
          onClose={() => {
            setEditingSong(undefined);
            setEditingReferenceUrl(undefined);
          }}
        />
      )}

      {/* PROJECTOR SETUP GUIDE MODAL */}
      {showGuide && (
        <ProjectorGuideModal
          onClose={() => setShowGuide(false)}
          onOpenProjector={openProjectorWindow}
        />
      )}

      {/* TOAST NOTIFICATION */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl border border-amber-500/40 bg-[#101827]/95 px-4 py-2.5 text-xs font-medium text-amber-100 shadow-2xl backdrop-blur-md animate-fade-in">
          {toast}
        </div>
      )}
    </div>
  );
};
