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
  Download,
  Upload,
  Check,
  Loader2,
  Image as ImageIcon,
  Radio,
  BookmarkPlus,
  AlignCenter,
  AlignLeft,
  X,
  Play,
  Pause,
  Youtube,
  Library,
  ExternalLink,
  Cloud,
  CloudDownload,
  Sun,
  Moon,
  Sparkles,
  RotateCcw,
  BookMarked,
  Megaphone,
  Film,
  Presentation,
  Volume2,
  VolumeX,
  Mail,
  Timer,
  Columns2,
  Music,
} from 'lucide-react';
import {
  BIBLE_BOOKS,
  BIBLE_TRANSLATIONS,
  BibleBook,
  BibleTestament,
  BibleTranslationId,
  getBibleBookById,
  parseBibleReference,
} from '@/data/bibleBooks';
import {
  BibleSearchHit,
  BibleVerse,
  fetchBibleChapter,
  searchBibleVerses,
} from '@/lib/bibleApi';
import {
  CATEGORY_LABELS,
  CatalogSongEntry,
  ExtraHymnJson,
  WORSHIP_CATALOG,
  WorshipCategory,
  buildExtraCatalogEntries,
  getCatalogLyricHooks,
} from '@/data/worshipCatalog';
import {
  AnnouncementSlide,
  BACKGROUND_PRESETS,
  BackgroundPresetId,
  DEFAULT_PROJECTION_STATE,
  DEFAULT_TYPOGRAPHY,
  FONT_PRESETS,
  FontFamilyOption,
  LiveProjectionState,
  MediaItem,
  OnlineSongResult,
  PptDeck,
  ProjectionMode,
  Song,
  TextShadowOption,
  TransitionOption,
  TypographySettings,
  YouTubeMediaItem,
  extractYouTubeId,
} from '@/types/worship';
import {
  getSectionAccentBorder,
  getSectionBadgeClasses,
  parseLyricsToSlides,
} from '@/lib/lyricsParser';
import {
  KidungFragmentResult,
  fetchKidungLyrics,
  fetchLrcLibById,
  searchKidungByLyricFragment,
  searchOnlineLyrics,
} from '@/lib/lyricsApi';
import {
  extractMatchingSnippet,
  highlightSnippetParts,
  matchLyricFragment,
} from '@/lib/lyricSearch';
import {
  createSyncChannel,
  loadLiveStateFromStorage,
  saveLiveStateToStorage,
  SyncMessage,
} from '@/lib/syncChannel';
import {
  loadAnnouncements,
  loadOnlineLyricsCache,
  loadScheduleIds,
  loadSongs,
  loadTypographySettings,
  loadYouTubeList,
  recoverSongsFromIdb,
  rememberOnlineSongInCache,
  saveAnnouncements,
  saveScheduleIds,
  saveSongs,
  saveTypographySettings,
  saveYouTubeList,
} from '@/lib/storage';
import type { User } from '@supabase/supabase-js';
import { SlideCanvas } from '@/components/SlideCanvas';
import { SongEditorModal } from '@/components/SongEditorModal';
import { CloudSyncModal } from '@/components/CloudSyncModal';
import { EasyWorshipImportModal } from '@/components/EasyWorshipImportModal';
import { WorshellLogo } from '@/components/WorshellLogo';
import { compressImageBlobToDataUrl, parsePptxFile } from '@/lib/pptxParser';
import { parseEasyWorshipFiles } from '@/lib/easyWorshipParser';
import {
  checkIsCloudAdmin,
  fetchCentralSongs,
  fetchUserWorkspace,
  getSupabaseClient,
  publishSongToCentral,
  saveUserWorkspace,
} from '@/lib/supabaseCloud';

const THEME_STORAGE_KEY = 'worshell-theme-v1';
const CHURCH_LABEL_STORAGE_KEY = 'worshell-church-label-v1';

function mergeSongLists(localSongs: Song[], incomingSongs: Song[]): Song[] {
  const byId = new Map<string, Song>();
  for (const s of localSongs) {
    byId.set(s.id, s);
  }
  for (const incoming of incomingSongs) {
    const existing = byId.get(incoming.id);
    if (!existing) {
      byId.set(incoming.id, incoming);
    } else if ((incoming.updatedAt || 0) >= (existing.updatedAt || 0)) {
      byId.set(incoming.id, incoming);
    }
  }
  return Array.from(byId.values());
}

const GoogleLyricSnippet: React.FC<{ snippet: string; query: string }> = ({
  snippet,
  query,
}) => {
  const parts = highlightSnippetParts(snippet, query);
  return (
    <p className="mt-1 text-[11px] leading-snug text-slate-500 dark:text-neutral-400 line-clamp-2">
      &hellip;
      {parts.map((part, i) =>
        part.matched ? (
          <strong key={i} className="font-bold text-slate-900 dark:text-white">
            {part.text}
          </strong>
        ) : (
          <React.Fragment key={i}>{part.text}</React.Fragment>
        )
      )}
      &hellip;
    </p>
  );
};

interface ScreenDetailed extends Screen {
  availLeft: number;
  availTop: number;
  left: number;
  top: number;
  isPrimary: boolean;
  isInternal?: boolean;
  label?: string;
}

interface ScreenDetails {
  screens: ScreenDetailed[];
  currentScreen: ScreenDetailed;
}

type MultiScreenWindow = Window & {
  getScreenDetails?: () => Promise<ScreenDetails>;
};

type ExtendedScreen = Screen & {
  isExtended?: boolean;
};

export const OperatorConsole: React.FC = () => {
  // Theme (Dark / Light mode for Multimedia comfort)
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  // Core Data
  const [songs, setSongs] = useState<Song[]>([]);
  const [onlineCacheSongs, setOnlineCacheSongs] = useState<Song[]>([]);
  const [extraCatalog, setExtraCatalog] = useState<CatalogSongEntry[]>([]);
  const [extraSnippets, setExtraSnippets] = useState<Record<string, string>>({});
  const [scheduleIds, setScheduleIds] = useState<string[]>([]);
  const [selectedSong, setSelectedSong] = useState<Song | null>(null);
  const [hydrated, setHydrated] = useState(false);

  // Live Projection State (synced to /projector on Monitor 2)
  const [liveState, setLiveState] = useState<LiveProjectionState>(DEFAULT_PROJECTION_STATE);
  const [liveSongRef, setLiveSongRef] = useState<Song | null>(null);
  const [projectorConnected, setProjectorConnected] = useState(false);
  const [desktopDisplayCount, setDesktopDisplayCount] = useState<number>(1);
  const [isDesktopApp, setIsDesktopApp] = useState<boolean>(false);

  // Unified Songs/Daftar, Bible, Media/PPT/YouTube & Schedule tabs
  const [leftTab, setLeftTab] = useState<'songs' | 'bible' | 'media' | 'schedule'>('songs');
  const [centerView, setCenterView] = useState<'song' | 'bible' | 'ppt' | 'youtube'>('song');
  const [searchQuery, setSearchQuery] = useState('');

  // Uploaded PPT (.pptx), Media (Image / Video) & YouTube Player State
  const [mediaSubTab, setMediaSubTab] = useState<'youtube' | 'files'>('youtube');
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [pptDecks, setPptDecks] = useState<PptDeck[]>([]);
  const [selectedPptId, setSelectedPptId] = useState<string | null>(null);
  const [youtubeItems, setYoutubeItems] = useState<YouTubeMediaItem[]>([]);
  const [selectedYoutubeId, setSelectedYoutubeId] = useState<string | null>(null);
  const [youtubeUrlInput, setYoutubeUrlInput] = useState('');
  const [loadingYoutube, setLoadingYoutube] = useState(false);
  const [youtubeSearchResults, setYoutubeSearchResults] = useState<
    { videoId: string; title: string; channel: string; duration: string }[]
  >([]);
  const [youtubeSearchError, setYoutubeSearchError] = useState('');
  const [youtubeStartInput, setYoutubeStartInput] = useState('');
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [parsingMedia, setParsingMedia] = useState(false);

  // Bible (Alkitab 66 Kitab) State
  const [bibleTranslation, setBibleTranslation] = useState<BibleTranslationId>('TB');
  const [bibleTestamentFilter, setBibleTestamentFilter] = useState<'all' | BibleTestament>('all');
  const [bibleBook, setBibleBook] = useState<BibleBook>(BIBLE_BOOKS[42]); // Default: Yohanes
  const [bibleChapter, setBibleChapter] = useState<number>(3); // Default: Pasal 3
  const [bibleVerses, setBibleVerses] = useState<BibleVerse[]>([]);
  const [bibleLoading, setBibleLoading] = useState<boolean>(false);
  const [bibleError, setBibleError] = useState<string>('');
  const [versesPerSlide, setVersesPerSlide] = useState<1 | 2 | 3>(1);
  const [bibleQuery, setBibleQuery] = useState<string>('');
  const [bibleSearchHits, setBibleSearchHits] = useState<BibleSearchHit[]>([]);
  const [bibleSearching, setBibleSearching] = useState<boolean>(false);
  const [highlightedVerse, setHighlightedVerse] = useState<number | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'saved' | WorshipCategory>('all');
  const [catalogLimit, setCatalogLimit] = useState(80);
  const [loadingCatalogId, setLoadingCatalogId] = useState<string | null>(null);
  const [editingReferenceUrl, setEditingReferenceUrl] = useState<string | undefined>(undefined);
  const [onlineResults, setOnlineResults] = useState<OnlineSongResult[]>([]);
  const [kidungFragmentResults, setKidungFragmentResults] = useState<KidungFragmentResult[]>([]);
  const [onlineLoading, setOnlineLoading] = useState(false);
  const [onlineError, setOnlineError] = useState('');
  const [hasSearchedOnline, setHasSearchedOnline] = useState(false);
  const [altVersions, setAltVersions] = useState<OnlineSongResult[]>([]);
  const [altVersionIdx, setAltVersionIdx] = useState(0);

  // Right Studio Tabs, Custom BG & Pengumuman (Warta Jemaat / Persembahan)
  const [studioTab, setStudioTab] = useState<'backgrounds' | 'typography' | 'announcements' | 'countdown'>('backgrounds');
  const [previewDrawerTab, setPreviewDrawerTab] = useState<
    'none' | 'backgrounds' | 'typography' | 'announcements' | 'countdown'
  >('none');
  const [showPreviewPane, setShowPreviewPane] = useState<boolean>(true);
  const showPreviewPaneRef = useRef<boolean>(true);
  const [songSearchOpen, setSongSearchOpen] = useState<boolean>(false);
  const songSearchWrapRef = useRef<HTMLDivElement | null>(null);
  const [previewState, setPreviewState] = useState<LiveProjectionState | null>(null);
  const previewStateRef = useRef<LiveProjectionState | null>(null);
  const [countdownMinutes, setCountdownMinutes] = useState<number>(5);
  const [countdownTitle, setCountdownTitle] = useState<string>('IBADAH SEGERA DIMULAI');
  const [countdownSubtitle, setCountdownSubtitle] = useState<string>(
    'Selamat Datang • Tuhan Yesus Memberkati'
  );
  const [openTopMenu, setOpenTopMenu] = useState<
    'file' | 'schedule' | 'songs' | 'live' | 'settings' | null
  >(null);
  const topMenuRef = useRef<HTMLDivElement | null>(null);
  const topMenuCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [announcements, setAnnouncements] = useState<AnnouncementSlide[]>([]);
  const [editingAnnId, setEditingAnnId] = useState<string | null>(null);
  const [customBgUrlInput, setCustomBgUrlInput] = useState('');
  const [customBgTypeInput, setCustomBgTypeInput] = useState<'image' | 'video'>('image');

  // Modals & Single-Screen Fullscreen
  const [editingSong, setEditingSong] = useState<Song | null | undefined>(undefined);
  const [easyWorshipModalOpen, setEasyWorshipModalOpen] = useState(false);
  const [singleScreenFullscreen, setSingleScreenFullscreen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Supabase Cloud Sync & Central Song Catalog
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [isCloudAdmin, setIsCloudAdmin] = useState(false);
  const [cloudModalOpen, setCloudModalOpen] = useState(false);
  const [churchLabel, setChurchLabel] = useState('Gereja Saya');
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [centralSongCount, setCentralSongCount] = useState(0);
  const [publishingCentral, setPublishingCentral] = useState(false);

  // Refs
  const channelRef = useRef<BroadcastChannel | null>(null);
  const projectorWindowRef = useRef<Window | null>(null);
  const liveStateRef = useRef<LiveProjectionState>(liveState);
  const lockedTypographyRef = useRef<TypographySettings>(DEFAULT_TYPOGRAPHY);
  const lastHeartbeatRef = useRef<number>(0);
  const cloudInitialPullDoneRef = useRef<boolean>(false);
  const cloudPullInFlightRef = useRef<boolean>(false);
  const cloudAutoSavePausedRef = useRef<boolean>(false);
  const cloudBootstrappedRef = useRef<boolean>(false);
  const cloudUserRef = useRef<User | null>(null);
  const lastCloudSyncHashRef = useRef<string>('');
  const cloudStateSnapshotRef = useRef({
    churchLabel: 'Gereja Saya',
    songs: [] as Song[],
    scheduleIds: [] as string[],
    announcements: [] as AnnouncementSlide[],
    youtubeItems: [] as YouTubeMediaItem[],
  });
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const bgUploadInputRef = useRef<HTMLInputElement | null>(null);
  const mediaUploadInputRef = useRef<HTMLInputElement | null>(null);
  const mediaBlobsRef = useRef<Map<string, Blob>>(new Map());
  const dragCounterRef = useRef<number>(0);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    liveStateRef.current = liveState;
  }, [liveState]);

  const applyTheme = useCallback((nextTheme: 'dark' | 'light') => {
    setTheme(nextTheme);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', nextTheme === 'dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      // Ignore
    }
  }, []);

  const toggleTheme = useCallback(() => {
    applyTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, applyTheme]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2800);
  }, []);

  const broadcastLiveState = useCallback((nextState: LiveProjectionState) => {
    const enforcedState: LiveProjectionState = {
      ...nextState,
      typography: nextState.typography
        ? { ...nextState.typography }
        : { ...lockedTypographyRef.current },
    };
    setLiveState(enforcedState);
    liveStateRef.current = enforcedState;
    saveLiveStateToStorage(enforcedState);
    const message: SyncMessage = {
      type: 'STATE_UPDATE',
      payload: enforcedState,
    };
    channelRef.current?.postMessage(message);
    try {
      window.worshellDesktop?.sendStateToProjector(enforcedState);
    } catch {
      // Ignore desktop IPC errors
    }
    try {
      if (projectorWindowRef.current && !projectorWindowRef.current.closed) {
        projectorWindowRef.current.postMessage(message, window.location.origin);
      }
    } catch {
      // Ignore cross-window messaging errors
    }
  }, []);

  const stageOrBroadcast = useCallback(
    (candidateState: LiveProjectionState, forceLive = false) => {
      const basePreview = previewStateRef.current ?? liveStateRef.current;
      const normalized: LiveProjectionState = {
        ...candidateState,
        backgroundId: candidateState.backgroundId ?? basePreview.backgroundId,
        customBackgroundUrl:
          candidateState.customBackgroundUrl !== undefined
            ? candidateState.customBackgroundUrl
            : basePreview.customBackgroundUrl,
        customBackgroundType:
          candidateState.customBackgroundType !== undefined
            ? candidateState.customBackgroundType
            : basePreview.customBackgroundType,
        typography: { ...basePreview.typography },
        mode: forceLive ? candidateState.mode : 'live',
        updatedAt: Date.now(),
      };
      setPreviewState(normalized);
      previewStateRef.current = normalized;

      // True EasyWorship/VanoWorship separation: single-clicking songs/slides/media/scripture ONLY updates PREVIEW
      // while Preview pane is open. When Preview pane is hidden ("Sembunyikan Pratinjau"), single-click goes straight to Live!
      if (forceLive || !showPreviewPaneRef.current) {
        broadcastLiveState(normalized);
      }
    },
    [broadcastLiveState]
  );

  const toggleShowPreviewPane = useCallback(() => {
    setShowPreviewPane((prev) => {
      const next = !prev;
      showPreviewPaneRef.current = next;
      try {
        localStorage.setItem('worshell_show_preview_v1', next ? '1' : '0');
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  const togglePreviewDrawer = useCallback(
    (tab: 'backgrounds' | 'typography' | 'announcements' | 'countdown') => {
      setStudioTab(tab);
      setPreviewDrawerTab((prev) => (prev === tab ? 'none' : tab));
    },
    []
  );

  useEffect(() => {
    if (!songSearchOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (songSearchWrapRef.current && !songSearchWrapRef.current.contains(e.target as Node)) {
        setSongSearchOpen(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    return () => window.removeEventListener('mousedown', onPointerDown);
  }, [songSearchOpen]);

  useEffect(() => {
    if (liveState.contentType !== 'song') return;
    requestAnimationFrame(() => {
      document
        .getElementById(`live-slide-${liveState.slideIndex}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }, [liveState.contentType, liveState.songId, liveState.slideIndex]);

  const goLiveFromPreview = useCallback(() => {
    const staged = previewStateRef.current;
    if (!staged) return;
    let nextToGoLive: LiveProjectionState = {
      ...staged,
      mode: 'live',
      typography: { ...staged.typography },
      updatedAt: Date.now(),
    };
    if (staged.contentType === 'countdown') {
      const dur = Math.max(10, staged.countdownDurationSec ?? countdownMinutes * 60);
      nextToGoLive = {
        ...nextToGoLive,
        countdownDurationSec: dur,
        countdownPaused: false,
        countdownTargetAt: Date.now() + dur * 1000,
      };
    }
    if (staged.contentType === 'song' && staged.songId) {
      const matched = songs.find((s) => s.id === staged.songId);
      if (matched) setLiveSongRef(matched);
    }
    setPreviewState(nextToGoLive);
    previewStateRef.current = nextToGoLive;
    broadcastLiveState(nextToGoLive);
    showToast(
      nextToGoLive.songTitle
        ? `Go Live: "${nextToGoLive.songTitle}" sedang tayang di proyektor`
        : 'Go Live ke Proyektor!'
    );
  }, [broadcastLiveState, countdownMinutes, showToast, songs]);

  const buildCountdownState = useCallback(
    (durationSec: number, startImmediately: boolean): LiveProjectionState => {
      const safeDur = Math.max(10, Math.round(durationSec));
      const cleanTitle = countdownTitle.trim() || 'IBADAH SEGERA DIMULAI';
      const cleanSub = countdownSubtitle.trim();
      const base = previewStateRef.current ?? liveStateRef.current;
      return {
        ...base,
        contentType: 'countdown',
        countdownDurationSec: safeDur,
        countdownPaused: !startImmediately,
        countdownTargetAt: startImmediately ? Date.now() + safeDur * 1000 : undefined,
        countdownTitle: cleanTitle,
        countdownSubtitle: cleanSub || undefined,
        scriptureReference: undefined,
        announcementTitle: undefined,
        announcementFooter: undefined,
        announcementImageUrl: undefined,
        mediaId: undefined,
        mediaUrl: undefined,
        mediaType: undefined,
        youtubeVideoId: undefined,
        pptTitle: undefined,
        pptImageUrl: undefined,
        songId: `countdown:${safeDur}`,
        songTitle: `Countdown ${Math.round(safeDur / 60)} Menit`,
        songArtist: cleanTitle,
        slideIndex: 0,
        slideLabel: 'Countdown',
        slideLines: [],
        totalSlides: 1,
        mode: 'live',
        updatedAt: Date.now(),
      };
    },
    [countdownTitle, countdownSubtitle]
  );

  const stageCountdown = useCallback(
    (minutes?: number) => {
      const mins = Math.max(1, Math.min(180, minutes ?? countdownMinutes));
      setCountdownMinutes(mins);
      const next = buildCountdownState(mins * 60, false);
      setPreviewState(next);
      previewStateRef.current = next;
      showToast(`Countdown ${mins} menit siap di Preview — klik Go Live untuk memulai!`);
    },
    [countdownMinutes, buildCountdownState, showToast]
  );

  const startCountdownLive = useCallback(
    (minutes?: number) => {
      const mins = Math.max(1, Math.min(180, minutes ?? countdownMinutes));
      setCountdownMinutes(mins);
      const liveNext = buildCountdownState(mins * 60, true);
      setPreviewState(liveNext);
      previewStateRef.current = liveNext;
      broadcastLiveState(liveNext);
      showToast(`Countdown ${mins} menit dimulai di proyektor!`);
    },
    [countdownMinutes, buildCountdownState, broadcastLiveState, showToast]
  );

  const togglePauseLiveCountdown = useCallback(() => {
    const cur = liveStateRef.current;
    if (cur.contentType !== 'countdown') return;
    if (cur.countdownPaused) {
      const rem = Math.max(1, cur.countdownDurationSec ?? countdownMinutes * 60);
      const resumed: LiveProjectionState = {
        ...cur,
        countdownPaused: false,
        countdownTargetAt: Date.now() + rem * 1000,
        mode: 'live',
        updatedAt: Date.now(),
      };
      setPreviewState(resumed);
      previewStateRef.current = resumed;
      broadcastLiveState(resumed);
      showToast('Countdown dilanjutkan');
    } else {
      const rem = cur.countdownTargetAt
        ? Math.max(0, Math.ceil((cur.countdownTargetAt - Date.now()) / 1000))
        : cur.countdownDurationSec ?? 0;
      const paused: LiveProjectionState = {
        ...cur,
        countdownPaused: true,
        countdownDurationSec: rem,
        countdownTargetAt: undefined,
        updatedAt: Date.now(),
      };
      setPreviewState(paused);
      previewStateRef.current = paused;
      broadcastLiveState(paused);
      showToast('Countdown dijeda');
    }
  }, [broadcastLiveState, countdownMinutes, showToast]);

  // Hydration + Theme + BroadcastChannel
  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
      if (savedTheme === 'light' || savedTheme === 'dark') {
        applyTheme(savedTheme);
      }
      const savedPreviewPane = localStorage.getItem('worshell_show_preview_v1');
      if (savedPreviewPane === '0') {
        setShowPreviewPane(false);
        showPreviewPaneRef.current = false;
      }
    } catch {
      // Default dark + preview visible
    }

    const initialSongs = loadSongs();
    const initialSchedule = loadScheduleIds();
    const initialTypography = loadTypographySettings();
    const initialAnnouncements = loadAnnouncements();
    const initialYouTube = loadYouTubeList();
    const storedLive = loadLiveStateFromStorage();

    setSongs(initialSongs);
    setAnnouncements(initialAnnouncements);
    setYoutubeItems(initialYouTube);
    if (initialYouTube.length > 0) {
      setSelectedYoutubeId(initialYouTube[0].id);
    }
    setOnlineCacheSongs(loadOnlineLyricsCache());
    setScheduleIds(initialSchedule);
    if (initialSongs.length > 0) {
      setSelectedSong(initialSongs[0]);
    }

    // Lazily load extra hymnbooks + verified Protestant catalog + Google-style lyric excerpt snippets
    fetch('/hymn-catalog-extra.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((json: ExtraHymnJson | null) => {
        if (json) {
          setExtraCatalog(buildExtraCatalogEntries(json));
          if (json.SNIPPETS) {
            setExtraSnippets(json.SNIPPETS);
          }
        }
      })
      .catch(() => {
        // Optional extra catalog
      });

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

    const lockedTypo: TypographySettings = {
      ...DEFAULT_TYPOGRAPHY,
      ...initialTypography,
    };
    lockedTypographyRef.current = lockedTypo;

    let mergedLive: LiveProjectionState = {
      ...storedLive,
      typography: lockedTypo,
    };

    // On first visit (no active slide yet), immediately start alive with Slide 1 of the first song ready to project
    if (mergedLive.slideLines.length === 0 && initialSongs.length > 0) {
      const firstSong = initialSongs[0];
      const firstSlides = parseLyricsToSlides(firstSong.rawLyrics);
      if (firstSlides.length > 0) {
        mergedLive = {
          ...mergedLive,
          contentType: 'song',
          songId: firstSong.id,
          songTitle: firstSong.title,
          songArtist: firstSong.artist,
          slideIndex: 0,
          slideLabel: firstSlides[0].label,
          slideLines: firstSlides[0].lines,
          totalSlides: firstSlides.length,
          mode: 'live',
          updatedAt: Date.now(),
        };
        setLiveSongRef(firstSong);
      }
    }

    setLiveState(mergedLive);
    liveStateRef.current = mergedLive;
    saveLiveStateToStorage(mergedLive);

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
          const activeMediaId = liveStateRef.current.mediaId;
          if (activeMediaId) {
            const blob = mediaBlobsRef.current.get(activeMediaId);
            if (blob) {
              channel.postMessage({
                type: 'MEDIA_BLOB',
                mediaId: activeMediaId,
                blob,
              } satisfies SyncMessage);
            }
          }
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

    const desktop = typeof window !== 'undefined' ? window.worshellDesktop : undefined;
    let unsubDisplays: (() => void) | undefined;
    let unsubProjStatus: (() => void) | undefined;
    if (desktop?.isDesktop) {
      setIsDesktopApp(true);
      desktop.sendStateToProjector(mergedLive);
      void desktop.getDisplays().then((snap) => {
        setDesktopDisplayCount(snap.count);
      });
      void desktop.getProjectorStatus().then((st) => {
        if (st.connected) {
          lastHeartbeatRef.current = Date.now();
          setProjectorConnected(true);
        }
      });
      unsubDisplays = desktop.onDisplaysChanged((snap) => {
        setDesktopDisplayCount(snap.count);
      });
      unsubProjStatus = desktop.onProjectorStatusChanged((st) => {
        setProjectorConnected(st.connected);
        if (st.connected) {
          lastHeartbeatRef.current = Date.now();
          desktop.sendStateToProjector(liveStateRef.current);
        } else {
          lastHeartbeatRef.current = 0;
        }
      });
    }

    const watchdog = setInterval(() => {
      if (
        !window.worshellDesktop?.isDesktop &&
        lastHeartbeatRef.current > 0 &&
        Date.now() - lastHeartbeatRef.current > 7000
      ) {
        setProjectorConnected(false);
      }
    }, 3000);

    return () => {
      clearInterval(watchdog);
      unsubDisplays?.();
      unsubProjStatus?.();
      channel?.close();
    };
  }, [applyTheme]);

  // Keep latest local data accessible to cloud sync callbacks without stale closures
  useEffect(() => {
    cloudUserRef.current = cloudUser;
  }, [cloudUser]);

  useEffect(() => {
    cloudStateSnapshotRef.current = {
      churchLabel,
      songs,
      scheduleIds,
      announcements,
      youtubeItems,
    };
  }, [churchLabel, songs, scheduleIds, announcements, youtubeItems]);

  const setCloudUserStable = useCallback((nextUser: User | null) => {
    cloudUserRef.current = nextUser;
    setCloudUser((prev) => {
      if (prev?.id === nextUser?.id && prev?.email === nextUser?.email) {
        return prev;
      }
      return nextUser;
    });
  }, []);

  const handleChurchLabelChange = useCallback((label: string) => {
    setChurchLabel(label);
    try {
      localStorage.setItem(CHURCH_LABEL_STORAGE_KEY, label);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleRefreshCentral = useCallback(
    async (silent = false) => {
      const centralSongs = await fetchCentralSongs();
      setCentralSongCount(centralSongs.length);
      if (centralSongs.length > 0) {
        setSongs((prev) => {
          const merged = mergeSongLists(prev, centralSongs);
          saveSongs(merged);
          return merged;
        });
      }
      if (!silent) {
        showToast(
          centralSongs.length > 0
            ? `Katalog pusat diperbarui (${centralSongs.length} lagu cloud)`
            : 'Katalog pusat aktif (belum ada lagu cloud tambahan)'
        );
      }
    },
    [showToast]
  );

  const handlePushToCloud = useCallback(
    async (targetUser?: User | null, silent = false) => {
      const activeUser = targetUser ?? cloudUserRef.current;
      if (!activeUser) return;
      setSyncStatus('syncing');
      const snap = cloudStateSnapshotRef.current;
      const customSongs = snap.songs.filter((s) => s.source === 'custom');
      const payload = {
        church_label: snap.churchLabel.trim() || 'Gereja Saya',
        custom_songs: customSongs,
        schedule_ids: snap.scheduleIds,
        announcements: snap.announcements,
        youtube_items: snap.youtubeItems,
        typography: lockedTypographyRef.current,
      };
      const payloadHash = JSON.stringify(payload);
      const res = await saveUserWorkspace(activeUser.id, payload);
      if (res.ok) {
        lastCloudSyncHashRef.current = payloadHash;
        setSyncStatus('synced');
        setLastSyncedAt(Date.now());
        if (!silent) {
          showToast('Data gereja berhasil disimpan ke Cloud');
        }
      } else {
        setSyncStatus('error');
        if (!silent) {
          showToast(res.error || 'Gagal menyimpan ke Cloud (offline)');
        }
      }
    },
    [showToast]
  );

  const handlePullFromCloud = useCallback(
    async (targetUser?: User | null, silent = false) => {
      const activeUser = targetUser ?? cloudUserRef.current;
      if (!activeUser) return;
      setSyncStatus('syncing');
      const cloudData = await fetchUserWorkspace(activeUser.id);

      if (!cloudData) {
        // Brand-new cloud account: push existing local data so it is backed up immediately
        await handlePushToCloud(activeUser, true);
        if (!silent) {
          showToast('Akun Cloud aktif — data lokal Anda sudah dicadangkan!');
        }
        return;
      }

      cloudAutoSavePausedRef.current = true;
      try {
        if (cloudData.church_label) {
          handleChurchLabelChange(cloudData.church_label);
        }
        if (Array.isArray(cloudData.custom_songs) && cloudData.custom_songs.length > 0) {
          setSongs((prev) => {
            const merged = mergeSongLists(prev, cloudData.custom_songs);
            saveSongs(merged);
            return merged;
          });
        }
        if (Array.isArray(cloudData.schedule_ids) && (cloudData.schedule_ids.length > 0 || !silent)) {
          setScheduleIds(cloudData.schedule_ids);
          saveScheduleIds(cloudData.schedule_ids);
        }
        if (
          Array.isArray(cloudData.announcements) &&
          (cloudData.announcements.length > 0 || !silent)
        ) {
          setAnnouncements(cloudData.announcements);
          saveAnnouncements(cloudData.announcements);
        }
        if (
          Array.isArray(cloudData.youtube_items) &&
          (cloudData.youtube_items.length > 0 || !silent)
        ) {
          setYoutubeItems(cloudData.youtube_items);
          saveYouTubeList(cloudData.youtube_items);
        }
        if (cloudData.typography && typeof cloudData.typography === 'object') {
          const mergedTypo: TypographySettings = {
            ...DEFAULT_TYPOGRAPHY,
            ...cloudData.typography,
          };
          lockedTypographyRef.current = mergedTypo;
          saveTypographySettings(mergedTypo);
          broadcastLiveState({
            ...liveStateRef.current,
            typography: mergedTypo,
            updatedAt: Date.now(),
          });
        }

        lastCloudSyncHashRef.current = JSON.stringify({
          church_label: cloudData.church_label || cloudStateSnapshotRef.current.churchLabel || 'Gereja Saya',
          custom_songs: Array.isArray(cloudData.custom_songs) ? cloudData.custom_songs : [],
          schedule_ids: Array.isArray(cloudData.schedule_ids) ? cloudData.schedule_ids : [],
          announcements: Array.isArray(cloudData.announcements) ? cloudData.announcements : [],
          youtube_items: Array.isArray(cloudData.youtube_items) ? cloudData.youtube_items : [],
          typography: lockedTypographyRef.current,
        });
        setSyncStatus('synced');
        setLastSyncedAt(Date.now());
        if (!silent) {
          showToast('Data gereja berhasil diambil dari Cloud');
        }
      } finally {
        setTimeout(() => {
          cloudAutoSavePausedRef.current = false;
        }, 500);
      }
    },
    [broadcastLiveState, handleChurchLabelChange, handlePushToCloud, showToast]
  );

  const handleCloudSignedIn = useCallback(
    async (user: User) => {
      setCloudUserStable(user);
      if (cloudPullInFlightRef.current) return;
      cloudPullInFlightRef.current = true;
      try {
        const admin = await checkIsCloudAdmin(user);
        setIsCloudAdmin(admin);
        await handlePullFromCloud(user, false);
        cloudInitialPullDoneRef.current = true;
      } finally {
        cloudPullInFlightRef.current = false;
      }
    },
    [handlePullFromCloud, setCloudUserStable]
  );

  const handleCloudSignedOut = useCallback(() => {
    setCloudUserStable(null);
    setIsCloudAdmin(false);
    setSyncStatus('idle');
    setLastSyncedAt(null);
    cloudInitialPullDoneRef.current = false;
    lastCloudSyncHashRef.current = '';
    showToast('Keluar dari akun Cloud. Data lokal tetap aman.');
  }, [setCloudUserStable, showToast]);

  const handlePublishSelectedToCentral = useCallback(async () => {
    const activeUser = cloudUserRef.current;
    if (!activeUser || !isCloudAdmin || !selectedSong) return;
    setPublishingCentral(true);
    try {
      const res = await publishSongToCentral(selectedSong, activeUser.id);
      if (res.ok) {
        await handleRefreshCentral(true);
        showToast(`"${selectedSong.title}" diterbitkan ke Katalog Pusat untuk semua gereja!`);
      } else {
        showToast(res.error || 'Gagal menerbitkan lagu ke pusat');
      }
    } finally {
      setPublishingCentral(false);
    }
  }, [handleRefreshCentral, isCloudAdmin, selectedSong, showToast]);

  // Cloud Bootstrapping: runs ONCE after hydration to load central songs & restore Supabase session
  useEffect(() => {
    if (!hydrated || cloudBootstrappedRef.current) return;
    cloudBootstrappedRef.current = true;

    try {
      const savedLabel = localStorage.getItem(CHURCH_LABEL_STORAGE_KEY);
      if (savedLabel && savedLabel.trim()) {
        setChurchLabel(savedLabel);
      }
    } catch {
      // Ignore
    }

    void handleRefreshCentral(true);

    const supabase = getSupabaseClient();
    let active = true;

    void supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      const user = data.session?.user ?? null;
      setCloudUserStable(user);
      if (user && !cloudInitialPullDoneRef.current && !cloudPullInFlightRef.current) {
        cloudPullInFlightRef.current = true;
        try {
          const admin = await checkIsCloudAdmin(user);
          if (!active) return;
          setIsCloudAdmin(admin);
          await handlePullFromCloud(user, true);
          if (!active) return;
          cloudInitialPullDoneRef.current = true;
        } finally {
          cloudPullInFlightRef.current = false;
        }
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      const user = session?.user ?? null;
      if (event === 'SIGNED_OUT' || !user) {
        setCloudUserStable(null);
        setIsCloudAdmin(false);
        setSyncStatus('idle');
        cloudInitialPullDoneRef.current = false;
        cloudPullInFlightRef.current = false;
        lastCloudSyncHashRef.current = '';
      } else if (event === 'SIGNED_IN') {
        setCloudUserStable(user);
        // Clean OAuth tokens from URL bar after returning from Google Sign-In
        if (
          typeof window !== 'undefined' &&
          (window.location.hash.includes('access_token') ||
            window.location.search.includes('code='))
        ) {
          window.history.replaceState(null, '', window.location.pathname);
        }
        if (!cloudInitialPullDoneRef.current && !cloudPullInFlightRef.current) {
          cloudPullInFlightRef.current = true;
          void (async () => {
            try {
              const admin = await checkIsCloudAdmin(user);
              if (!active) return;
              setIsCloudAdmin(admin);
              await handlePullFromCloud(user, true);
              if (!active) return;
              cloudInitialPullDoneRef.current = true;
              showToast(`Masuk ke Worshell Cloud (${user.email})`);
            } finally {
              cloudPullInFlightRef.current = false;
            }
          })();
        }
      } else if (event === 'TOKEN_REFRESHED') {
        setCloudUserStable(user);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [hydrated, handlePullFromCloud, handleRefreshCentral, setCloudUserStable, showToast]);

  // Debounced Auto-Sync to Supabase Cloud ONLY when local workspace actually changes
  const cloudUserId = cloudUser?.id ?? null;
  useEffect(() => {
    if (
      !hydrated ||
      !cloudUserId ||
      !cloudInitialPullDoneRef.current ||
      cloudAutoSavePausedRef.current
    ) {
      return;
    }
    const currentHash = JSON.stringify({
      church_label: churchLabel.trim() || 'Gereja Saya',
      custom_songs: songs.filter((s) => s.source === 'custom'),
      schedule_ids: scheduleIds,
      announcements,
      youtube_items: youtubeItems,
      typography: liveState.typography,
    });
    if (currentHash === lastCloudSyncHashRef.current) {
      return;
    }
    const timer = setTimeout(() => {
      void handlePushToCloud(cloudUserRef.current, true);
    }, 2500);
    return () => clearTimeout(timer);
  }, [
    hydrated,
    cloudUserId,
    songs,
    scheduleIds,
    announcements,
    youtubeItems,
    liveState.typography,
    churchLabel,
    handlePushToCloud,
  ]);

  // Debounced Online Lyrics & Kidung.co Full-Text Fragment Search inside the unified Daftar Lagu tab
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2 || leftTab !== 'songs' || categoryFilter === 'saved') {
      setOnlineResults([]);
      setKidungFragmentResults([]);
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
        const [lrcRes, kidungRes] = await Promise.all([
          searchOnlineLyrics(q, controller.signal),
          q.length >= 3
            ? searchKidungByLyricFragment(q, controller.signal)
            : Promise.resolve<KidungFragmentResult[]>([]),
        ]);
        if (!controller.signal.aborted) {
          setOnlineResults(lrcRes);
          setKidungFragmentResults(kidungRes);
          setHasSearchedOnline(true);
        }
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
  }, [searchQuery, leftTab, categoryFilter]);

  // Fetch active Bible chapter when Alkitab view is open
  useEffect(() => {
    if (leftTab !== 'bible' && centerView !== 'bible') return;
    const controller = new AbortController();
    setBibleLoading(true);
    setBibleError('');
    fetchBibleChapter(bibleTranslation, bibleBook.id, bibleChapter, controller.signal)
      .then((verses) => {
        if (!controller.signal.aborted) {
          setBibleVerses(verses);
        }
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setBibleError('Gagal memuat pasal Alkitab. Periksa koneksi internet Anda.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setBibleLoading(false);
        }
      });

    return () => controller.abort();
  }, [leftTab, centerView, bibleTranslation, bibleBook.id, bibleChapter]);

  // Parsed direct Bible reference (e.g. "Yoh 3:16", "Mazmur 23:1-6")
  const parsedBibleRef = useMemo(() => parseBibleReference(bibleQuery), [bibleQuery]);

  // Debounced full-text Bible verse search across all 31,102 verses
  useEffect(() => {
    const q = bibleQuery.trim();
    if (leftTab !== 'bible' || q.length < 3 || parsedBibleRef) {
      setBibleSearchHits([]);
      setBibleSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setBibleSearching(true);
      try {
        const hits = await searchBibleVerses(bibleTranslation, q, controller.signal);
        if (!controller.signal.aborted) {
          setBibleSearchHits(hits);
        }
      } catch {
        // Ignore abort / network errors
      } finally {
        if (!controller.signal.aborted) {
          setBibleSearching(false);
        }
      }
    }, 450);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [leftTab, bibleQuery, bibleTranslation, parsedBibleRef]);

  // Group current chapter verses into display slides (1, 2, or 3 verses per slide)
  const bibleSlides = useMemo(() => {
    const groups: {
      id: string;
      startVerse: number;
      endVerse: number;
      label: string;
      reference: string;
      lines: string[];
    }[] = [];

    for (let i = 0; i < bibleVerses.length; i += versesPerSlide) {
      const chunk = bibleVerses.slice(i, i + versesPerSlide);
      if (chunk.length === 0) continue;
      const startV = chunk[0].verse;
      const endV = chunk[chunk.length - 1].verse;
      const rangeLabel = startV === endV ? `Ayat ${startV}` : `Ayat ${startV}–${endV}`;
      const verseRangeRef = startV === endV ? `${startV}` : `${startV}–${endV}`;
      const reference = `${bibleBook.name} ${bibleChapter}:${verseRangeRef} (${bibleTranslation})`;
      const lines = chunk.map((v) => (chunk.length > 1 ? `${v.verse}. ${v.text}` : v.text));
      groups.push({
        id: `bible-${bibleTranslation}-${bibleBook.id}-${bibleChapter}-${startV}-${endV}`,
        startVerse: startV,
        endVerse: endV,
        label: rangeLabel,
        reference,
        lines,
      });
    }
    return groups;
  }, [bibleVerses, versesPerSlide, bibleBook.name, bibleBook.id, bibleChapter, bibleTranslation]);

  const filteredBibleBooks = useMemo(() => {
    const q = bibleQuery.trim().toLowerCase();
    return BIBLE_BOOKS.filter((b) => {
      if (bibleTestamentFilter !== 'all' && b.testament !== bibleTestamentFilter) return false;
      if (!q || parsedBibleRef) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.englishName.toLowerCase().includes(q) ||
        b.abbr.toLowerCase().includes(q) ||
        b.aliases.some((a) => a.includes(q))
      );
    });
  }, [bibleTestamentFilter, bibleQuery, parsedBibleRef]);

  const projectBibleSlide = useCallback(
    (slideIdx: number, forceLive = false) => {
      if (bibleSlides.length === 0) return;
      const safeIdx = Math.max(0, Math.min(slideIdx, bibleSlides.length - 1));
      const slide = bibleSlides[safeIdx];
      const currentMode = liveStateRef.current.mode;
      const nextMode: ProjectionMode =
        !forceLive && currentMode !== 'live' ? currentMode : 'live';

      stageOrBroadcast(
        {
          ...liveStateRef.current,
          contentType: 'scripture',
          scriptureReference: slide.reference,
          announcementTitle: undefined,
          announcementFooter: undefined,
          announcementImageUrl: undefined,
          mediaId: undefined,
          mediaUrl: undefined,
          mediaType: undefined,
          pptTitle: undefined,
          pptImageUrl: undefined,
          youtubeVideoId: undefined,
          countdownTargetAt: undefined,
          songId: `bible:${bibleTranslation}:${bibleBook.id}:${bibleChapter}`,
          songTitle: `${bibleBook.name} ${bibleChapter}`,
          songArtist: bibleTranslation,
          slideIndex: safeIdx,
          slideLabel: slide.label,
          slideLines: slide.lines,
          totalSlides: bibleSlides.length,
          mode: nextMode,
          updatedAt: Date.now(),
        },
        forceLive
      );
    },
    [bibleSlides, bibleTranslation, bibleBook.id, bibleBook.name, bibleChapter, stageOrBroadcast]
  );

  const projectSingleBibleHit = useCallback(
    (hit: BibleSearchHit) => {
      const book = getBibleBookById(hit.bookId);
      if (book) {
        setBibleBook(book);
        setBibleChapter(hit.chapter);
        setHighlightedVerse(hit.verse);
        setCenterView('bible');
      }
      const currentMode = liveStateRef.current.mode;
      const nextMode: ProjectionMode = currentMode !== 'live' ? currentMode : 'live';
      const ref = `${hit.bookName} ${hit.chapter}:${hit.verse} (${hit.translation})`;
      stageOrBroadcast({
        ...liveStateRef.current,
        contentType: 'scripture',
        scriptureReference: ref,
        announcementTitle: undefined,
        announcementFooter: undefined,
        announcementImageUrl: undefined,
        mediaId: undefined,
        mediaUrl: undefined,
        mediaType: undefined,
        pptTitle: undefined,
        pptImageUrl: undefined,
        youtubeVideoId: undefined,
        countdownTargetAt: undefined,
        songId: `bible:${hit.translation}:${hit.bookId}:${hit.chapter}`,
        songTitle: `${hit.bookName} ${hit.chapter}`,
        songArtist: hit.translation,
        slideIndex: Math.max(0, hit.verse - 1),
        slideLabel: `Ayat ${hit.verse}`,
        slideLines: [hit.text],
        totalSlides: 1,
        mode: nextMode,
        updatedAt: Date.now(),
      });
    },
    [stageOrBroadcast]
  );

  const handleJumpToParsedRef = async () => {
    if (!parsedBibleRef) return;
    setBibleBook(parsedBibleRef.book);
    setBibleChapter(parsedBibleRef.chapter);
    setHighlightedVerse(parsedBibleRef.verseStart ?? null);
    setCenterView('bible');

    if (parsedBibleRef.verseStart) {
      try {
        const verses = await fetchBibleChapter(
          bibleTranslation,
          parsedBibleRef.book.id,
          parsedBibleRef.chapter
        );
        setBibleVerses(verses);
        const start = parsedBibleRef.verseStart;
        const end = parsedBibleRef.verseEnd || start;
        const matched = verses.filter((v) => v.verse >= start && v.verse <= end);
        if (matched.length > 0) {
          const verseRangeRef = start === end ? `${start}` : `${start}–${end}`;
          const ref = `${parsedBibleRef.book.name} ${parsedBibleRef.chapter}:${verseRangeRef} (${bibleTranslation})`;
          const currentMode = liveStateRef.current.mode;
          const nextMode: ProjectionMode = currentMode !== 'live' ? currentMode : 'live';
          broadcastLiveState({
            ...liveStateRef.current,
            contentType: 'scripture',
            scriptureReference: ref,
            announcementTitle: undefined,
            announcementFooter: undefined,
            announcementImageUrl: undefined,
            mediaId: undefined,
            mediaUrl: undefined,
            mediaType: undefined,
            pptTitle: undefined,
            pptImageUrl: undefined,
            songId: `bible:${bibleTranslation}:${parsedBibleRef.book.id}:${parsedBibleRef.chapter}`,
            songTitle: `${parsedBibleRef.book.name} ${parsedBibleRef.chapter}`,
            songArtist: bibleTranslation,
            slideIndex: Math.floor((start - 1) / versesPerSlide),
            slideLabel: start === end ? `Ayat ${start}` : `Ayat ${start}–${end}`,
            slideLines: matched.map((v) => (matched.length > 1 ? `${v.verse}. ${v.text}` : v.text)),
            totalSlides: Math.ceil(verses.length / versesPerSlide),
            mode: nextMode,
            updatedAt: Date.now(),
          });
          showToast(`Menampilkan ${ref}`);
        }
      } catch {
        // Chapter fetch effect will display error
      }
    }
  };

  const filteredLocalSongs = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) {
      return songs.map((song) => ({ song, matchedSnippet: null as string | null }));
    }

    // Search both saved Library AND recently viewed online songs cache so any viewed lyric line is always searchable!
    const savedIds = new Set(songs.map((s) => s.id));
    const combinedPool = [
      ...songs,
      ...onlineCacheSongs.filter((c) => !savedIds.has(c.id)),
    ];

    const scored: { song: Song; score: number; matchedSnippet: string | null }[] = [];
    for (const song of combinedPool) {
      const titleScore = matchLyricFragment(`${song.title} ${song.artist} ${song.category}`, q);
      const lyricScore = matchLyricFragment(song.rawLyrics, q);
      const best = Math.max(titleScore * 1.4, lyricScore);
      if (best > 0) {
        const snippet = lyricScore > 0 ? extractMatchingSnippet(song.rawLyrics, q) : null;
        scored.push({ song, score: best, matchedSnippet: snippet });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.map(({ song, matchedSnippet }) => ({ song, matchedSnippet }));
  }, [songs, onlineCacheSongs, searchQuery]);

  const allCatalogEntries = useMemo(
    () => (extraCatalog.length > 0 ? [...WORSHIP_CATALOG, ...extraCatalog] : WORSHIP_CATALOG),
    [extraCatalog]
  );

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim();
    if (categoryFilter === 'saved') return [];

    const localById = new Map<string, Song>();
    for (const s of onlineCacheSongs) localById.set(s.id, s);
    for (const s of songs) localById.set(s.id, s);

    const runSearch = (entries: CatalogSongEntry[]) => {
      if (!q) {
        return entries.map((entry) => ({ entry, matchedSnippet: null as string | null }));
      }
      const scored: { entry: CatalogSongEntry; score: number; matchedSnippet: string | null }[] = [];
      for (const entry of entries) {
        const metaText = `${entry.title} ${entry.artist} ${entry.category} ${entry.hymnCode || ''}`;
        const metaScore = matchLyricFragment(metaText, q);

        const localSong =
          (entry.builtinSongId ? localById.get(entry.builtinSongId) : undefined) ||
          localById.get(entry.id);

        const hooks = getCatalogLyricHooks(entry);
        const snippetBank = entry.lyricSnippets || extraSnippets[entry.id] || '';
        const combinedLyricBank = [
          localSong?.rawLyrics || '',
          hooks ? hooks.replace(/\s*\/\s*/g, '\n') : '',
          snippetBank,
        ]
          .filter(Boolean)
          .join('\n');

        const lyricScore = combinedLyricBank ? matchLyricFragment(combinedLyricBank, q) : 0;
        const best = Math.max(metaScore * 1.4, lyricScore);
        if (best > 0) {
          const snippet =
            lyricScore > 0 ? extractMatchingSnippet(combinedLyricBank, q, 104) : null;
          scored.push({ entry, score: best, matchedSnippet: snippet });
        }
      }
      scored.sort((a, b) => b.score - a.score);
      return scored.map(({ entry, matchedSnippet }) => ({ entry, matchedSnippet }));
    };

    const primaryPool =
      categoryFilter === 'all'
        ? allCatalogEntries
        : allCatalogEntries.filter((entry) => entry.group === categoryFilter);

    const primaryResults = runSearch(primaryPool);

    // If user forgot a category filter pill was selected and gets 0 matches while searching,
    // automatically search ALL categories so they never hit a dead end!
    if (q.length >= 2 && categoryFilter !== 'all' && primaryResults.length === 0) {
      return runSearch(allCatalogEntries);
    }

    return primaryResults;
  }, [allCatalogEntries, extraSnippets, songs, onlineCacheSongs, searchQuery, categoryFilter]);

  const findLocalMatchForCatalog = useCallback(
    (entry: CatalogSongEntry): Song | undefined => {
      if (entry.builtinSongId) {
        const byBuiltin = songs.find((s) => s.id === entry.builtinSongId);
        if (byBuiltin) return byBuiltin;
      }
      const byCatalogId = songs.find((s) => s.id === entry.id);
      if (byCatalogId) return byCatalogId;
      const cleanTitle = entry.title
        .replace(/^(KJ|NKB|PKJ|KK|NP|PPK|KPRI|KPKA)\s*\d+[a-z]?\s*[—-]\s*/i, '')
        .toLowerCase();
      return songs.find((s) => s.title.toLowerCase().includes(cleanTitle));
    },
    [songs]
  );

  const handleSelectCatalogEntry = async (entry: CatalogSongEntry, pageId?: number) => {
    setCenterView('song');
    const localMatch = findLocalMatchForCatalog(entry);
    if (localMatch) {
      setSelectedSong(localMatch);
      setAltVersions([]);
      setAltVersionIdx(0);
      return;
    }

    setLoadingCatalogId(entry.id);
    try {
      // 1) For KJ / PKJ / NKB / KK / NP / PPK / KPRI / KPKA hymns with kidung.co reference, fetch structured verses directly!
      if (entry.referenceUrl || pageId) {
        const kidungData = await fetchKidungLyrics({
          referenceUrl: entry.referenceUrl,
          pageId,
        });
        if (kidungData && kidungData.rawLyrics.length > 10) {
          const newSong: Song = {
            id: entry.id,
            title: entry.title,
            artist: entry.artist,
            language: 'ID',
            musicalKey: kidungData.musicalKey,
            category: entry.category,
            rawLyrics: kidungData.rawLyrics,
            source: 'custom',
            updatedAt: Date.now(),
          };
          const updated = [newSong, ...songs.filter((s) => s.id !== newSong.id)];
          setSongs(updated);
          saveSongs(updated);
          setSelectedSong(newSong);
          setAltVersions([]);
          setAltVersionIdx(0);
          showToast(`"${entry.title}" berhasil dimuat & disimpan offline!`);
          return;
        }
      }

      // 2) For verified Protestant catalog entries with exact LRCLIB ID, fetch directly (guaranteed full lyrics!)
      if (entry.lrclibId) {
        const exactRes = await fetchLrcLibById(entry.lrclibId);
        if (exactRes) {
          const newSong: Song = {
            id: entry.id,
            title: entry.title,
            artist: exactRes.artist || entry.artist,
            language: entry.group === 'western' ? 'EN' : 'ID',
            category: entry.category,
            rawLyrics: exactRes.rawLyrics,
            source: 'custom',
            updatedAt: Date.now(),
          };
          const updated = [newSong, ...songs.filter((s) => s.id !== newSong.id)];
          setSongs(updated);
          saveSongs(updated);
          setSelectedSong(newSong);
          setAltVersions([]);
          setAltVersionIdx(0);
          showToast(`"${entry.title}" berhasil dimuat & disimpan offline!`);
          return;
        }
      }

      // 3) Otherwise (or if direct lookup didn't have lyrics), fetch from LRCLIB online search
      const results = await searchOnlineLyrics(entry.searchQuery);
      if (results.length > 0) {
        const best = results[0];
        const newSong: Song = {
          id: entry.id,
          title: entry.title,
          artist: best.artist || entry.artist,
          language: entry.group === 'western' ? 'EN' : 'ID',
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
            ? `"${entry.title}" dimuat & disimpan offline (${results.length} versi tersedia)`
            : `"${entry.title}" berhasil dimuat & disimpan offline!`
        );
      } else {
        showToast(`Lirik "${entry.title}" belum ada otomatis — klik tombol sumber & tempel cepat.`);
        setEditingReferenceUrl(entry.referenceUrl);
        setEditingSong({
          id: entry.id,
          title: entry.title,
          artist: entry.artist,
          language: entry.group === 'western' ? 'EN' : 'ID',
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

  const handleSelectKidungFragment = async (hit: KidungFragmentResult) => {
    if (hit.hymnCode) {
      const catMatch = allCatalogEntries.find(
        (c) => c.hymnCode?.toLowerCase() === hit.hymnCode?.toLowerCase()
      );
      if (catMatch) {
        await handleSelectCatalogEntry(catMatch, hit.pageId);
        return;
      }
    }

    const syntheticEntry: CatalogSongEntry = {
      id: `kidung-${hit.pageId}`,
      title: hit.title,
      artist: hit.hymnCode || 'Buku Kidung',
      group: 'kj',
      category: 'Kidung',
      hymnCode: hit.hymnCode,
      referenceUrl: hit.referenceUrl,
      searchQuery: hit.searchQuery,
    };
    await handleSelectCatalogEntry(syntheticEntry, hit.pageId);
  };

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

  const scheduleSongs = useMemo(() => {
    const map = new Map(songs.map((s) => [s.id, s]));
    return scheduleIds.map((id) => map.get(id)).filter((s): s is Song => Boolean(s));
  }, [songs, scheduleIds]);

  const selectedSlides = useMemo(
    () => (selectedSong ? parseLyricsToSlides(selectedSong.rawLyrics) : []),
    [selectedSong]
  );

  const liveSongResolved = useMemo(() => {
    if (liveSongRef && liveSongRef.id === liveState.songId) return liveSongRef;
    if (liveState.contentType === 'song' && liveState.songId) {
      return songs.find((s) => s.id === liveState.songId) || liveSongRef;
    }
    return liveSongRef;
  }, [liveSongRef, liveState.contentType, liveState.songId, songs]);

  const liveSlides = useMemo(() => {
    if (!liveSongResolved) return [];
    return parseLyricsToSlides(liveSongResolved.rawLyrics);
  }, [liveSongResolved]);

  const livePptDeck = useMemo(() => {
    if (liveState.contentType !== 'ppt' || !liveState.songId) return null;
    return pptDecks.find((d) => `ppt:${d.id}` === liveState.songId) || null;
  }, [liveState.contentType, liveState.songId, pptDecks]);

  const jumpToLiveSongSlide = useCallback(
    (idx: number) => {
      if (!liveSongResolved) return;
      const slides = parseLyricsToSlides(liveSongResolved.rawLyrics);
      if (slides.length === 0) return;
      const safeIdx = Math.max(0, Math.min(idx, slides.length - 1));
      const slide = slides[safeIdx];
      broadcastLiveState({
        ...liveStateRef.current,
        contentType: 'song',
        songId: liveSongResolved.id,
        songTitle: liveSongResolved.title,
        songArtist: liveSongResolved.artist,
        slideIndex: safeIdx,
        slideLabel: slide.label,
        slideLines: slide.lines,
        totalSlides: slides.length,
        mode: 'live',
        updatedAt: Date.now(),
      });
    },
    [liveSongResolved, broadcastLiveState]
  );

  const jumpToLivePptSlide = useCallback(
    (idx: number) => {
      if (!livePptDeck || livePptDeck.slides.length === 0) return;
      const safeIdx = Math.max(0, Math.min(idx, livePptDeck.slides.length - 1));
      const slide = livePptDeck.slides[safeIdx];
      broadcastLiveState({
        ...liveStateRef.current,
        contentType: 'ppt',
        pptTitle: slide.title,
        pptImageUrl: slide.imageUrl,
        songId: `ppt:${livePptDeck.id}`,
        songTitle: livePptDeck.name,
        slideIndex: safeIdx,
        slideLabel: `Slide ${safeIdx + 1}`,
        slideLines: slide.lines,
        totalSlides: livePptDeck.slides.length,
        mode: 'live',
        updatedAt: Date.now(),
      });
    },
    [livePptDeck, broadcastLiveState]
  );

  const getShortSectionCode = (label: string, type: string, idx: number): string => {
    const clean = label.trim().toLowerCase();
    const numMatch = clean.match(/\d+/);
    const num = numMatch ? numMatch[0] : '';
    if (type === 'chorus' || clean.includes('reff') || clean.includes('chorus')) {
      return `C${num}`;
    }
    if (type === 'pre-chorus' || clean.includes('pre')) {
      return `PC${num}`;
    }
    if (type === 'bridge' || clean.includes('bridge')) {
      return `B${num}`;
    }
    if (type === 'intro') return 'IN';
    if (type === 'outro') return 'OUT';
    return `V${num || idx + 1}`;
  };

  const projectSlide = useCallback(
    (song: Song, slideIndex: number, forceLive = false) => {
      const slides = parseLyricsToSlides(song.rawLyrics);
      if (slides.length === 0) return;
      const safeIndex = Math.max(0, Math.min(slideIndex, slides.length - 1));
      const slide = slides[safeIndex];
      if (forceLive) {
        setLiveSongRef(song);
      }

      const base = previewStateRef.current ?? liveStateRef.current;
      const nextMode: ProjectionMode = forceLive ? 'live' : 'live';

      stageOrBroadcast(
        {
          ...base,
          contentType: 'song',
          scriptureReference: undefined,
          announcementTitle: undefined,
          announcementFooter: undefined,
          announcementImageUrl: undefined,
          mediaId: undefined,
          mediaUrl: undefined,
          mediaType: undefined,
          pptTitle: undefined,
          pptImageUrl: undefined,
          youtubeVideoId: undefined,
          countdownTargetAt: undefined,
          songId: song.id,
          songTitle: song.title,
          songArtist: song.artist,
          slideIndex: safeIndex,
          slideLabel: slide.label,
          slideLines: slide.lines,
          totalSlides: slides.length,
          mode: nextMode,
          updatedAt: Date.now(),
        },
        forceLive
      );
    },
    [stageOrBroadcast]
  );

  // Selecting a different song in the library automatically loads its Slide 1 into Preview without disturbing Live
  useEffect(() => {
    if (!selectedSong) return;
    if (previewStateRef.current?.songId === selectedSong.id) return;
    const slides = parseLyricsToSlides(selectedSong.rawLyrics);
    if (slides.length === 0) return;
    const base = previewStateRef.current ?? liveStateRef.current;
    const staged: LiveProjectionState = {
      ...base,
      contentType: 'song',
      scriptureReference: undefined,
      announcementTitle: undefined,
      announcementFooter: undefined,
      announcementImageUrl: undefined,
      mediaId: undefined,
      mediaUrl: undefined,
      mediaType: undefined,
      pptTitle: undefined,
      pptImageUrl: undefined,
      youtubeVideoId: undefined,
      countdownTargetAt: undefined,
      songId: selectedSong.id,
      songTitle: selectedSong.title,
      songArtist: selectedSong.artist,
      slideIndex: 0,
      slideLabel: slides[0].label,
      slideLines: slides[0].lines,
      totalSlides: slides.length,
      mode: 'live',
      typography: { ...base.typography },
      updatedAt: Date.now(),
    };
    setPreviewState(staged);
    previewStateRef.current = staged;
  }, [selectedSong]);

  const projectAnnouncement = useCallback(
    (item: AnnouncementSlide, idx: number, total: number, forceLive = false) => {
      const currentMode = liveStateRef.current.mode;
      const nextMode: ProjectionMode =
        !forceLive && currentMode !== 'live' ? currentMode : 'live';
      const lines = item.body
        .replace(/\r\n/g, '\n')
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l.length > 0);

      stageOrBroadcast(
        {
          ...liveStateRef.current,
          contentType: 'announcement',
          scriptureReference: undefined,
          announcementTitle: item.title.trim(),
          announcementFooter: item.footer?.trim() || undefined,
          announcementImageUrl: item.imageUrl || undefined,
          mediaId: undefined,
          mediaUrl: undefined,
          mediaType: undefined,
          pptTitle: undefined,
          pptImageUrl: undefined,
          youtubeVideoId: undefined,
          countdownTargetAt: undefined,
          songId: `ann:${item.id}`,
          songTitle: item.title.trim() || 'Pengumuman',
          songArtist: 'Warta Jemaat',
          slideIndex: idx,
          slideLabel: 'Pengumuman',
          slideLines: lines,
          totalSlides: total,
          mode: nextMode,
          updatedAt: Date.now(),
        },
        forceLive
      );
    },
    [stageOrBroadcast]
  );

  const handleUpdateAnnouncement = (id: string, patch: Partial<AnnouncementSlide>) => {
    const next = announcements.map((a) => (a.id === id ? { ...a, ...patch } : a));
    setAnnouncements(next);
    saveAnnouncements(next);
    // Live-sync if this announcement is currently displayed on projector!
    if (liveStateRef.current.songId === `ann:${id}`) {
      const idx = next.findIndex((a) => a.id === id);
      if (idx >= 0) {
        projectAnnouncement(next[idx], idx, next.length, false);
      }
    }
  };

  const handleAddAnnouncement = () => {
    const created: AnnouncementSlide = {
      id: `ann-${Date.now()}`,
      title: 'Pengumuman Baru',
      body: 'Tulis isi warta jemaat, jadwal ibadah, atau info persembahan di sini...',
      footer: '',
    };
    const next = [created, ...announcements];
    setAnnouncements(next);
    saveAnnouncements(next);
    setEditingAnnId(created.id);
    showToast('Slide pengumuman baru ditambahkan');
  };

  const handleDeleteAnnouncement = (id: string) => {
    const next = announcements.filter((a) => a.id !== id);
    setAnnouncements(next);
    saveAnnouncements(next);
    if (editingAnnId === id) setEditingAnnId(null);
    showToast('Pengumuman dihapus');
  };

  const handleUploadAnnouncementImage = (id: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        const maxSide = 760;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL('image/jpeg', 0.8);
        handleUpdateAnnouncement(id, { imageUrl: compressed });
        showToast('Gambar / QRIS berhasil ditambahkan!');
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const selectedPptDeck = useMemo(
    () => pptDecks.find((d) => d.id === selectedPptId) || pptDecks[0] || null,
    [pptDecks, selectedPptId]
  );

  const broadcastMediaBlob = useCallback((mediaId: string, blob: Blob) => {
    const message: SyncMessage = { type: 'MEDIA_BLOB', mediaId, blob };
    channelRef.current?.postMessage(message);
    if (window.worshellDesktop?.isDesktop) {
      void blob.arrayBuffer().then((buffer) => {
        window.worshellDesktop?.sendMediaBlobToProjector({
          mediaId,
          buffer,
          mimeType: blob.type || 'video/mp4',
        });
      });
    }
    try {
      if (projectorWindowRef.current && !projectorWindowRef.current.closed) {
        projectorWindowRef.current.postMessage(message, window.location.origin);
      }
    } catch {
      // Ignore cross-window messaging errors
    }
  }, []);

  const projectMediaItem = useCallback(
    (item: MediaItem, forceLive = false, listSnapshot?: MediaItem[]) => {
      const currentMode = liveStateRef.current.mode;
      const nextMode: ProjectionMode =
        !forceLive && currentMode !== 'live' ? currentMode : 'live';

      if (item.type === 'video') {
        const blob = mediaBlobsRef.current.get(item.id);
        if (blob) {
          broadcastMediaBlob(item.id, blob);
        }
      }

      const activeList = listSnapshot || mediaItems;
      const idx = Math.max(0, activeList.findIndex((m) => m.id === item.id));

      stageOrBroadcast(
        {
          ...liveStateRef.current,
          contentType: 'media',
          mediaId: item.id,
          mediaUrl: item.url,
          mediaType: item.type,
          mediaMuted: false,
          scriptureReference: undefined,
          announcementTitle: undefined,
          announcementFooter: undefined,
          announcementImageUrl: undefined,
          pptTitle: undefined,
          pptImageUrl: undefined,
          youtubeVideoId: undefined,
          countdownTargetAt: undefined,
          songId: `media:${item.id}`,
          songTitle: item.name,
          songArtist: item.type === 'video' ? 'Video Media' : 'Gambar Media',
          slideIndex: idx,
          slideLabel: item.type === 'video' ? 'Video' : 'Gambar',
          slideLines: [],
          totalSlides: Math.max(1, activeList.length),
          mode: nextMode,
          updatedAt: Date.now(),
        },
        forceLive
      );
    },
    [stageOrBroadcast, broadcastMediaBlob, mediaItems]
  );

  const projectPptSlide = useCallback(
    (deck: PptDeck, slideIdx: number, forceLive = false) => {
      if (deck.slides.length === 0) return;
      const safeIdx = Math.max(0, Math.min(slideIdx, deck.slides.length - 1));
      const slide = deck.slides[safeIdx];
      const currentMode = liveStateRef.current.mode;
      const nextMode: ProjectionMode =
        !forceLive && currentMode !== 'live' ? currentMode : 'live';

      stageOrBroadcast(
        {
          ...liveStateRef.current,
          contentType: 'ppt',
          pptTitle: slide.title,
          pptImageUrl: slide.imageUrl,
          scriptureReference: undefined,
          announcementTitle: undefined,
          announcementFooter: undefined,
          announcementImageUrl: undefined,
          mediaId: undefined,
          mediaUrl: undefined,
          mediaType: undefined,
          youtubeVideoId: undefined,
          countdownTargetAt: undefined,
          songId: `ppt:${deck.id}`,
          songTitle: deck.name,
          songArtist: 'PowerPoint',
          slideIndex: safeIdx,
          slideLabel: `Slide ${safeIdx + 1}`,
          slideLines: slide.lines,
          totalSlides: deck.slides.length,
          mode: nextMode,
          updatedAt: Date.now(),
        },
        forceLive
      );
    },
    [stageOrBroadcast]
  );

  const selectedYoutubeItem = useMemo(
    () => youtubeItems.find((y) => y.id === selectedYoutubeId) || youtubeItems[0] || null,
    [youtubeItems, selectedYoutubeId]
  );

  const parseStartSeconds = (raw: string): number => {
    const clean = raw.trim();
    if (!clean) return 0;
    if (/^\d+$/.test(clean)) return Math.max(0, parseInt(clean, 10));
    const parts = clean.split(':').map((n) => parseInt(n, 10));
    if (parts.some((n) => Number.isNaN(n) || n < 0)) return 0;
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    return 0;
  };

  const formatYtDuration = (sec?: number): string => {
    if (!sec || sec <= 0) return '';
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = Math.floor(sec % 60);
    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const openOrAddYouTubeById = useCallback(
    (videoId: string, title: string, channel: string) => {
      const existing = youtubeItems.find((y) => y.videoId === videoId);
      if (existing) {
        setSelectedYoutubeId(existing.id);
        setCenterView('youtube');
        return existing;
      }
      const created: YouTubeMediaItem = {
        id: `yt-${videoId}-${Date.now()}`,
        videoId,
        title,
        channel,
        addedAt: Date.now(),
      };
      const next = [created, ...youtubeItems];
      setYoutubeItems(next);
      saveYouTubeList(next);
      setSelectedYoutubeId(created.id);
      setCenterView('youtube');
      return created;
    },
    [youtubeItems]
  );

  const handleAddYouTubeVideo = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const raw = youtubeUrlInput.trim();
    if (!raw) return;

    setYoutubeSearchError('');
    const videoId = extractYouTubeId(raw);

    // 1) If user pasted a direct YouTube URL or 11-char ID -> load & open Preview Player immediately!
    if (videoId) {
      const existing = youtubeItems.find((y) => y.videoId === videoId);
      if (existing) {
        setSelectedYoutubeId(existing.id);
        setCenterView('youtube');
        setYoutubeUrlInput('');
        showToast(`Membuka preview "${existing.title}" — cek dulu lalu klik Tayangkan ke Proyektor!`);
        return;
      }

      setLoadingYoutube(true);
      let title = `Video YouTube (${videoId})`;
      let channel = 'YouTube';
      try {
        const res = await fetch(
          `https://noembed.com/embed?url=${encodeURIComponent(
            `https://www.youtube.com/watch?v=${videoId}`
          )}`
        );
        if (res.ok) {
          const meta = (await res.json()) as { title?: string; author_name?: string };
          if (meta.title) title = meta.title;
          if (meta.author_name) channel = meta.author_name;
        }
      } catch {
        // Fallback title
      } finally {
        setLoadingYoutube(false);
      }

      openOrAddYouTubeById(videoId, title, channel);
      setYoutubeUrlInput('');
      showToast(`"${title}" siap dicek! Klik Tayangkan ke Proyektor jika sudah siap.`);
      return;
    }

    // 2) Otherwise: LIVE IN-APP YOUTUBE SEARCH (shows real YouTube videos with thumbnails right inside Worshell!)
    setLoadingYoutube(true);
    try {
      const res = await fetch(
        `https://api.piped.private.coffee/search?q=${encodeURIComponent(raw)}&filter=videos`
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as {
        items?: Array<{
          url?: string;
          type?: string;
          title?: string;
          uploaderName?: string;
          duration?: number;
        }>;
      };
      const results = (data.items || [])
        .map((it) => {
          const m = (it.url || '').match(/[?&]v=([a-zA-Z0-9_-]{11})/);
          if (!m?.[1] || !it.title) return null;
          return {
            videoId: m[1],
            title: it.title,
            channel: it.uploaderName || 'YouTube',
            duration: formatYtDuration(it.duration),
          };
        })
        .filter((x): x is { videoId: string; title: string; channel: string; duration: string } =>
          Boolean(x)
        )
        .slice(0, 12);

      if (results.length > 0) {
        setYoutubeSearchResults(results);
        // Automatically preview the top result right away so the video appears immediately!
        const first = results[0];
        openOrAddYouTubeById(first.videoId, first.title, first.channel);
        showToast(`Ditemukan ${results.length} video YouTube untuk "${raw}"!`);
      } else {
        setYoutubeSearchResults([]);
        setYoutubeSearchError('Video tidak ditemukan. Coba kata kunci lain atau tempel link YouTube langsung.');
      }
    } catch {
      setYoutubeSearchError(
        'Pencarian otomatis sedang sibuk — klik "Buka YouTube", salin link videonya, lalu tempel di kolom atas.'
      );
    } finally {
      setLoadingYoutube(false);
    }
  };

  const handleDeleteYouTubeItem = (id: string) => {
    const next = youtubeItems.filter((y) => y.id !== id);
    setYoutubeItems(next);
    saveYouTubeList(next);
    if (selectedYoutubeId === id) {
      setSelectedYoutubeId(next[0]?.id ?? null);
      if (next.length === 0 && centerView === 'youtube') {
        setCenterView('song');
      }
    }
    showToast('Video YouTube dihapus dari daftar');
  };

  const projectYouTubeVideo = useCallback(
    (item: YouTubeMediaItem, startAt = 0, forceLive = true) => {
      const currentMode = liveStateRef.current.mode;
      const nextMode: ProjectionMode =
        !forceLive && currentMode !== 'live' ? currentMode : 'live';

      broadcastLiveState({
        ...liveStateRef.current,
        contentType: 'youtube',
        youtubeVideoId: item.videoId,
        youtubePlaying: true,
        youtubeMuted: false,
        youtubeSeekTime: Math.max(0, Math.floor(startAt)),
        youtubeCommandSeq: Date.now(),
        scriptureReference: undefined,
        announcementTitle: undefined,
        announcementFooter: undefined,
        announcementImageUrl: undefined,
        mediaId: undefined,
        mediaUrl: undefined,
        mediaType: undefined,
        pptTitle: undefined,
        pptImageUrl: undefined,
        songId: `yt:${item.id}`,
        songTitle: item.title,
        songArtist: item.channel || 'YouTube',
        slideIndex: 0,
        slideLabel: 'Video YouTube',
        slideLines: [],
        totalSlides: 1,
        mode: nextMode,
        updatedAt: Date.now(),
      });
      showToast(`Video "${item.title}" sedang tayang di proyektor!`);
    },
    [broadcastLiveState, showToast]
  );

  const controlLiveYouTube = useCallback(
    (action: 'toggle-play' | 'restart' | 'toggle-mute' | 'stop') => {
      const cur = liveStateRef.current;
      if (action === 'stop') {
        broadcastLiveState({
          ...cur,
          contentType: 'song',
          youtubeVideoId: undefined,
          youtubePlaying: false,
          mode: 'logo',
          updatedAt: Date.now(),
        });
        showToast('Video YouTube dihentikan — layar kembali ke Sambutan');
        return;
      }
      if (cur.contentType !== 'youtube' || !cur.youtubeVideoId) return;
      if (action === 'toggle-play') {
        const nextPlaying = cur.youtubePlaying === false;
        broadcastLiveState({
          ...cur,
          youtubePlaying: nextPlaying,
          updatedAt: Date.now(),
        });
        showToast(nextPlaying ? 'Video YouTube dilanjutkan' : 'Video YouTube dijeda di proyektor');
      } else if (action === 'restart') {
        broadcastLiveState({
          ...cur,
          youtubePlaying: true,
          youtubeSeekTime: 0,
          youtubeCommandSeq: Date.now(),
          updatedAt: Date.now(),
        });
        showToast('Video YouTube diulang dari awal (0:00)');
      } else if (action === 'toggle-mute') {
        const nextMuted = !cur.youtubeMuted;
        broadcastLiveState({
          ...cur,
          youtubeMuted: nextMuted,
          updatedAt: Date.now(),
        });
        showToast(nextMuted ? 'Suara YouTube proyektor dibisukan' : 'Suara YouTube proyektor aktif');
      }
    },
    [broadcastLiveState, showToast]
  );

  const handleFilesAdded = useCallback(
    async (rawFiles: FileList | File[]) => {
      const files = Array.from(rawFiles || []);
      if (files.length === 0) return;

      setParsingMedia(true);
      const newDecks: PptDeck[] = [];
      const newMedia: MediaItem[] = [];
      let unsupportedLegacyPpt = false;
      let failedCount = 0;

      try {
        for (const file of files) {
          const lower = file.name.toLowerCase();
          if (lower.endsWith('.pptx')) {
            try {
              const deck = await parsePptxFile(file);
              newDecks.push(deck);
            } catch {
              failedCount += 1;
            }
          } else if (lower.endsWith('.ppt')) {
            unsupportedLegacyPpt = true;
          } else if (file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp)$/i.test(lower)) {
            try {
              const dataUrl = await compressImageBlobToDataUrl(file, 1920, 1080, 0.86);
              newMedia.push({
                id: `media-img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                name: file.name.replace(/\.[^.]+$/, ''),
                type: 'image',
                url: dataUrl,
                fileSize: file.size,
                createdAt: Date.now(),
              });
            } catch {
              failedCount += 1;
            }
          } else if (file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v)$/i.test(lower)) {
            const mediaId = `media-vid-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
            const objectUrl = URL.createObjectURL(file);
            mediaBlobsRef.current.set(mediaId, file);
            broadcastMediaBlob(mediaId, file);
            newMedia.push({
              id: mediaId,
              name: file.name.replace(/\.[^.]+$/, ''),
              type: 'video',
              url: objectUrl,
              fileSize: file.size,
              createdAt: Date.now(),
            });
          }
        }

        if (newDecks.length > 0) {
          setPptDecks((prev) => [...newDecks, ...prev]);
          const firstDeck = newDecks[0];
          setSelectedPptId(firstDeck.id);
          setLeftTab('media');
          setCenterView('ppt');
          projectPptSlide(firstDeck, 0, false);
        }

        if (newMedia.length > 0) {
          const nextMediaList = [...newMedia, ...mediaItems];
          setMediaItems(nextMediaList);
          setLeftTab('media');
          if (newDecks.length === 0) {
            projectMediaItem(newMedia[0], false, nextMediaList);
          }
        }

        const isLockedMode = liveStateRef.current.mode !== 'live';
        const lockedSuffix = isLockedMode
          ? ' (siap tayang — proyektor tetap terkunci)'
          : ' & langsung tayang!';

        if (newDecks.length > 0 && newMedia.length > 0) {
          showToast(
            `${newDecks.length} PPT & ${newMedia.length} media berhasil dimuat${lockedSuffix}`
          );
        } else if (newDecks.length > 0) {
          showToast(
            `PPT "${newDecks[0].name}" (${newDecks[0].slides.length} slide) berhasil dimuat${lockedSuffix}`
          );
        } else if (newMedia.length > 0) {
          showToast(
            newMedia.length === 1
              ? isLockedMode
                ? `Media "${newMedia[0].name}" dimuat (siap tayang — proyektor tetap terkunci)`
                : `Media "${newMedia[0].name}" langsung ditampilkan ke proyektor!`
              : `${newMedia.length} file media berhasil dimuat${lockedSuffix}`
          );
        } else if (unsupportedLegacyPpt) {
          showToast(
            'File .ppt versi lama tidak didukung browser — simpan sebagai .pptx (PowerPoint / Canva) lalu seret lagi.'
          );
        } else if (failedCount > 0) {
          showToast('File PPT/media gagal dibaca. Pastikan file .pptx, gambar, atau video valid.');
        } else {
          showToast('Gunakan file PowerPoint (.pptx), Gambar (PNG/JPG), atau Video (MP4/WebM).');
        }
      } finally {
        setParsingMedia(false);
      }
    },
    [broadcastMediaBlob, mediaItems, projectMediaItem, projectPptSlide, showToast]
  );

  const handleMediaInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      void handleFilesAdded(e.target.files);
    }
    e.target.value = '';
  };

  const handleDeletePptDeck = (deckId: string) => {
    const next = pptDecks.filter((d) => d.id !== deckId);
    setPptDecks(next);
    if (selectedPptId === deckId) {
      setSelectedPptId(next[0]?.id || null);
      if (next.length === 0 && centerView === 'ppt') {
        setCenterView('song');
      }
    }
    showToast('Presentasi PPT dihapus dari daftar sesi');
  };

  const handleDeleteMediaItem = (item: MediaItem) => {
    if (item.type === 'video' && item.url.startsWith('blob:')) {
      URL.revokeObjectURL(item.url);
    }
    mediaBlobsRef.current.delete(item.id);
    setMediaItems((prev) => prev.filter((m) => m.id !== item.id));
    showToast(`Media "${item.name}" dihapus`);
  };

  const toggleLiveMediaMute = useCallback(() => {
    if (liveStateRef.current.contentType !== 'media' || liveStateRef.current.mediaType !== 'video') {
      return;
    }
    const nextMuted = !(liveStateRef.current.mediaMuted ?? false);
    broadcastLiveState({
      ...liveStateRef.current,
      mediaMuted: nextMuted,
      updatedAt: Date.now(),
    });
  }, [broadcastLiveState]);

  const stepLiveSlide = useCallback(
    (delta: number) => {
      if (liveStateRef.current.contentType === 'ppt' && pptDecks.length > 0) {
        const activeDeck =
          pptDecks.find((d) => `ppt:${d.id}` === liveStateRef.current.songId) || selectedPptDeck;
        if (activeDeck && activeDeck.slides.length > 0) {
          const nextIdx = Math.max(
            0,
            Math.min(activeDeck.slides.length - 1, liveStateRef.current.slideIndex + delta)
          );
          const slide = activeDeck.slides[nextIdx];
          broadcastLiveState({
            ...liveStateRef.current,
            contentType: 'ppt',
            pptTitle: slide.title,
            pptImageUrl: slide.imageUrl,
            slideIndex: nextIdx,
            slideLabel: `Slide ${nextIdx + 1}`,
            slideLines: slide.lines,
            totalSlides: activeDeck.slides.length,
            updatedAt: Date.now(),
          });
          return;
        }
      }

      if (liveStateRef.current.contentType === 'media' && mediaItems.length > 0) {
        const currentIdx = mediaItems.findIndex(
          (m) => `media:${m.id}` === liveStateRef.current.songId
        );
        const baseIdx = currentIdx >= 0 ? currentIdx : 0;
        const nextIdx = Math.max(0, Math.min(mediaItems.length - 1, baseIdx + delta));
        const nextMedia = mediaItems[nextIdx];
        broadcastLiveState({
          ...liveStateRef.current,
          contentType: 'media',
          mediaId: nextMedia.id,
          mediaUrl: nextMedia.url,
          mediaType: nextMedia.type,
          songId: `media:${nextMedia.id}`,
          songTitle: nextMedia.name,
          slideIndex: nextIdx,
          totalSlides: mediaItems.length,
          updatedAt: Date.now(),
        });
        return;
      }

      if (liveStateRef.current.contentType === 'announcement' && announcements.length > 0) {
        const currentIdx = announcements.findIndex(
          (a) => `ann:${a.id}` === liveStateRef.current.songId
        );
        const baseIdx = currentIdx >= 0 ? currentIdx : 0;
        const nextIdx = Math.max(0, Math.min(announcements.length - 1, baseIdx + delta));
        const item = announcements[nextIdx];
        const lines = item.body
          .replace(/\r\n/g, '\n')
          .split('\n')
          .map((l) => l.trim())
          .filter((l) => l.length > 0);
        broadcastLiveState({
          ...liveStateRef.current,
          contentType: 'announcement',
          announcementTitle: item.title.trim(),
          announcementFooter: item.footer?.trim() || undefined,
          announcementImageUrl: item.imageUrl || undefined,
          songId: `ann:${item.id}`,
          songTitle: item.title.trim() || 'Pengumuman',
          slideIndex: nextIdx,
          slideLines: lines,
          totalSlides: announcements.length,
          updatedAt: Date.now(),
        });
        return;
      }

      if (
        liveStateRef.current.contentType === 'scripture' &&
        bibleSlides.length > 0 &&
        liveStateRef.current.songId === `bible:${bibleTranslation}:${bibleBook.id}:${bibleChapter}`
      ) {
        const nextIdx = Math.max(
          0,
          Math.min(bibleSlides.length - 1, liveStateRef.current.slideIndex + delta)
        );
        const slide = bibleSlides[nextIdx];
        broadcastLiveState({
          ...liveStateRef.current,
          scriptureReference: slide.reference,
          slideIndex: nextIdx,
          slideLabel: slide.label,
          slideLines: slide.lines,
          totalSlides: bibleSlides.length,
          updatedAt: Date.now(),
        });
        return;
      }

      const targetSong =
        liveSongRef || songs.find((s) => s.id === liveStateRef.current.songId) || selectedSong;
      if (!targetSong) return;
      const slides = parseLyricsToSlides(targetSong.rawLyrics);
      if (slides.length === 0) return;

      const currentIdx =
        liveStateRef.current.songId === targetSong.id ? liveStateRef.current.slideIndex : -1;
      const nextIdx = Math.max(0, Math.min(slides.length - 1, currentIdx + delta));
      const slide = slides[nextIdx];
      setLiveSongRef(targetSong);
      broadcastLiveState({
        ...liveStateRef.current,
        contentType: 'song',
        scriptureReference: undefined,
        announcementTitle: undefined,
        announcementFooter: undefined,
        announcementImageUrl: undefined,
        mediaId: undefined,
        mediaUrl: undefined,
        mediaType: undefined,
        pptTitle: undefined,
        pptImageUrl: undefined,
        youtubeVideoId: undefined,
        countdownTargetAt: undefined,
        songId: targetSong.id,
        songTitle: targetSong.title,
        songArtist: targetSong.artist,
        slideIndex: nextIdx,
        slideLabel: slide.label,
        slideLines: slide.lines,
        totalSlides: slides.length,
        updatedAt: Date.now(),
      });
    },
    [
      pptDecks,
      selectedPptDeck,
      mediaItems,
      announcements,
      bibleSlides,
      bibleTranslation,
      bibleBook.id,
      bibleChapter,
      liveSongRef,
      songs,
      selectedSong,
      broadcastLiveState,
    ]
  );

  const setProjectionMode = useCallback(
    (mode: ProjectionMode) => {
      const st = liveStateRef.current;
      const hasAnyLiveContent =
        st.slideLines.length > 0 ||
        Boolean(st.mediaUrl) ||
        Boolean(st.pptImageUrl) ||
        Boolean(st.pptTitle) ||
        Boolean(st.announcementTitle) ||
        Boolean(st.announcementImageUrl);
      if (mode === 'live' && !hasAnyLiveContent && selectedSong) {
        projectSlide(selectedSong, 0, true);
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
      const base = previewStateRef.current ?? liveStateRef.current;
      const nextCustomUrl = customUrl ?? base.customBackgroundUrl;
      const nextCustomType = customType ?? base.customBackgroundType;
      const nextPreview: LiveProjectionState = {
        ...base,
        backgroundId: presetId,
        customBackgroundUrl: nextCustomUrl,
        customBackgroundType: nextCustomType,
        updatedAt: Date.now(),
      };
      setPreviewState(nextPreview);
      previewStateRef.current = nextPreview;
      if (!showPreviewPaneRef.current) {
        broadcastLiveState({
          ...liveStateRef.current,
          backgroundId: presetId,
          customBackgroundUrl: nextCustomUrl,
          customBackgroundType: nextCustomType,
          updatedAt: Date.now(),
        });
      }
    },
    [broadcastLiveState]
  );

  const updateTypography = useCallback(
    (patch: Partial<TypographySettings>, toastMsg?: string) => {
      const base = previewStateRef.current ?? liveStateRef.current;
      const nextTypography: TypographySettings = {
        ...base.typography,
        ...patch,
      };
      lockedTypographyRef.current = nextTypography;
      saveTypographySettings(nextTypography);
      const nextPreview: LiveProjectionState = {
        ...base,
        typography: nextTypography,
        updatedAt: Date.now(),
      };
      setPreviewState(nextPreview);
      previewStateRef.current = nextPreview;
      if (!showPreviewPaneRef.current) {
        broadcastLiveState({
          ...liveStateRef.current,
          typography: nextTypography,
          updatedAt: Date.now(),
        });
      }
      if (toastMsg) {
        showToast(toastMsg);
      }
    },
    [broadcastLiveState, showToast]
  );

  const handleSelectFont = useCallback(
    (fontId: FontFamilyOption) => {
      const preset = FONT_PRESETS.find((f) => f.id === fontId);
      if (!preset) return;
      updateTypography(
        { fontFamily: fontId },
        `Font "${preset.label}" diterapkan di Preview — klik Go Live untuk menayangkan`
      );
    },
    [updateTypography]
  );

  const openExternalProjectorWindow = useCallback(
    async (requireSecondScreen = false) => {
      // Native Worshell Desktop (.exe) mode — true VanoWorship/EasyWorship OS-level Monitor 2 fullscreen!
      if (window.worshellDesktop?.isDesktop) {
        saveLiveStateToStorage(liveStateRef.current);
        window.worshellDesktop.sendStateToProjector(liveStateRef.current);
        const res = await window.worshellDesktop.openProjector({
          forceWindowOnSingle: !requireSecondScreen,
        });
        setDesktopDisplayCount(res.displayCount);
        if (!res.opened && res.reason === 'single-display') {
          showToast(
            'Baru 1 layar terdeteksi — output tampil di Monitor Proyektor tengah. Colok kabel HDMI/VGA proyektor (mode Extend) agar otomatis Fullscreen di layar depan.'
          );
          return;
        }
        if (res.opened) {
          setProjectorConnected(true);
          showToast(
            res.external
              ? `Layar Proyektor Fullscreen otomatis aktif di ${res.displayLabel || 'Monitor 2'}! Laptop tetap menjadi Panel Operator.`
              : 'Jendela Proyektor manual dibuka.'
          );
        }
        return;
      }

      if (projectorWindowRef.current && !projectorWindowRef.current.closed) {
        projectorWindowRef.current.focus();
        showToast('Layar Proyektor sudah aktif di Monitor 2.');
        return;
      }

      saveLiveStateToStorage(liveStateRef.current);

      const isExtendedScreen = Boolean((window.screen as ExtendedScreen).isExtended);
      const win = window as MultiScreenWindow;
      let targetScreen: ScreenDetailed | null = null;
      let totalScreens = isExtendedScreen ? 2 : 1;

      // Only await getScreenDetails BEFORE window.open if permission is already 'granted'
      // (so a slow permission prompt can NEVER expire the click gesture & trigger pop-up blocker!)
      let windowMgmtPermission: PermissionState | 'unknown' = 'unknown';
      try {
        if (navigator.permissions?.query) {
          const status = await navigator.permissions.query({
            name: 'window-management' as PermissionName,
          });
          windowMgmtPermission = status.state;
        }
      } catch {
        // Unsupported permissions API
      }

      if (typeof win.getScreenDetails === 'function' && windowMgmtPermission === 'granted') {
        try {
          const details = await win.getScreenDetails();
          totalScreens = details.screens.length;
          targetScreen =
            details.screens.find((s) => s !== details.currentScreen && !s.isPrimary) ||
            details.screens.find((s) => s !== details.currentScreen) ||
            details.screens.find((s) => !s.isPrimary) ||
            null;
        } catch {
          // Fallback to isExtendedScreen
        }
      }

      // VanoWorship-style behavior: when only 1 display is connected (no HDMI/VGA projector yet),
      // NEVER pop up a floating box or Edge window on top of the operator screen!
      if (requireSecondScreen && !targetScreen && totalScreens <= 1) {
        showToast(
          'Baru 1 layar terdeteksi — output tampil di Monitor Proyektor tengah. Colok proyektor (HDMI/VGA • Extend) untuk langsung Fullscreen di layar depan.'
        );
        return;
      }

      let features = 'popup=yes,menubar=no,toolbar=no,location=no,status=no';
      let url = '/projector/';

      if (targetScreen) {
        const left = Math.round(targetScreen.left);
        const top = Math.round(targetScreen.top);
        const width = Math.round(targetScreen.width);
        const height = Math.round(targetScreen.height);
        features += `,left=${left},top=${top},width=${width},height=${height}`;
        url = '/projector/?external=1';
      } else if (isExtendedScreen) {
        // Immediately place on Monitor 2 (right of primary screen) within the click gesture so browser NEVER blocks popup
        const left = Math.round(window.screen.availWidth || window.screen.width || 1920);
        const width = Math.round(window.screen.width || 1280);
        const height = Math.round(window.screen.height || 720);
        features += `,left=${left},top=0,width=${width},height=${height}`;
        url = '/projector/?external=1';
      } else {
        const width = 960;
        const height = 540;
        const left = Math.max(0, Math.round(window.screen.availWidth - width - 32));
        const top = Math.max(0, Math.round(window.screen.availHeight - height - 48));
        features += `,left=${left},top=${top},width=${width},height=${height}`;
      }

      const popup = window.open(url, 'WorshellProjector', features);

      if (!popup) {
        showToast('Pop-up diblokir browser! Izinkan pop-up di pojok kanan atas browser.');
        return;
      }

      projectorWindowRef.current = popup;

      // If Monitor 2 exists and we haven't queried exact coordinates yet, refine placement after opening
      if (!targetScreen && isExtendedScreen && typeof win.getScreenDetails === 'function') {
        void win
          .getScreenDetails()
          .then((details) => {
            const ext =
              details.screens.find((s) => s !== details.currentScreen && !s.isPrimary) ||
              details.screens.find((s) => s !== details.currentScreen) ||
              details.screens.find((s) => !s.isPrimary);
            if (ext && !popup.closed) {
              try {
                popup.moveTo(ext.left, ext.top);
                popup.resizeTo(ext.width, ext.height);
              } catch {
                // Ignore
              }
            }
          })
          .catch(() => {
            // Permission declined — window is already open
          });
      }

      if (targetScreen || isExtendedScreen) {
        if (targetScreen) {
          try {
            popup.moveTo(targetScreen.left, targetScreen.top);
            popup.resizeTo(targetScreen.width, targetScreen.height);
          } catch {
            // Ignore cross-window move restrictions
          }
        }
        setTimeout(() => window.focus(), 250);
        showToast(
          'Layar Proyektor otomatis dibuka di Monitor 2! Laptop Anda tetap menjadi Panel Operator.'
        );
      } else {
        showToast(
          'Jendela Proyektor dibuka — geser ke layar proyektor kedua lalu tekan F (Fullscreen).'
        );
      }
    },
    [showToast]
  );

  const openProjectorWindow = useCallback(async () => {
    await openExternalProjectorWindow(true);
  }, [openExternalProjectorWindow]);

  const toggleSingleScreenFullscreen = useCallback(async () => {
    if (!singleScreenFullscreen) {
      setSingleScreenFullscreen(true);
      try {
        await document.documentElement.requestFullscreen();
      } catch {
        // Fallback overlay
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

  // Close top desktop menu bar on click outside
  useEffect(() => {
    if (!openTopMenu) return;
    const onMouseDown = (e: MouseEvent) => {
      if (topMenuRef.current && !topMenuRef.current.contains(e.target as Node)) {
        setOpenTopMenu(null);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, [openTopMenu]);

  // Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && easyWorshipModalOpen) {
        e.preventDefault();
        setEasyWorshipModalOpen(false);
        return;
      }
      if (e.key === 'Escape' && cloudModalOpen) {
        e.preventDefault();
        setCloudModalOpen(false);
        return;
      }
      if (e.key === 'Escape' && openTopMenu) {
        e.preventDefault();
        setOpenTopMenu(null);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        const k = e.key.toLowerCase();
        if (k === 'f') {
          e.preventDefault();
          setOpenTopMenu(null);
          setLeftTab('songs');
          setCenterView('song');
          setTimeout(() => searchInputRef.current?.focus(), 0);
          return;
        }
        if (k === 'o') {
          e.preventDefault();
          setOpenTopMenu(null);
          setEasyWorshipModalOpen(true);
          return;
        }
        if (k === 's') {
          e.preventDefault();
          setOpenTopMenu(null);
          const payload = {
            exportedAt: new Date().toISOString(),
            app: 'Worshell',
            songs,
            scheduleIds,
          };
          const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `worshell-backup-${new Date().toISOString().slice(0, 10)}.json`;
          a.click();
          URL.revokeObjectURL(url);
          showToast('Backup lagu & jadwal berhasil disimpan (.json)');
          return;
        }
      }

      const tag = (e.target as HTMLElement)?.tagName;
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (isTyping || editingSong !== undefined || cloudModalOpen || easyWorshipModalOpen) return;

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
      } else if (e.key === 'g' || e.key === 'G') {
        e.preventDefault();
        goLiveFromPreview();
      } else if (e.key === 'Escape' && singleScreenFullscreen) {
        e.preventDefault();
        toggleSingleScreenFullscreen();
      } else if (e.key >= '1' && e.key <= '9') {
        const idx = parseInt(e.key, 10) - 1;
        if (centerView === 'ppt' && selectedPptDeck) {
          if (idx < selectedPptDeck.slides.length) {
            e.preventDefault();
            projectPptSlide(selectedPptDeck, idx);
          }
          return;
        }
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
        setLeftTab('songs');
        setCenterView('song');
        searchInputRef.current?.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    editingSong,
    easyWorshipModalOpen,
    cloudModalOpen,
    openTopMenu,
    songs,
    scheduleIds,
    showToast,
    stepLiveSlide,
    setProjectionMode,
    singleScreenFullscreen,
    toggleSingleScreenFullscreen,
    liveSongRef,
    selectedSong,
    projectSlide,
    centerView,
    selectedPptDeck,
    projectPptSlide,
    goLiveFromPreview,
  ]);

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

    if (previewStateRef.current?.songId === saved.id) {
      const updatedSlides = parseLyricsToSlides(saved.rawLyrics);
      if (updatedSlides.length > 0) {
        const idx = Math.min(previewStateRef.current.slideIndex, updatedSlides.length - 1);
        const nextPreview: LiveProjectionState = {
          ...previewStateRef.current,
          songTitle: saved.title,
          songArtist: saved.artist,
          slideIndex: idx,
          slideLabel: updatedSlides[idx].label,
          slideLines: updatedSlides[idx].lines,
          totalSlides: updatedSlides.length,
          updatedAt: Date.now(),
        };
        setPreviewState(nextPreview);
        previewStateRef.current = nextPreview;
      }
    }

    showToast(
      exists
        ? 'Perubahan lirik diperbarui di Preview — klik Go Live untuk menayangkan!'
        : `"${saved.title}" ditambahkan ke daftar lagu!`
    );
  };

  const handleDeleteSong = (songId: string) => {
    const target = songs.find((s) => s.id === songId);
    if (!target) return;
    if (!window.confirm(`Hapus lagu "${target.title}" dari penyimpanan perangkat?`)) return;

    const updatedSongs = songs.filter((s) => s.id !== songId);
    setSongs(updatedSongs);
    saveSongs(updatedSongs);

    const updatedSchedule = scheduleIds.filter((id) => id !== songId);
    setScheduleIds(updatedSchedule);
    saveScheduleIds(updatedSchedule);

    if (selectedSong?.id === songId) {
      setSelectedSong(updatedSongs[0] || null);
    }
    showToast(`"${target.title}" dihapus.`);
  };

  const convertOnlineToSong = (res: OnlineSongResult): Song => ({
    id: `online-${res.id}`,
    title: res.title,
    artist: res.artist,
    language: 'ID',
    category: 'Pujian & Penyembahan',
    rawLyrics: res.rawLyrics,
    source: 'online',
    updatedAt: Date.now(),
  });

  const handleSelectOnlineSong = (res: OnlineSongResult) => {
    setCenterView('song');
    const existing = songs.find(
      (s) =>
        s.id === `online-${res.id}` ||
        (s.title.toLowerCase() === res.title.toLowerCase() &&
          s.artist.toLowerCase() === res.artist.toLowerCase())
    );
    if (existing) {
      setSelectedSong(existing);
    } else {
      const converted = convertOnlineToSong(res);
      setSelectedSong(converted);
      // Silently cache full lyrics so future fragment searches find it immediately!
      setOnlineCacheSongs(rememberOnlineSongInCache(converted));
    }
    setAltVersions([]);
    setAltVersionIdx(0);
  };

  const handleSaveOnlineToLibrary = (songToSave: Song) => {
    const exists = songs.some((s) => s.id === songToSave.id);
    if (exists) {
      showToast('Lagu ini sudah tersimpan di perangkat Anda.');
      return songToSave;
    }
    const localCopy: Song = { ...songToSave, source: 'custom', updatedAt: Date.now() };
    const updated = [localCopy, ...songs];
    setSongs(updated);
    saveSongs(updated);
    if (selectedSong?.id === songToSave.id) {
      setSelectedSong(localCopy);
    }
    showToast(`"${localCopy.title}" disimpan offline!`);
    return localCopy;
  };

  const toggleInSchedule = (song: Song) => {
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
      showToast(`"${targetSong.title}" masuk ke Jadwal Ibadah`);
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

  const handleExportBackup = () => {
    const payload = {
      app: 'Worshell',
      exportedAt: new Date().toISOString(),
      songs,
      scheduleIds,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `worshell-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup daftar lagu berhasil diunduh (.json)');
  };

  const handleNewSchedule = () => {
    setScheduleIds([]);
    saveScheduleIds([]);
    setLeftTab('schedule');
    showToast('Jadwal baru dibuat — silakan tambahkan lagu untuk ibadah ini.');
  };

  const handleExportScheduleOnly = () => {
    const scheduledSongs = scheduleIds
      .map((id) => songs.find((s) => s.id === id))
      .filter((s): s is Song => Boolean(s));
    const payload = {
      type: 'worshell-schedule',
      exportedAt: new Date().toISOString(),
      app: 'Worshell',
      scheduleIds,
      songs: scheduledSongs,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `worshell-jadwal-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Jadwal ibadah (${scheduledSongs.length} lagu) berhasil disimpan (.json)`);
  };

  const handleStartFirstScheduleSong = () => {
    if (scheduleSongs.length === 0) {
      setLeftTab('schedule');
      showToast('Jadwal ibadah masih kosong — tambahkan lagu dulu ke Jadwal.');
      return;
    }
    const first = scheduleSongs[0];
    setSelectedSong(first);
    setCenterView('song');
    projectSlide(first, 0, true);
    showToast(`Menayangkan lagu pertama jadwal: "${first.title}"`);
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const existingIds = new Set(songs.map((s) => s.id));
    const existingTitles = new Set(songs.map((s) => s.title.toLowerCase()));
    const added: Song[] = [];
    let importedScheduleIds: string[] | null = null;

    const hasEasyWorshipFile = files.some((f) =>
      /\.(db|mb|ewsx|ews|rtf|xml|sqlite|sqlite3)$/i.test(f.name)
    );
    if (hasEasyWorshipFile) {
      const parsed = await parseEasyWorshipFiles(files);
      for (const s of parsed.songs) {
        if (!existingTitles.has(s.title.toLowerCase())) {
          existingTitles.add(s.title.toLowerCase());
          added.push(s);
        }
      }
      if (parsed.warnings.length > 0 && added.length === 0) {
        showToast(parsed.warnings[0]);
      }
    } else {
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
          if (Array.isArray(parsed?.scheduleIds) && parsed.scheduleIds.length > 0) {
            importedScheduleIds = parsed.scheduleIds.filter((id: unknown) => typeof id === 'string');
          }
        } catch {
          // Skip invalid JSON
        }
      } else {
        const cleanTitle = file.name.replace(/\.(txt|lrc|md)$/i, '').replace(/[_-]+/g, ' ').trim();
        const cleanedBody = text.replace(/\[\d{1,2}:\d{2}(?:\.\d{1,3})?\]\s*/g, '').trim();
        if (cleanTitle && cleanedBody.length > 5 && !existingTitles.has(cleanTitle.toLowerCase())) {
          existingTitles.add(cleanTitle.toLowerCase());
          added.push({
            id: `import-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            title: cleanTitle,
            artist: 'Import File',
            language: 'ID',
            category: 'Pujian & Penyembahan',
            rawLyrics: cleanedBody,
            source: 'custom',
            updatedAt: Date.now(),
          });
        }
      }
    }
    }

    if (added.length > 0) {
      const merged = [...added, ...songs];
      setSongs(merged);
      saveSongs(merged);
      setSelectedSong(added[0]);
      setLeftTab('songs');
      setCenterView('song');
    }

    if (importedScheduleIds && importedScheduleIds.length > 0) {
      setScheduleIds(importedScheduleIds);
      saveScheduleIds(importedScheduleIds);
      setLeftTab('schedule');
      showToast(
        added.length > 0
          ? `Berhasil mengimpor ${added.length} lagu & jadwal ibadah (${importedScheduleIds.length} lagu)!`
          : `Jadwal ibadah (${importedScheduleIds.length} lagu) berhasil dibuka!`
      );
    } else if (added.length > 0) {
      showToast(`Berhasil mengimpor ${added.length} lagu baru!`);
    } else {
      showToast('Tidak ada lagu baru yang ditemukan dari file yang dipilih.');
    }
    e.target.value = '';
  };

  const handleLocalBgUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type.startsWith('video/')) {
      const objectUrl = URL.createObjectURL(file);
      setBackground('custom-video', objectUrl, 'video');
      showToast('Video lokal diterapkan! (Untuk proyektor multi-jendela, gunakan URL video)');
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
        showToast('Gambar background diterapkan ke layar proyektor!');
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
    const ytId = extractYouTubeId(url);
    if (ytId) {
      setBackground('custom-video', `https://www.youtube.com/watch?v=${ytId}`, 'video');
      showToast('Video YouTube aktif sebagai background proyektor!');
      return;
    }
    let parsedUrl: URL | null = null;
    try {
      parsedUrl = new URL(url);
    } catch {
      parsedUrl = null;
    }
    if (!parsedUrl || parsedUrl.protocol !== 'https:') {
      showToast('URL tidak valid. Gunakan link https:// yang aman.');
      return;
    }
    const isDirectVideo = customBgTypeInput === 'video' || /\.(mp4|webm|mov)(\?|$)/i.test(url);
    setBackground(
      isDirectVideo ? 'custom-video' : 'custom-image',
      parsedUrl.toString(),
      isDirectVideo ? 'video' : 'image'
    );
    showToast('Background custom aktif di proyektor!');
  };

  const isSelectedSavedLocally = selectedSong ? songs.some((s) => s.id === selectedSong.id) : false;
  const isSelectedInSchedule = selectedSong ? scheduleIds.includes(selectedSong.id) : false;

  // Broadcast clarity helpers: unmistakably distinguish "Sedang Tayang" vs "Belum Ditayangkan"
  const isSelectedSongOnAir = Boolean(
    selectedSong && liveState.songId === selectedSong.id && liveState.mode === 'live'
  );
  const isSelectedSongPaused = Boolean(
    selectedSong && liveState.songId === selectedSong.id && liveState.mode !== 'live'
  );
  const currentBibleKey = `bible:${bibleTranslation}:${bibleBook.id}:${bibleChapter}`;
  const isBibleChapterOnAir = liveState.songId === currentBibleKey && liveState.mode === 'live';
  const isBibleChapterPaused = liveState.songId === currentBibleKey && liveState.mode !== 'live';

  const projectorModeLabel =
    liveState.mode === 'live'
      ? 'Lirik'
      : liveState.mode === 'clear'
      ? 'Clear'
      : liveState.mode === 'logo'
      ? 'Sambutan'
      : 'Gelap';

  const formatStateSummary = (st: LiveProjectionState): string =>
    st.mode === 'logo'
      ? 'Layar Sambutan'
      : st.mode === 'clear'
      ? 'Background Saja (Clear)'
      : st.mode === 'black'
      ? 'Layar Gelap'
      : st.contentType === 'countdown'
      ? `Countdown • ${st.countdownTitle || 'Ibadah Segera Dimulai'}`
      : st.contentType === 'ppt'
      ? `PPT: ${st.songTitle || 'Presentasi'} • Slide ${st.slideIndex + 1}/${st.totalSlides}`
      : st.contentType === 'media'
      ? `${st.mediaType === 'video' ? 'Video' : 'Gambar'}: ${st.songTitle || 'Media'}`
      : st.contentType === 'youtube'
      ? `YouTube: ${st.songTitle || 'Video'}`
      : st.contentType === 'announcement'
      ? `Pengumuman: ${st.announcementTitle || st.songTitle || 'Warta Jemaat'}`
      : st.contentType === 'scripture'
      ? st.scriptureReference || 'Ayat Alkitab'
      : st.songTitle
      ? `${st.songTitle} • Slide ${st.slideIndex + 1}/${st.totalSlides}`
      : 'Belum ada slide dipilih';

  const liveNowSummary = formatStateSummary(liveState);
  const effectivePreviewState = previewState ?? liveState;
  const previewNowSummary = formatStateSummary(effectivePreviewState);
  const hasPendingPreview = Boolean(
    previewState &&
      (previewState.songId !== liveState.songId ||
        previewState.slideIndex !== liveState.slideIndex ||
        previewState.contentType !== liveState.contentType ||
        previewState.backgroundId !== liveState.backgroundId ||
        previewState.customBackgroundUrl !== liveState.customBackgroundUrl ||
        previewState.slideLines.join('\n') !== liveState.slideLines.join('\n') ||
        JSON.stringify(previewState.typography) !== JSON.stringify(liveState.typography) ||
        liveState.mode !== 'live' ||
        (previewState.contentType === 'countdown' && previewState.countdownPaused))
  );

  const getCategoryBadgeStyle = (group: WorshipCategory) => {
    switch (group) {
      case 'pujian':
        return 'text-sky-600 dark:text-sky-400';
      case 'kj':
      case 'pkj':
      case 'nkb':
      case 'kk':
      case 'np':
      case 'ppk':
      case 'kpri':
      case 'kpka':
        return 'text-emerald-600 dark:text-emerald-400';
      case 'natal':
        return 'text-red-600 dark:text-red-400';
      case 'western':
      default:
        return 'text-sky-600 dark:text-sky-400';
    }
  };

  const getCategoryTagText = (entry: CatalogSongEntry) => {
    if (entry.hymnCode) return entry.hymnCode;
    switch (entry.group) {
      case 'pujian':
        return 'PUJIAN';
      case 'natal':
        return 'NATAL';
      case 'western':
        return 'BARAT';
      default:
        return 'KIDUNG';
    }
  };

  const renderStudioBody = (inPopup: boolean) => (
    <>
      {studioTab === 'backgrounds' ? (
              <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-3">
                {/* Quick Paste YouTube / Video URL / Upload File right at top */}
                <div className="rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900/60 p-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-[11px] font-semibold text-slate-700 dark:text-neutral-200">
                      Pakai Video YouTube / File Sendiri
                    </span>
                    <div className="flex items-center gap-1.5">
                      <a
                        href="https://www.youtube.com/results?search_query=free+upbeat+worship+motion+background+loop+4k"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-md bg-white dark:bg-neutral-800 border border-slate-300 dark:border-neutral-700 px-2 py-1 text-[10px] font-semibold text-red-600 dark:text-red-400 hover:bg-slate-100 dark:hover:bg-neutral-700 transition"
                      >
                        Cari di YouTube
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => bgUploadInputRef.current?.click()}
                        className="inline-flex items-center gap-1 rounded-md bg-white dark:bg-neutral-800 border border-slate-300 dark:border-neutral-700 px-2 py-1 text-[10px] font-semibold text-sky-600 dark:text-sky-400 hover:bg-slate-100 dark:hover:bg-neutral-700 transition cursor-pointer"
                      >
                        <Upload className="h-3 w-3" />
                        Upload File
                      </button>
                    </div>
                  </div>

                  <form onSubmit={handleApplyCustomUrl} className="flex gap-1.5">
                    <input
                      type="text"
                      value={customBgUrlInput}
                      onChange={(e) => setCustomBgUrlInput(e.target.value)}
                      placeholder="Tempel link YouTube (youtu.be/...), URL MP4, atau gambar..."
                      className="flex-1 min-w-0 rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-[11px] text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-neutral-500 focus:border-sky-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="shrink-0 rounded-lg bg-sky-600 hover:bg-sky-500 px-3 py-1.5 text-[11px] font-semibold text-white transition cursor-pointer"
                    >
                      Pakai
                    </button>
                  </form>
                </div>

                <div className={inPopup ? "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3" : "grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2"}>
                  {BACKGROUND_PRESETS.map((preset) => {
                    const active = effectivePreviewState.backgroundId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setBackground(preset.id)}
                        className={`group relative overflow-hidden rounded-xl border text-left transition cursor-pointer ${
                          active
                            ? 'border-sky-500 ring-2 ring-sky-400/40'
                            : 'border-slate-200 dark:border-neutral-800 hover:border-slate-400 dark:hover:border-neutral-600'
                        }`}
                      >
                        <div
                          className={inPopup ? "h-20 w-full relative overflow-hidden" : "h-12 w-full relative overflow-hidden"}
                          style={{ background: preset.previewGradient }}
                        >
                          {(preset.thumbnailUrl || preset.youtubeId) ? (
                            <>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={
                                  preset.thumbnailUrl ||
                                  `https://i.ytimg.com/vi/${preset.youtubeId}/mqdefault.jpg`
                                }
                                alt={preset.name}
                                loading="lazy"
                                className="h-full w-full object-cover"
                              />
                              <span className="absolute bottom-1 left-1 rounded bg-black/75 px-1.5 py-0.5 text-[9px] font-bold text-white tracking-wide">
                                {preset.youtubeId ? 'YT' : 'HD'}
                              </span>
                            </>
                          ) : preset.mood === 'Motion HD' ? (
                            <span className="absolute bottom-1 left-1 rounded bg-black/75 px-1.5 py-0.5 text-[9px] font-bold text-sky-300 tracking-wide">
                              MOTION
                            </span>
                          ) : null}
                          {active && (
                            <span className="absolute top-1.5 right-1.5 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-sky-500 text-white">
                              <Check className="h-3 w-3 stroke-[3]" />
                            </span>
                          )}
                        </div>
                        <div className="bg-white dark:bg-neutral-900/95 px-2.5 py-1.5">
                          <p className="text-[11px] font-semibold text-slate-900 dark:text-neutral-100 truncate">
                            {preset.name}
                          </p>
                          <p className="text-[10px] text-slate-500 dark:text-neutral-400 truncate">
                            {preset.subtitle}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Quick Links to Free Church Motion Background Libraries */}
                <div className="rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900/60 p-2.5 space-y-1.5">
                  <span className="block text-[10px] font-semibold text-slate-500 dark:text-neutral-400">
                    Sumber Video Background Gereja Gratis (salin link YouTube atau download lalu Upload File):
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: 'Motion Bolt', url: 'https://www.youtube.com/@motionbolt' },
                      { label: 'SundayLoops', url: 'https://www.youtube.com/@SundayLoops' },
                      { label: 'Ministry Designs', url: 'https://www.ministrydesigns.media' },
                      { label: 'Visual Revival', url: 'https://www.visualrevival.com/free-media' },
                      { label: 'StoryLoop', url: 'https://storyloop.com/free-motion-backgrounds/' },
                      { label: 'Isaac Rees', url: 'https://www.isaacrees.com/free-library' },
                    ].map((site) => (
                      <a
                        key={site.label}
                        href={site.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-neutral-700/90 bg-white dark:bg-neutral-950 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:text-neutral-300 hover:border-sky-500 hover:text-sky-700 dark:hover:text-sky-300 transition"
                      >
                        {site.label}
                        <ExternalLink className="h-2.5 w-2.5 opacity-70" />
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            ) : studioTab === 'typography' ? (
              /* SAMBUTAN & PENGATURAN TEKS */
              <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-5 text-xs">
                {/* Teks Layar Sambutan — clean native settings style */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h4 className="text-xs font-semibold text-slate-900 dark:text-neutral-100">
                        Teks Layar Sambutan
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-neutral-500 mt-0.5">
                        Ditampilkan di proyektor saat mode Sambutan aktif
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setProjectionMode('logo')}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-medium transition cursor-pointer shrink-0 ${
                        liveState.mode === 'logo'
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-neutral-950'
                          : 'border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800'
                      }`}
                    >
                      {liveState.mode === 'logo' ? 'Sedang Tayang' : 'Tampilkan'}
                    </button>
                  </div>

                  <div className={`grid gap-2.5 ${inPopup ? 'sm:grid-cols-2' : 'grid-cols-1'}`}>
                    <div className="space-y-1">
                      <label className="block text-[11px] font-medium text-slate-500 dark:text-neutral-400">
                        Judul Utama
                      </label>
                      <input
                        type="text"
                        value={effectivePreviewState.typography.churchName}
                        onChange={(e) => updateTypography({ churchName: e.target.value })}
                        placeholder="Selamat Beribadah"
                        className="w-full rounded-md border border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-neutral-950 px-3 py-2 text-xs text-slate-900 dark:text-neutral-100 placeholder-slate-400 dark:placeholder-neutral-600 focus:border-slate-400 dark:focus:border-neutral-600 focus:bg-white dark:focus:bg-neutral-950 focus:outline-none transition"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[11px] font-medium text-slate-500 dark:text-neutral-400">
                        Subjudul
                      </label>
                      <input
                        type="text"
                        value={effectivePreviewState.typography.welcomeMessage}
                        onChange={(e) => updateTypography({ welcomeMessage: e.target.value })}
                        placeholder="Tuhan Yesus Memberkati"
                        className="w-full rounded-md border border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-neutral-950 px-3 py-2 text-xs text-slate-900 dark:text-neutral-100 placeholder-slate-400 dark:placeholder-neutral-600 focus:border-slate-400 dark:focus:border-neutral-600 focus:bg-white dark:focus:bg-neutral-950 focus:outline-none transition"
                      />
                    </div>
                  </div>
                </div>

                {/* Pengaturan Tipografi & Kontras */}
                <div className="border-t border-slate-200 dark:border-neutral-800/80 pt-4 space-y-4">
                  <div className={`grid gap-4 ${inPopup ? 'sm:grid-cols-2' : 'grid-cols-1'}`}>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-medium text-slate-600 dark:text-neutral-400">
                          Ukuran Huruf Lirik
                        </span>
                        <span className="font-mono tabular-nums text-[11px] font-medium text-slate-700 dark:text-neutral-300 bg-slate-100 dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded px-1.5 py-0.5">
                          {Math.round(effectivePreviewState.typography.fontSize * 12)}px
                        </span>
                      </div>
                      <input
                        type="range"
                        min={3.0}
                        max={7.2}
                        step={0.2}
                        value={effectivePreviewState.typography.fontSize}
                        onChange={(e) => updateTypography({ fontSize: parseFloat(e.target.value) })}
                        className="w-full h-1.5 accent-slate-900 dark:accent-neutral-200 cursor-pointer"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-medium text-slate-600 dark:text-neutral-400">
                          Gelapkan Background
                        </span>
                        <span className="font-mono tabular-nums text-[11px] font-medium text-slate-700 dark:text-neutral-300 bg-slate-100 dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded px-1.5 py-0.5">
                          {Math.round(effectivePreviewState.typography.overlayOpacity * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={0.82}
                        step={0.04}
                        value={effectivePreviewState.typography.overlayOpacity}
                        onChange={(e) =>
                          updateTypography({ overlayOpacity: parseFloat(e.target.value) })
                        }
                        className="w-full h-1.5 accent-slate-900 dark:accent-neutral-200 cursor-pointer"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-neutral-400">
                        Posisi Teks
                      </label>
                      <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 dark:bg-neutral-900 p-1 border border-slate-200/80 dark:border-neutral-800">
                        <button
                          type="button"
                          onClick={() => updateTypography({ textAlign: 'center' })}
                          className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-[11px] font-medium transition cursor-pointer ${
                            effectivePreviewState.typography.textAlign === 'center'
                              ? 'bg-white dark:bg-neutral-800 text-slate-900 dark:text-white shadow-xs'
                              : 'text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-neutral-200'
                          }`}
                        >
                          <AlignCenter className="h-3.5 w-3.5" />
                          <span>Tengah</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => updateTypography({ textAlign: 'left' })}
                          className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-[11px] font-medium transition cursor-pointer ${
                            effectivePreviewState.typography.textAlign === 'left'
                              ? 'bg-white dark:bg-neutral-800 text-slate-900 dark:text-white shadow-xs'
                              : 'text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-neutral-200'
                          }`}
                        >
                          <AlignLeft className="h-3.5 w-3.5" />
                          <span>Kiri</span>
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-neutral-400">
                        Animasi Pindah Slide
                      </label>
                      <select
                        value={effectivePreviewState.typography.transition}
                        onChange={(e) =>
                          updateTypography({ transition: e.target.value as TransitionOption })
                        }
                        className="w-full h-[36px] rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 px-2.5 text-xs text-slate-900 dark:text-neutral-100 focus:border-slate-400 dark:focus:border-neutral-600 focus:outline-none cursor-pointer"
                      >
                        <option value="fade">Fade Halus</option>
                        <option value="slide">Slide Naik</option>
                        <option value="zoom">Zoom Halus</option>
                        <option value="none">Tanpa Animasi</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-neutral-400">
                      Bayangan / Garis Tepi Teks
                    </label>
                    <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 dark:bg-neutral-900 p-1 border border-slate-200/80 dark:border-neutral-800">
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
                          className={`rounded-md py-1.5 text-[11px] font-medium transition cursor-pointer ${
                            effectivePreviewState.typography.textShadow === s.id
                              ? 'bg-white dark:bg-neutral-800 text-slate-900 dark:text-white shadow-xs'
                              : 'text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-neutral-200'
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-200 dark:border-neutral-800/90 divide-y divide-slate-200 dark:divide-neutral-800/90 overflow-hidden bg-slate-50/50 dark:bg-neutral-950/50">
                    <button
                      type="button"
                      onClick={() =>
                        updateTypography({ uppercase: !effectivePreviewState.typography.uppercase })
                      }
                      className="w-full flex items-center justify-between px-3 py-2.5 text-left hover:bg-slate-100/70 dark:hover:bg-neutral-900/60 transition cursor-pointer"
                    >
                      <span className="text-xs font-medium text-slate-700 dark:text-neutral-300">
                        Huruf Besar Semua (ALL CAPS)
                      </span>
                      <span
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                          effectivePreviewState.typography.uppercase
                            ? 'bg-slate-900 dark:bg-white'
                            : 'bg-slate-300 dark:bg-neutral-800'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform ${
                            effectivePreviewState.typography.uppercase
                              ? 'translate-x-4.5 bg-white dark:bg-neutral-950'
                              : 'translate-x-0.5 bg-white dark:bg-neutral-400'
                          }`}
                        />
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateTypography({
                          showSongMeta: !effectivePreviewState.typography.showSongMeta,
                        })
                      }
                      className="w-full flex items-center justify-between px-3 py-2.5 text-left hover:bg-slate-100/70 dark:hover:bg-neutral-900/60 transition cursor-pointer"
                    >
                      <span className="text-xs font-medium text-slate-700 dark:text-neutral-300">
                        Tampilkan Judul Lagu di Pojok Bawah
                      </span>
                      <span
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                          effectivePreviewState.typography.showSongMeta
                            ? 'bg-slate-900 dark:bg-white'
                            : 'bg-slate-300 dark:bg-neutral-800'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform ${
                            effectivePreviewState.typography.showSongMeta
                              ? 'translate-x-4.5 bg-white dark:bg-neutral-950'
                              : 'translate-x-0.5 bg-white dark:bg-neutral-400'
                          }`}
                        />
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            ) : studioTab === 'announcements' ? (
              /* PENGUMUMAN (WARTA JEMAAT, PERSEMBAHAN, INFO BEBAS + QRIS/GAMBAR) */
              <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-neutral-400">
                    Warta Jemaat, Persembahan &amp; Info Bebas
                  </span>
                  <button
                    type="button"
                    onClick={handleAddAnnouncement}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 dark:bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-white dark:text-neutral-950 hover:bg-emerald-500 transition cursor-pointer shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Tambah
                  </button>
                </div>

                {announcements.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 dark:border-neutral-800 p-5 text-center text-slate-500 space-y-1.5">
                    <Megaphone className="h-6 w-6 mx-auto text-slate-400 dark:text-neutral-600" />
                    <p className="font-semibold text-slate-700 dark:text-neutral-300">
                      Belum ada pengumuman
                    </p>
                    <p className="text-[11px]">
                      Klik <strong>+ Tambah</strong> untuk membuat warta jemaat atau info persembahan.
                    </p>
                  </div>
                ) : (
                  announcements.map((item, idx) => {
                    const isLiveAnn =
                      liveState.contentType === 'announcement' &&
                      liveState.songId === `ann:${item.id}` &&
                      liveState.mode === 'live';
                    const isEditing = editingAnnId === item.id;

                    return (
                      <div
                        key={item.id}
                        className={`rounded-xl border p-2.5 space-y-2 transition ${
                          isLiveAnn
                            ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-500/10'
                            : 'border-slate-200 dark:border-neutral-800/80 bg-slate-50/60 dark:bg-neutral-900/45 hover:border-emerald-400/70 dark:hover:border-neutral-700'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div
                            onClick={() => {
                              if (!isEditing) {
                                projectAnnouncement(item, idx, announcements.length, false);
                              }
                            }}
                            className={`min-w-0 flex-1 ${!isEditing ? 'cursor-pointer' : ''}`}
                          >
                            <div className="flex items-center gap-1.5">
                              {isLiveAnn && (
                                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                              )}
                              <p className="font-bold text-slate-900 dark:text-white truncate">
                                {item.title || 'Tanpa Judul'}
                              </p>
                            </div>
                            {!isEditing && (
                              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-neutral-400 line-clamp-2 whitespace-pre-line">
                                {item.body}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                projectAnnouncement(item, idx, announcements.length, true)
                              }
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10.5px] font-bold transition cursor-pointer ${
                                isLiveAnn
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-emerald-600/90 dark:bg-emerald-500 text-white dark:text-neutral-950 hover:bg-emerald-500'
                              }`}
                            >
                              <Play className="h-3 w-3 fill-current" />
                              Tayangkan
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingAnnId(isEditing ? null : item.id)}
                              title={isEditing ? 'Selesai edit' : 'Edit isi pengumuman'}
                              className={`rounded-md p-1 transition cursor-pointer ${
                                isEditing
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-slate-400 hover:text-slate-900 dark:hover:text-white'
                              }`}
                            >
                              {isEditing ? (
                                <Check className="h-3.5 w-3.5" />
                              ) : (
                                <Edit3 className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteAnnouncement(item.id)}
                              title="Hapus pengumuman"
                              className="rounded-md p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {isEditing && (
                          <div className="space-y-2 pt-1.5 border-t border-slate-200 dark:border-neutral-800">
                            <input
                              type="text"
                              value={item.title}
                              onChange={(e) =>
                                handleUpdateAnnouncement(item.id, { title: e.target.value })
                              }
                              placeholder="Judul (misal: Warta Jemaat, Persembahan)"
                              className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
                            />
                            <textarea
                              rows={4}
                              value={item.body}
                              onChange={(e) =>
                                handleUpdateAnnouncement(item.id, { body: e.target.value })
                              }
                              placeholder="Tulis isi warta jemaat, jadwal ibadah, rekening persembahan, dll..."
                              className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none resize-y"
                            />
                            <input
                              type="text"
                              value={item.footer || ''}
                              onChange={(e) =>
                                handleUpdateAnnouncement(item.id, { footer: e.target.value })
                              }
                              placeholder="Catatan bawah opsional (misal: ayat / nama gereja)"
                              className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-[11px] text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
                            />
                            <div className="flex items-center justify-between gap-2">
                              <label className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-neutral-200 hover:border-amber-500 transition cursor-pointer">
                                <Upload className="h-3 w-3 text-amber-500" />
                                {item.imageUrl ? 'Ganti Gambar / QRIS' : 'Upload Gambar / QRIS'}
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={(e) => handleUploadAnnouncementImage(item.id, e)}
                                />
                              </label>
                              {item.imageUrl && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdateAnnouncement(item.id, { imageUrl: undefined })
                                  }
                                  className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                                >
                                  Hapus Gambar
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            ) : (
              /* COUNTDOWN IBADAH (5 / 10 / 15 MENIT + WELCOME) */
              <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3.5 text-xs">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                      Countdown Menuju Ibadah
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                      Hitung mundur sinkron otomatis ke proyektor &amp; 100% jalan offline.
                    </p>
                  </div>
                  {liveState.contentType === 'countdown' && liveState.mode === 'live' && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={togglePauseLiveCountdown}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-2.5 py-1 text-[11px] font-semibold text-slate-800 dark:text-neutral-200 hover:border-sky-500 transition cursor-pointer"
                      >
                        {liveState.countdownPaused ? (
                          <>
                            <Play className="h-3 w-3 text-emerald-500" />
                            Lanjut
                          </>
                        ) : (
                          <>
                            <Pause className="h-3 w-3 text-amber-500" />
                            Jeda
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => startCountdownLive(countdownMinutes)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-2.5 py-1 text-[11px] font-semibold text-slate-800 dark:text-neutral-200 hover:border-sky-500 transition cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Ulang
                      </button>
                    </div>
                  )}
                </div>

                {/* Preset Durations */}
                <div className="space-y-1.5">
                  <span className="block text-[10.5px] font-semibold text-slate-500 dark:text-neutral-400">
                    Pilih Durasi Cepat
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[3, 5, 10, 15].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setCountdownMinutes(m)}
                        className={`rounded-lg border px-3 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                          countdownMinutes === m
                            ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                            : 'border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-slate-700 dark:text-neutral-300 hover:border-sky-400'
                        }`}
                      >
                        {m} Menit
                      </button>
                    ))}
                    <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-2.5 py-1">
                      <input
                        type="number"
                        min={1}
                        max={180}
                        value={countdownMinutes}
                        onChange={(e) =>
                          setCountdownMinutes(
                            Math.max(1, Math.min(180, parseInt(e.target.value, 10) || 1))
                          )
                        }
                        aria-label="Durasi custom menit"
                        className="w-12 bg-transparent text-center text-xs font-bold text-slate-900 dark:text-white focus:outline-none"
                      />
                      <span className="text-[10.5px] text-slate-500 dark:text-neutral-400">mnt</span>
                    </div>
                  </div>
                </div>

                {/* Title & Subtitle */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="block text-[10.5px] font-semibold text-slate-500 dark:text-neutral-400">
                      Judul Atas
                    </label>
                    <input
                      type="text"
                      value={countdownTitle}
                      onChange={(e) => setCountdownTitle(e.target.value)}
                      placeholder="IBADAH SEGERA DIMULAI"
                      className="w-full rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-neutral-100 focus:border-sky-500 focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[10.5px] font-semibold text-slate-500 dark:text-neutral-400">
                      Pesan Bawah
                    </label>
                    <input
                      type="text"
                      value={countdownSubtitle}
                      onChange={(e) => setCountdownSubtitle(e.target.value)}
                      placeholder="Selamat Datang • Tuhan Yesus Memberkati"
                      className="w-full rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-neutral-100 focus:border-sky-500 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Quick Motion Background Pairings */}
                <div className="space-y-1.5">
                  <span className="block text-[10.5px] font-semibold text-slate-500 dark:text-neutral-400">
                    Pasangkan Background Motion
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'light-rings-welcome', label: 'Light Rings Welcome' },
                        { id: 'neon-liquid-waves', label: 'Neon Liquid Waves' },
                        { id: 'worship-light-beams', label: 'Cathedral Beams' },
                        { id: 'violet-silk-flow', label: 'Violet Silk Flow' },
                      ] as const
                    ).map((bgOpt) => (
                      <button
                        key={bgOpt.id}
                        type="button"
                        onClick={() => setBackground(bgOpt.id)}
                        className={`rounded-lg border px-2.5 py-1 text-[10.5px] font-semibold transition cursor-pointer ${
                          effectivePreviewState.backgroundId === bgOpt.id
                            ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                            : 'border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-slate-600 dark:text-neutral-300 hover:border-sky-400'
                        }`}
                      >
                        {bgOpt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => stageCountdown(countdownMinutes)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 px-3.5 py-2 text-xs font-bold text-sky-700 dark:text-sky-300 transition cursor-pointer"
                  >
                    <Timer className="h-3.5 w-3.5" />
                    Siapkan di Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => startCountdownLive(countdownMinutes)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-bold text-white transition cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Mulai Countdown (Live)
                  </button>
                </div>
              </div>
            )}
    </>
  );

  if (!hydrated) {
    return (
      <div className="h-screen w-screen bg-slate-50 dark:bg-[#000000] flex items-center justify-center text-slate-500 dark:text-neutral-400 text-sm gap-2">
        <Loader2 className="h-5 w-5 animate-spin text-amber-500" />
        Memuat Worshell...
      </div>
    );
  }

  return (
    <div
      onDragEnter={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        dragCounterRef.current += 1;
        setIsDraggingFile(true);
      }}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
      }}
      onDragLeave={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
        if (dragCounterRef.current === 0) {
          setIsDraggingFile(false);
        }
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        dragCounterRef.current = 0;
        setIsDraggingFile(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          void handleFilesAdded(e.dataTransfer.files);
        }
      }}
      className="relative h-screen w-screen overflow-hidden flex flex-col bg-slate-100 dark:bg-[#000000] text-slate-900 dark:text-neutral-100 transition-colors duration-200"
    >
      {/* Hidden File Inputs */}
      <input
        ref={importInputRef}
        type="file"
        multiple
        accept="application/json,.json,.txt,.lrc,.db,.mb,.ewsx,.ews,.rtf,.xml"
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
      <input
        ref={mediaUploadInputRef}
        type="file"
        multiple
        accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation,image/*,video/mp4,video/webm,video/quicktime"
        onChange={handleMediaInputChange}
        className="hidden"
      />

      {/* GLOBAL DRAG & DROP OVERLAY FOR PPT, IMAGES & VIDEOS */}
      {isDraggingFile && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-6 pointer-events-none">
          <div className="w-full max-w-lg rounded-2xl border-2 border-dashed border-amber-400 bg-neutral-950/95 px-8 py-10 text-center shadow-2xl space-y-3">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400">
              <Upload className="h-7 w-7" />
            </div>
            <p className="text-lg font-bold text-white">
              Lepaskan File PPT atau Media di Sini
            </p>
            <p className="text-xs text-slate-300 leading-relaxed">
              Mendukung PowerPoint (<strong>.pptx</strong>), Gambar (<strong>PNG, JPG, WebP</strong>), dan Video (<strong>MP4, WebM</strong>) — langsung tampil di layar proyektor!
            </p>
          </div>
        </div>
      )}

      {/* TOP HEADER BAR */}
      <header className="h-14 shrink-0 border-b border-slate-200 dark:border-neutral-800/90 bg-white/95 dark:bg-[#080808]/95 backdrop-blur-md px-4 flex items-center justify-between gap-3 z-30 shadow-xs">
        {/* Brand + Desktop Menu Bar + Live Status */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="flex items-center gap-2.5 shrink-0">
            <WorshellLogo className="h-9 w-9 shrink-0 shadow-sm shadow-sky-500/25 rounded-lg" />
            <div className="font-bold text-[17px] tracking-tight text-slate-900 dark:text-white flex items-baseline gap-1.5">
              Worshell
              <span className="hidden xl:inline-block text-[11px] font-extrabold tracking-wider text-sky-600 dark:text-sky-400">
                MULTIMEDIA
              </span>
            </div>
          </div>

          {/* Desktop-Style Dropdown Menu Bar (File, Jadwal, Lagu, Live, Pengaturan) */}
          <nav
            ref={topMenuRef}
            aria-label="Menu Utama"
            className="hidden md:flex items-center gap-0.5 ml-1"
          >
            {(
              [
                { id: 'file', label: 'File' },
                { id: 'schedule', label: 'Jadwal' },
                { id: 'songs', label: 'Lagu' },
                { id: 'live', label: 'Live' },
                { id: 'settings', label: 'Pengaturan' },
              ] as const
            ).map((menu) => {
              const isOpen = openTopMenu === menu.id;
              return (
                <div
                  key={menu.id}
                  className="relative"
                  onMouseEnter={() => {
                    if (topMenuCloseTimerRef.current) {
                      clearTimeout(topMenuCloseTimerRef.current);
                      topMenuCloseTimerRef.current = null;
                    }
                    setOpenTopMenu(menu.id);
                  }}
                  onMouseLeave={() => {
                    if (topMenuCloseTimerRef.current) {
                      clearTimeout(topMenuCloseTimerRef.current);
                    }
                    topMenuCloseTimerRef.current = setTimeout(() => {
                      setOpenTopMenu((prev) => (prev === menu.id ? null : prev));
                    }, 160);
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setOpenTopMenu(isOpen ? null : menu.id)}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                      isOpen
                        ? 'bg-slate-200 dark:bg-neutral-800 text-slate-950 dark:text-white'
                        : 'text-slate-600 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-800/70 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    {menu.label}
                  </button>

                  {isOpen && (
                    <div className="absolute left-0 top-full pt-1.5 z-50">
                      <div className="w-64 rounded-xl border border-slate-200 dark:border-neutral-700/90 bg-white dark:bg-[#121212] p-1.5 shadow-2xl text-xs">
                      {menu.id === 'file' && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenTopMenu(null);
                              handleNewSchedule();
                            }}
                            className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                          >
                            <span>Jadwal Baru</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenTopMenu(null);
                              setEasyWorshipModalOpen(true);
                            }}
                            className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                          >
                            <span>Import Lagu &amp; File...</span>
                            <kbd className="rounded bg-slate-100 dark:bg-neutral-800 px-1.5 py-0.5 text-[10px] font-mono text-slate-500 dark:text-neutral-400">
                              Ctrl+O
                            </kbd>
                          </button>
                          <div className="my-1 border-t border-slate-200 dark:border-neutral-800" />
                          <button
                            type="button"
                            onClick={() => {
                              setOpenTopMenu(null);
                              handleExportScheduleOnly();
                            }}
                            className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                          >
                            <span>Simpan Jadwal Ibadah (.json)</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenTopMenu(null);
                              handleExportBackup();
                            }}
                            className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                          >
                            <span>Simpan Backup Lengkap</span>
                            <kbd className="rounded bg-slate-100 dark:bg-neutral-800 px-1.5 py-0.5 text-[10px] font-mono text-slate-500 dark:text-neutral-400">
                              Ctrl+S
                            </kbd>
                          </button>
                          <div className="my-1 border-t border-slate-200 dark:border-neutral-800" />
                          <button
                            type="button"
                            onClick={() => {
                              setOpenTopMenu(null);
                              mediaUploadInputRef.current?.click();
                            }}
                            className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                          >
                            <span>Upload PPT (.pptx) &amp; Media...</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenTopMenu(null);
                              bgUploadInputRef.current?.click();
                            }}
                            className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                          >
                            <span>Upload Background Video / Gambar...</span>
                          </button>
                        </>
                      )}

                      {menu.id === 'schedule' && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenTopMenu(null);
                              setLeftTab('schedule');
                            }}
                            className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                          >
                            <span>Buka Tab Jadwal ({scheduleSongs.length})</span>
                          </button>
                          <button
                            type="button"
                            disabled={!selectedSong}
                            onClick={() => {
                              setOpenTopMenu(null);
                              if (selectedSong) toggleInSchedule(selectedSong);
                            }}
                            className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 disabled:opacity-40 transition cursor-pointer"
                          >
                            <span>
                              {isSelectedInSchedule
                                ? 'Hapus Lagu Ini dari Jadwal'
                                : 'Tambah Lagu Ini ke Jadwal'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenTopMenu(null);
                              handleStartFirstScheduleSong();
                            }}
                            className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                          >
                            <span>Mulai dari Lagu Pertama</span>
                          </button>
                          <div className="my-1 border-t border-slate-200 dark:border-neutral-800" />
                          <button
                            type="button"
                            onClick={() => {
                              setOpenTopMenu(null);
                              handleNewSchedule();
                            }}
                            className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition cursor-pointer"
                          >
                            <span>Kosongkan Jadwal</span>
                          </button>
                        </>
                      )}

                      {menu.id === 'songs' && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenTopMenu(null);
                              setEditingReferenceUrl(undefined);
                              setEditingSong(null);
                            }}
                            className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                          >
                            <span>Tambah Lagu Baru</span>
                          </button>
                          <button
                            type="button"
                            disabled={!selectedSong}
                            onClick={() => {
                              setOpenTopMenu(null);
                              if (selectedSong) {
                                setEditingReferenceUrl(undefined);
                                setEditingSong(selectedSong);
                              }
                            }}
                            className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 disabled:opacity-40 transition cursor-pointer"
                          >
                            <span>Edit Lirik Lagu Ini</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenTopMenu(null);
                              setLeftTab('songs');
                              setCenterView('song');
                              setTimeout(() => searchInputRef.current?.focus(), 0);
                            }}
                            className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                          >
                            <span>Cari Lagu / Sepenggal Lirik</span>
                            <kbd className="rounded bg-slate-100 dark:bg-neutral-800 px-1.5 py-0.5 text-[10px] font-mono text-slate-500 dark:text-neutral-400">
                              Ctrl+F
                            </kbd>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenTopMenu(null);
                              setEasyWorshipModalOpen(true);
                            }}
                            className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                          >
                            <span>Import Lagu &amp; File...</span>
                          </button>
                          <div className="my-1 border-t border-slate-200 dark:border-neutral-800" />
                          <button
                            type="button"
                            onClick={() => {
                              setOpenTopMenu(null);
                              setLeftTab('bible');
                              setCenterView('bible');
                            }}
                            className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                          >
                            <span>Buka Alkitab (66 Kitab)</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenTopMenu(null);
                              setLeftTab('media');
                              if (pptDecks.length > 0) setCenterView('ppt');
                            }}
                            className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                          >
                            <span>Buka Tab PPT &amp; Media</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenTopMenu(null);
                              setStudioTab('announcements');
                            }}
                            className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                          >
                            <span>Buka Pengumuman / Warta</span>
                          </button>
                        </>
                      )}

                      {menu.id === 'live' && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenTopMenu(null);
                              void openExternalProjectorWindow();
                            }}
                            className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                          >
                            <span>
                              {isDesktopApp
                                ? desktopDisplayCount > 1
                                  ? `Kirim ke Monitor 2 (${desktopDisplayCount} Layar)`
                                  : 'Buka Jendela Proyektor Manual'
                                : 'Kirim ke Monitor 2 (Proyektor)'}
                            </span>
                          </button>
                          {isDesktopApp && projectorConnected && (
                            <button
                              type="button"
                              onClick={() => {
                                setOpenTopMenu(null);
                                void window.worshellDesktop?.closeProjector();
                              }}
                              className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition cursor-pointer"
                            >
                              <span>Tutup Layar Proyektor Monitor 2</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setOpenTopMenu(null);
                              void toggleSingleScreenFullscreen();
                            }}
                            className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                          >
                            <span>Fullscreen di Layar Ini</span>
                          </button>
                          <div className="my-1 border-t border-slate-200 dark:border-neutral-800" />
                          <button
                            type="button"
                            onClick={() => {
                              setOpenTopMenu(null);
                              setProjectionMode('live');
                            }}
                            className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                          >
                            <span>Tampilkan Lirik</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenTopMenu(null);
                              setProjectionMode('clear');
                            }}
                            className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                          >
                            <span>Clear Teks</span>
                            <kbd className="rounded bg-slate-100 dark:bg-neutral-800 px-1.5 py-0.5 text-[10px] font-mono text-slate-500 dark:text-neutral-400">
                              C
                            </kbd>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenTopMenu(null);
                              setProjectionMode('logo');
                            }}
                            className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                          >
                            <span>Layar Sambutan</span>
                            <kbd className="rounded bg-slate-100 dark:bg-neutral-800 px-1.5 py-0.5 text-[10px] font-mono text-slate-500 dark:text-neutral-400">
                              L
                            </kbd>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenTopMenu(null);
                              setProjectionMode('black');
                            }}
                            className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                          >
                            <span>Layar Gelap</span>
                            <kbd className="rounded bg-slate-100 dark:bg-neutral-800 px-1.5 py-0.5 text-[10px] font-mono text-slate-500 dark:text-neutral-400">
                              B
                            </kbd>
                          </button>
                          <div className="my-1 border-t border-slate-200 dark:border-neutral-800" />
                          <button
                            type="button"
                            onClick={() => {
                              setOpenTopMenu(null);
                              stepLiveSlide(-1);
                            }}
                            className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                          >
                            <span>Slide Sebelumnya</span>
                            <kbd className="rounded bg-slate-100 dark:bg-neutral-800 px-1.5 py-0.5 text-[10px] font-mono text-slate-500 dark:text-neutral-400">
                              ←
                            </kbd>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenTopMenu(null);
                              stepLiveSlide(1);
                            }}
                            className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                          >
                            <span>Slide Berikutnya</span>
                            <kbd className="rounded bg-slate-100 dark:bg-neutral-800 px-1.5 py-0.5 text-[10px] font-mono text-slate-500 dark:text-neutral-400">
                              →
                            </kbd>
                          </button>
                        </>
                      )}

                      {menu.id === 'settings' && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenTopMenu(null);
                              toggleTheme();
                            }}
                            className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                          >
                            <span>Tema Tampilan</span>
                            <span className="text-[10.5px] font-semibold text-amber-600 dark:text-amber-400">
                              {theme === 'dark' ? 'Hitam' : 'Terang'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateTypography({
                                showSongMeta: !liveState.typography.showSongMeta,
                              })
                            }
                            className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                          >
                            <span>Judul Lagu di Pojok Layar</span>
                            <span
                              className={`text-[10.5px] font-semibold ${
                                liveState.typography.showSongMeta
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-slate-400 dark:text-neutral-500'
                              }`}
                            >
                              {liveState.typography.showSongMeta ? 'Aktif' : 'Mati'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateTypography({
                                uppercase: !liveState.typography.uppercase,
                              })
                            }
                            className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                          >
                            <span>Huruf Besar (ALL CAPS)</span>
                            <span
                              className={`text-[10.5px] font-semibold ${
                                liveState.typography.uppercase
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-slate-400 dark:text-neutral-500'
                              }`}
                            >
                              {liveState.typography.uppercase ? 'Aktif' : 'Mati'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateTypography({
                                textAlign:
                                  liveState.typography.textAlign === 'center' ? 'left' : 'center',
                              })
                            }
                            className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                          >
                            <span>Posisi Teks Proyektor</span>
                            <span className="text-[10.5px] font-semibold text-slate-600 dark:text-neutral-300">
                              {liveState.typography.textAlign === 'center' ? 'Tengah' : 'Rata Kiri'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenTopMenu(null);
                              updateTypography(
                                {
                                  fontFamily: 'sans',
                                  fontSize: DEFAULT_TYPOGRAPHY.fontSize,
                                  textColor: '#ffffff',
                                  textAlign: 'center',
                                  uppercase: false,
                                  textShadow: 'strong',
                                  overlayOpacity: DEFAULT_TYPOGRAPHY.overlayOpacity,
                                },
                                'Pengaturan teks dikembalikan ke default'
                              );
                            }}
                            className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                          >
                            <span>Reset Pengaturan Default</span>
                          </button>
                          <div className="my-1 border-t border-slate-200 dark:border-neutral-800" />
                          <div className="px-3 pt-1 pb-0.5">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-neutral-500">
                              Worshell Cloud
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenTopMenu(null);
                              setCloudModalOpen(true);
                            }}
                            className="w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                          >
                            <span className="inline-flex items-center gap-2 min-w-0">
                              <Cloud className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                              <span className="font-medium truncate">
                                {cloudUser ? 'Akun Cloud & Sinkronisasi' : 'Masuk / Sinkron Cloud'}
                              </span>
                            </span>
                            <span
                              className={`text-[10px] font-semibold shrink-0 ${
                                cloudUser
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-slate-400 dark:text-neutral-500'
                              }`}
                            >
                              {cloudUser ? 'Aktif' : 'Offline'}
                            </span>
                          </button>
                          <div className="my-1 border-t border-slate-200 dark:border-neutral-800" />
                          <div className="px-3 pt-1 pb-0.5">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-neutral-500">
                              Aplikasi Desktop
                            </p>
                          </div>
                          <a
                            href="https://github.com/yoelsiahaan551/worshipFlow/releases/latest/download/Worshell-Setup-1.0.0.exe"
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => {
                              setOpenTopMenu(null);
                              showToast(
                                isDesktopApp
                                  ? 'Mengunduh installer versi terbaru Worshell (.exe)...'
                                  : 'Mengunduh Worshell-Setup-1.0.0.exe — buka file setelah selesai untuk install!'
                              );
                            }}
                            className="w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition"
                          >
                            <span className="inline-flex items-center gap-2 min-w-0">
                              <Download className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                              <span className="font-medium truncate">
                                {isDesktopApp
                                  ? 'Unduh Ulang / Update (.exe)'
                                  : 'Install Aplikasi Windows (.exe)'}
                              </span>
                            </span>
                            <span className="text-[10px] font-semibold text-sky-600 dark:text-sky-400 shrink-0">
                              Win
                            </span>
                          </a>
                          <div className="my-1 border-t border-slate-200 dark:border-neutral-800" />
                          <div className="px-3 pt-1 pb-0.5">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-neutral-500">
                              Bantuan
                            </p>
                          </div>
                          <a
                            href="mailto:yoelsiahaan111@gmail.com"
                            onClick={() => {
                              void navigator.clipboard?.writeText('yoelsiahaan111@gmail.com');
                              setOpenTopMenu(null);
                              showToast('Email yoelsiahaan111@gmail.com disalin!');
                            }}
                            className="w-full flex items-center gap-2 rounded-lg px-3 py-1.5 text-left text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition"
                          >
                            <Mail className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                            <span className="truncate">yoelsiahaan111@gmail.com</span>
                          </a>
                          <div className="my-1 border-t border-slate-200 dark:border-neutral-800" />
                          <div className="px-3 py-1.5 space-y-0.5">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-semibold text-slate-800 dark:text-neutral-200">
                                Worshell Multimedia
                              </span>
                              <span className="text-[10px] text-slate-500 dark:text-neutral-500">
                                v1.0.0
                              </span>
                            </div>
                            <p className="text-[10.5px] text-slate-500 dark:text-neutral-400">
                              Dibuat oleh{' '}
                              <span className="font-semibold text-slate-700 dark:text-neutral-200">
                                Yoel Siahaan
                              </span>
                            </p>
                          </div>
                        </>
                      )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          {projectorConnected && (
            <>
              <div className="h-5 w-px bg-slate-200 dark:bg-neutral-800 hidden 2xl:block" />
              <div
                className={`hidden 2xl:inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 text-xs font-semibold ${
                  liveState.mode === 'live'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : liveState.mode === 'clear'
                    ? 'text-sky-600 dark:text-sky-400'
                    : liveState.mode === 'logo'
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-slate-500 dark:text-neutral-400'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    liveState.mode === 'live' ? 'bg-emerald-500 animate-pulse' : 'bg-current'
                  }`}
                />
                <span>
                  {liveState.mode === 'live'
                    ? 'Sedang Tayang'
                    : `Sedang Tayang • ${projectorModeLabel}`}
                </span>
              </div>
            </>
          )}
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Dark / Light Mode Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            title={theme === 'dark' ? 'Ganti ke Mode Terang (Light)' : 'Ganti ke Mode Gelap (Dark)'}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-200 dark:border-neutral-700/90 bg-slate-100 dark:bg-neutral-900 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-neutral-200 hover:bg-slate-200 dark:hover:bg-neutral-800 transition cursor-pointer"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="h-3.5 w-3.5 text-amber-400" />
                <span className="hidden lg:inline">Terang</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 text-indigo-600" />
                <span className="hidden lg:inline">Gelap</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingReferenceUrl(undefined);
              setEditingSong(null);
            }}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-200 dark:border-neutral-700/90 bg-white dark:bg-neutral-900 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-neutral-200 hover:border-amber-500 hover:text-amber-700 dark:hover:text-amber-300 transition cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Tambah Lagu</span>
          </button>

          <button
            type="button"
            onClick={handleExportBackup}
            title="Backup daftar lagu (.json)"
            className="hidden xl:inline-flex items-center rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-1.5 text-slate-600 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setEasyWorshipModalOpen(true)}
            title="Import lagu & file (.db, .mb, .ewsx, .rtf, .xml, .txt, .json)"
            className="hidden xl:inline-flex items-center rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-1.5 text-slate-600 dark:text-neutral-300 hover:border-sky-500 hover:text-sky-600 dark:hover:text-sky-400 transition cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={toggleSingleScreenFullscreen}
            title="Tampilkan Fullscreen di layar ini saja"
            className="hidden sm:inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-200 dark:border-neutral-700/90 bg-white dark:bg-neutral-900 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Fullscreen</span>
          </button>

          <button
            type="button"
            onClick={openProjectorWindow}
            className={`inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-bold shadow-md transition cursor-pointer ${
              projectorConnected
                ? 'bg-emerald-600 text-white shadow-emerald-600/20 hover:bg-emerald-500'
                : 'bg-red-600 text-white shadow-red-600/20 hover:bg-red-500'
            }`}
          >
            {projectorConnected ? (
              <>
                <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
                <span>Proyektor Sedang Tayang</span>
              </>
            ) : (
              <>
                <MonitorPlay className="h-4 w-4" />
                <span>Tayangkan ke Proyektor</span>
              </>
            )}
          </button>

          {/* Account / Worshell Cloud Profile Avatar Button */}
          <button
            type="button"
            onClick={() => setCloudModalOpen(true)}
            aria-label={
              cloudUser
                ? `Akun Cloud: ${churchLabel || 'Gereja Saya'}`
                : 'Masuk / Akun Worshell Cloud'
            }
            title={
              cloudUser
                ? `${churchLabel || 'Gereja Saya'} (${cloudUser.email})`
                : 'Masuk Worshell Cloud untuk sinkron data antar komputer'
            }
            className={`group relative ml-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition cursor-pointer ${
              cloudUser
                ? 'border-slate-300 dark:border-neutral-600 hover:border-sky-500 dark:hover:border-sky-400'
                : 'border-slate-300 dark:border-neutral-700 hover:border-sky-500 dark:hover:border-sky-400'
            }`}
          >
            <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-slate-200 dark:bg-neutral-800 text-slate-500 dark:text-neutral-400 group-hover:text-slate-700 dark:group-hover:text-neutral-200 transition">
              <svg
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
                className="h-full w-full"
              >
                <circle cx="12" cy="8.6" r="4" />
                <path d="M3 24c.7-5.6 4.2-9.4 9-9.4s8.3 3.8 9 9.4H3Z" />
              </svg>
            </span>
            {syncStatus === 'syncing' ? (
              <span className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-white dark:bg-[#0a0a0a]">
                <Loader2 className="h-3 w-3 animate-spin text-sky-500" />
              </span>
            ) : cloudUser ? (
              <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#0a0a0a]" />
            ) : null}
          </button>
        </div>
      </header>

      {/* MAIN 3-COLUMN VANOWORSHIP-STYLE WORKSPACE: JADWAL & PUSTAKA | PRATINJAU | LIVE */}
      <div
        className={`flex-1 min-h-0 grid grid-cols-1 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-neutral-800/80 overflow-y-auto lg:overflow-hidden ${
          showPreviewPane
            ? 'lg:grid-cols-[270px_1fr_1fr] xl:grid-cols-[295px_1fr_1fr] 2xl:grid-cols-[320px_1fr_1fr]'
            : 'lg:grid-cols-[300px_1fr] xl:grid-cols-[330px_1fr]'
        }`}
      >
        {/* ================= KOLOM 1 (KIRI): JADWAL IBADAH (ATAS) + PUSTAKA & CARI LAGU GOOGLE-STYLE (BAWAH) ================= */}
        <section className="flex flex-col min-h-[420px] lg:min-h-0 bg-white dark:bg-[#060606] divide-y divide-slate-200 dark:divide-neutral-800/80">
          {/* TOP HALF: JADWAL IBADAH (ALWAYS VISIBLE LIKE VANOWORSHIP) */}
          <div className="flex flex-col h-[34%] min-h-[145px] shrink-0 bg-white dark:bg-[#060606]">
            <div className="shrink-0 px-3 py-2 flex items-center justify-between border-b border-slate-200/80 dark:border-neutral-800/70 bg-slate-50 dark:bg-[#0a0a0a]">
              <div className="flex items-center gap-1.5 min-w-0">
                <ListMusic className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-neutral-200 truncate">
                  Jadwal Ibadah
                </span>
                {scheduleSongs.length > 0 && (
                  <span className="rounded bg-sky-500/15 px-1.5 py-0.2 text-[10px] font-bold text-sky-600 dark:text-sky-400">
                    {scheduleSongs.length}
                  </span>
                )}
              </div>
              {scheduleSongs.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setScheduleIds([]);
                    saveScheduleIds([]);
                  }}
                  className="text-[10.5px] font-medium text-slate-400 hover:text-rose-500 transition cursor-pointer"
                >
                  Kosongkan
                </button>
              )}
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-2 py-1.5 space-y-0.5">
              {scheduleSongs.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center px-4 py-3 text-slate-400 dark:text-neutral-500 space-y-1">
                  <ListMusic className="h-5 w-5 opacity-50" />
                  <p className="text-[11px] font-medium text-slate-500 dark:text-neutral-400">
                    Jadwal masih kosong
                  </p>
                  <p className="text-[10px] leading-snug">
                    Klik <strong>+</strong> pada lagu di bawah untuk menambah urutan ibadah.
                  </p>
                </div>
              ) : (
                scheduleSongs.map((song, idx) => {
                  const isPreviewSelected = selectedSong?.id === song.id;
                  const isLive = liveState.songId === song.id && liveState.mode === 'live';

                  return (
                    <div
                      key={song.id}
                      onClick={() => {
                        setCenterView('song');
                        setSelectedSong(song);
                        if (!showPreviewPane) {
                          projectSlide(song, 0, true);
                        }
                      }}
                      onDoubleClick={() => {
                        setCenterView('song');
                        setSelectedSong(song);
                        projectSlide(song, 0, true);
                      }}
                      title="Klik 1× = Pratinjau • Klik 2× = Langsung Live"
                      className={`group flex items-center gap-1.5 rounded-lg px-2 py-1.5 transition cursor-pointer ${
                        isLive
                          ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                          : isPreviewSelected
                          ? 'bg-sky-500/12 text-sky-800 dark:text-sky-200 border border-sky-500/35'
                          : 'border border-transparent hover:bg-slate-100 dark:hover:bg-neutral-900 text-slate-800 dark:text-neutral-200'
                      }`}
                    >
                      <span className="w-4 text-center text-[10px] font-mono font-bold text-slate-400 dark:text-neutral-500 shrink-0">
                        {idx + 1}
                      </span>
                      {isLive && (
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                      )}
                      <span className="flex-1 min-w-0 truncate text-[11.5px] font-medium">
                        {song.title}
                      </span>
                      <div
                        className="flex items-center opacity-0 group-hover:opacity-100 transition shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => moveScheduleItem(idx, -1)}
                          disabled={idx === 0}
                          className="p-0.5 text-slate-400 hover:text-slate-900 dark:hover:text-white disabled:opacity-20 cursor-pointer"
                        >
                          <ChevronUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveScheduleItem(idx, 1)}
                          disabled={idx === scheduleSongs.length - 1}
                          className="p-0.5 text-slate-400 hover:text-slate-900 dark:hover:text-white disabled:opacity-20 cursor-pointer"
                        >
                          <ChevronDown className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleInSchedule(song)}
                          className="p-0.5 text-slate-400 hover:text-rose-500 cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* BOTTOM HALF: PUSTAKA (LAGU DENGAN GOOGLE-STYLE DROPDOWN, ALKITAB, MEDIA) */}
          <div className="flex-1 min-h-0 flex flex-col">
            {/* 3 Clean Pustaka Tabs */}
            <div className="shrink-0 grid grid-cols-3 px-2 py-1.5 gap-1 border-b border-slate-200 dark:border-neutral-800/80 bg-slate-50 dark:bg-[#0a0a0a]">
              <button
                type="button"
                onClick={() => {
                  setLeftTab('songs');
                  setCenterView('song');
                }}
                className={`flex items-center justify-center gap-1 rounded-md px-1.5 py-1.5 text-[11px] font-semibold whitespace-nowrap transition cursor-pointer ${
                  leftTab === 'songs' || leftTab === 'schedule'
                    ? 'bg-white dark:bg-neutral-800 text-slate-900 dark:text-white shadow-xs border border-slate-200 dark:border-neutral-700'
                    : 'text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-neutral-200'
                }`}
              >
                <Library className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                Lagu
              </button>
              <button
                type="button"
                onClick={() => {
                  setLeftTab('bible');
                  setCenterView('bible');
                }}
                className={`flex items-center justify-center gap-1 rounded-md px-1.5 py-1.5 text-[11px] font-semibold whitespace-nowrap transition cursor-pointer ${
                  leftTab === 'bible'
                    ? 'bg-white dark:bg-neutral-800 text-slate-900 dark:text-white shadow-xs border border-slate-200 dark:border-neutral-700'
                    : 'text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-neutral-200'
                }`}
              >
                <BookMarked className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                Alkitab
              </button>
              <button
                type="button"
                onClick={() => {
                  setLeftTab('media');
                  if (youtubeItems.length > 0 && centerView !== 'ppt') {
                    setCenterView('youtube');
                  } else if (pptDecks.length > 0) {
                    setCenterView('ppt');
                  }
                }}
                className={`flex items-center justify-center gap-1 rounded-md px-1.5 py-1.5 text-[11px] font-semibold whitespace-nowrap transition cursor-pointer ${
                  leftTab === 'media'
                    ? 'bg-white dark:bg-neutral-800 text-slate-900 dark:text-white shadow-xs border border-slate-200 dark:border-neutral-700'
                    : 'text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-neutral-200'
                }`}
              >
                <Presentation className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400 shrink-0" />
                Media
                {pptDecks.length + mediaItems.length + youtubeItems.length > 0 && (
                  <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400">
                    ({pptDecks.length + mediaItems.length + youtubeItems.length})
                  </span>
                )}
              </button>
            </div>

          {leftTab === 'songs' || leftTab === 'schedule' ? (
            /* PUSTAKA LAGU RINGKAS + GOOGLE-STYLE AUTOCOMPLETE DROPDOWN */
            <div className="flex-1 min-h-0 flex flex-col">
              {/* Google-Style Search Bar & Floating Live Dropdown */}
              <div
                ref={songSearchWrapRef}
                className="relative shrink-0 p-2 border-b border-slate-200/80 dark:border-neutral-800/70 bg-white dark:bg-[#090909]"
              >
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1 min-w-0">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={searchQuery}
                      onFocus={() => setSongSearchOpen(true)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          setSongSearchOpen(false);
                          (e.target as HTMLInputElement).blur();
                        }
                      }}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setSongSearchOpen(true);
                        setCatalogLimit(60);
                      }}
                      placeholder="Cari lagu / lirik..."
                      className="w-full rounded-lg border border-slate-300 dark:border-neutral-700/80 bg-slate-50 dark:bg-neutral-950 pl-8 pr-7 py-1.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-neutral-500 focus:border-sky-500 focus:bg-white dark:focus:bg-neutral-950 focus:outline-none transition"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setSongSearchOpen(false);
                          setCatalogLimit(60);
                        }}
                        aria-label="Hapus pencarian"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingReferenceUrl(undefined);
                      setEditingSong(null);
                    }}
                    title="Tambah Lagu Baru"
                    className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-neutral-700 bg-slate-100 dark:bg-neutral-900 hover:border-sky-500 hover:text-sky-600 dark:hover:text-sky-400 px-2 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-neutral-200 transition cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span className="hidden xl:inline">Baru</span>
                  </button>
                </div>

                {/* GOOGLE-STYLE LIVE AUTOCOMPLETE DROPDOWN (Updates live on every keystroke, closes on select/clear/blur) */}
                {songSearchOpen && searchQuery.trim().length > 0 && (
                  <div className="absolute left-2 right-2 top-full mt-1 z-40 max-h-[340px] overflow-y-auto rounded-xl border border-slate-300 dark:border-neutral-700 bg-white dark:bg-[#0d0d0d] shadow-2xl divide-y divide-slate-100 dark:divide-neutral-800/80">
                    {filteredLocalSongs.length > 0 && (
                      <div className="p-1.5 space-y-0.5">
                        <div className="px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                          Tersimpan ({filteredLocalSongs.length})
                        </div>
                        {filteredLocalSongs.slice(0, 6).map(({ song, matchedSnippet }) => {
                          const inSchedule = scheduleIds.includes(song.id);
                          return (
                            <div
                              key={`drop-local-${song.id}`}
                              onClick={() => {
                                setCenterView('song');
                                setSelectedSong(song);
                                setAltVersions([]);
                                setAltVersionIdx(0);
                                setSongSearchOpen(false);
                                if (!showPreviewPane) projectSlide(song, 0, true);
                              }}
                              onDoubleClick={() => {
                                setCenterView('song');
                                setSelectedSong(song);
                                setSongSearchOpen(false);
                                projectSlide(song, 0, true);
                              }}
                              className="group flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-100 dark:hover:bg-neutral-800/90 cursor-pointer transition"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <Music className="h-3 w-3 text-emerald-500 shrink-0" />
                                  <span className="text-xs font-medium text-slate-900 dark:text-white truncate">
                                    {song.title}
                                  </span>
                                </div>
                                {matchedSnippet && (
                                  <GoogleLyricSnippet snippet={matchedSnippet} query={searchQuery} />
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleInSchedule(song);
                                }}
                                title={inSchedule ? 'Hapus dari Jadwal' : 'Tambah ke Jadwal'}
                                className={`shrink-0 rounded p-1 transition cursor-pointer ${
                                  inSchedule ? 'text-sky-500' : 'text-slate-400 hover:text-sky-500'
                                }`}
                              >
                                {inSchedule ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {filteredCatalog.length > 0 && (
                      <div className="p-1.5 space-y-0.5">
                        <div className="px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                          Katalog Lagu ({filteredCatalog.length})
                        </div>
                        {filteredCatalog.slice(0, 10).map(({ entry, matchedSnippet }) => {
                          const cachedLocal = findLocalMatchForCatalog(entry);
                          const isLoading = loadingCatalogId === entry.id;
                          return (
                            <button
                              key={`drop-cat-${entry.id}`}
                              type="button"
                              disabled={isLoading}
                              onClick={() => {
                                setSongSearchOpen(false);
                                void handleSelectCatalogEntry(entry);
                              }}
                              className="w-full text-left flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-100 dark:hover:bg-neutral-800/90 cursor-pointer transition"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <span className={`shrink-0 text-[9.5px] font-bold uppercase ${getCategoryBadgeStyle(entry.group)}`}>
                                    {getCategoryTagText(entry)}
                                  </span>
                                  <span className="text-xs font-medium text-slate-900 dark:text-neutral-100 truncate">
                                    {entry.title}
                                  </span>
                                </div>
                                {matchedSnippet ? (
                                  <GoogleLyricSnippet snippet={matchedSnippet} query={searchQuery} />
                                ) : (
                                  <p className="text-[10.5px] text-slate-500 dark:text-neutral-400 truncate">
                                    {entry.artist}
                                  </p>
                                )}
                              </div>
                              <span className="shrink-0">
                                {isLoading ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-500" />
                                ) : cachedLocal ? (
                                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                                ) : (
                                  <CloudDownload className="h-3.5 w-3.5 text-amber-500" />
                                )}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {kidungFragmentResults.length > 0 && (
                      <div className="p-1.5 space-y-0.5">
                        <div className="px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                          Buku Kidung ({kidungFragmentResults.length})
                        </div>
                        {kidungFragmentResults.slice(0, 5).map((hit) => (
                          <button
                            key={`drop-kid-${hit.pageId}`}
                            type="button"
                            onClick={() => {
                              setSongSearchOpen(false);
                              void handleSelectKidungFragment(hit);
                            }}
                            className="w-full text-left rounded-lg px-2 py-1.5 hover:bg-slate-100 dark:hover:bg-neutral-800/90 cursor-pointer transition"
                          >
                            <div className="flex items-center gap-1.5">
                              <span className="text-[9.5px] font-bold text-emerald-500 shrink-0">
                                {hit.hymnCode || 'KIDUNG'}
                              </span>
                              <span className="text-xs font-medium text-slate-900 dark:text-white truncate">
                                {hit.title}
                              </span>
                            </div>
                            {hit.snippet && (
                              <GoogleLyricSnippet snippet={hit.snippet} query={searchQuery} />
                            )}
                          </button>
                        ))}
                      </div>
                    )}

                    {searchQuery.trim().length >= 2 && (
                      <div className="p-1.5 space-y-0.5">
                        <div className="flex items-center justify-between px-2 py-0.5">
                          <span className="text-[9.5px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                            Pencarian Online ({onlineResults.length})
                          </span>
                          {onlineLoading && <Loader2 className="h-3 w-3 animate-spin text-sky-500" />}
                        </div>
                        {onlineResults.slice(0, 5).map((res) => (
                          <button
                            key={`drop-on-${res.id}`}
                            type="button"
                            onClick={() => {
                              setSongSearchOpen(false);
                              handleSelectOnlineSong(res);
                            }}
                            className="w-full text-left flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-100 dark:hover:bg-neutral-800/90 cursor-pointer transition"
                          >
                            <div className="min-w-0 flex-1">
                              <span className="block text-xs font-medium text-slate-900 dark:text-white truncate">
                                {res.title}
                              </span>
                              <span className="block text-[10.5px] text-slate-500 dark:text-neutral-400 truncate">
                                {res.artist}
                              </span>
                            </div>
                            <Globe className="h-3.5 w-3.5 text-sky-500 shrink-0" />
                          </button>
                        ))}
                        {!onlineLoading &&
                          hasSearchedOnline &&
                          filteredLocalSongs.length === 0 &&
                          filteredCatalog.length === 0 &&
                          onlineResults.length === 0 && (
                            <div className="px-2 py-2.5 text-center space-y-2">
                              <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                                &ldquo;{searchQuery}&rdquo; belum ditemukan otomatis.
                              </p>
                              <div className="flex items-center justify-center gap-1.5 flex-wrap">
                                <a
                                  href={`https://www.google.com/search?q=${encodeURIComponent(
                                    `"${searchQuery.trim()}" lirik lagu rohani`
                                  )}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-neutral-700 px-2 py-1 text-[10.5px] font-semibold text-sky-600 dark:text-sky-400"
                                >
                                  Google
                                  <ExternalLink className="h-2.5 w-2.5" />
                                </a>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSongSearchOpen(false);
                                    setEditingReferenceUrl(undefined);
                                    setEditingSong({
                                      id: '',
                                      title: searchQuery.trim(),
                                      artist: '',
                                      language: 'ID',
                                      category: 'Pujian & Penyembahan',
                                      rawLyrics: '[Bait 1]\n\n[Reff]\n',
                                      source: 'custom',
                                      updatedAt: Date.now(),
                                    });
                                  }}
                                  className="inline-flex items-center gap-1 rounded-md bg-sky-600 hover:bg-sky-500 px-2 py-1 text-[10.5px] font-semibold text-white cursor-pointer"
                                >
                                  <Plus className="h-3 w-3" />
                                  Buat Lagu
                                </button>
                              </div>
                            </div>
                          )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* ULTRA-COMPACT VANOWORSHIP-STYLE SINGLE-LINE SONG LIST */}
              <div className="flex-1 min-h-0 overflow-y-auto px-1.5 py-1 space-y-0.5">
                {categoryFilter === 'saved'
                  ? filteredLocalSongs.map(({ song }) => {
                      const isSelected = selectedSong?.id === song.id;
                      const isLive = liveState.songId === song.id && liveState.mode === 'live';
                      const inSchedule = scheduleIds.includes(song.id);
                      return (
                        <div
                          key={song.id}
                          onClick={() => {
                            setCenterView('song');
                            setSelectedSong(song);
                            setAltVersions([]);
                            setAltVersionIdx(0);
                            if (!showPreviewPane) projectSlide(song, 0, true);
                          }}
                          onDoubleClick={() => {
                            setCenterView('song');
                            setSelectedSong(song);
                            projectSlide(song, 0, true);
                          }}
                          title={`${song.title} — ${song.artist || 'Rohani'} (Klik 1× Pratinjau • Klik 2× Live)`}
                          className={`group flex items-center justify-between gap-1.5 rounded-lg px-2 py-1.5 transition cursor-pointer ${
                            isSelected
                              ? 'bg-slate-200/80 dark:bg-neutral-800 text-slate-950 dark:text-white'
                              : 'hover:bg-slate-100 dark:hover:bg-neutral-900/90 text-slate-700 dark:text-neutral-300'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0 flex-1">
                            {isLive ? (
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                            ) : (
                              <Music className="h-3 w-3 text-slate-400 dark:text-neutral-500 shrink-0" />
                            )}
                            <span className="text-[11.5px] font-medium truncate">{song.title}</span>
                          </div>
                          <div
                            className="flex items-center gap-0.5 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => toggleInSchedule(song)}
                              title={inSchedule ? 'Hapus dari Jadwal' : 'Tambah ke Jadwal'}
                              className={`rounded p-0.5 transition cursor-pointer ${
                                inSchedule
                                  ? 'text-sky-500'
                                  : 'opacity-0 group-hover:opacity-100 text-slate-400 hover:text-sky-500'
                              }`}
                            >
                              {inSchedule ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingReferenceUrl(undefined);
                                setEditingSong(song);
                              }}
                              title="Edit lirik"
                              className="rounded p-0.5 opacity-0 group-hover:opacity-100 text-slate-400 hover:text-amber-500 transition cursor-pointer"
                            >
                              <Edit3 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  : filteredCatalog.slice(0, catalogLimit).map(({ entry }) => {
                      const cachedLocal = findLocalMatchForCatalog(entry);
                      const isLoading = loadingCatalogId === entry.id;
                      const isSelected =
                        selectedSong &&
                        (selectedSong.id === entry.id ||
                          (cachedLocal && selectedSong.id === cachedLocal.id));
                      const inSchedule = Boolean(cachedLocal && scheduleIds.includes(cachedLocal.id));
                      return (
                        <div
                          key={entry.id}
                          onClick={() => {
                            if (isLoading) return;
                            if (cachedLocal && !showPreviewPane) {
                              setCenterView('song');
                              setSelectedSong(cachedLocal);
                              projectSlide(cachedLocal, 0, true);
                            } else {
                              void handleSelectCatalogEntry(entry);
                            }
                          }}
                          onDoubleClick={() => {
                            if (cachedLocal) {
                              setCenterView('song');
                              setSelectedSong(cachedLocal);
                              projectSlide(cachedLocal, 0, true);
                            } else {
                              void handleSelectCatalogEntry(entry);
                            }
                          }}
                          title={`${entry.title} — ${entry.artist}`}
                          className={`group flex items-center justify-between gap-1.5 rounded-lg px-2 py-1.5 transition cursor-pointer ${
                            isSelected
                              ? 'bg-slate-200/80 dark:bg-neutral-800 text-slate-950 dark:text-white'
                              : 'hover:bg-slate-100 dark:hover:bg-neutral-900/90 text-slate-700 dark:text-neutral-300'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0 flex-1">
                            <Music className="h-3 w-3 text-slate-400 dark:text-neutral-500 shrink-0" />
                            <span className="text-[11.5px] font-medium truncate">{entry.title}</span>
                          </div>
                          <div
                            className="flex items-center gap-1 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {cachedLocal && (
                              <button
                                type="button"
                                onClick={() => toggleInSchedule(cachedLocal)}
                                title={inSchedule ? 'Hapus dari Jadwal' : 'Tambah ke Jadwal'}
                                className={`rounded p-0.5 transition cursor-pointer ${
                                  inSchedule
                                    ? 'text-sky-500'
                                    : 'opacity-0 group-hover:opacity-100 text-slate-400 hover:text-sky-500'
                                }`}
                              >
                                {inSchedule ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                              </button>
                            )}
                            {isLoading ? (
                              <Loader2 className="h-3 w-3 animate-spin text-emerald-500" />
                            ) : cachedLocal ? (
                              <Check className="h-3 w-3 text-emerald-500" />
                            ) : (
                              <CloudDownload className="h-3 w-3 text-amber-500/80" />
                            )}
                          </div>
                        </div>
                      );
                    })}

                {categoryFilter !== 'saved' && filteredCatalog.length > catalogLimit && (
                  <button
                    type="button"
                    onClick={() => setCatalogLimit((prev) => prev + 100)}
                    className="w-full rounded-lg border border-slate-200 dark:border-neutral-800 py-1.5 text-[11px] font-semibold text-sky-600 dark:text-sky-400 hover:bg-slate-100 dark:hover:bg-neutral-900 transition cursor-pointer mt-1"
                  >
                    Muat 100 lagi ({filteredCatalog.length - catalogLimit} tersisa)
                  </button>
                )}
              </div>

              {/* Compact Bottom Filter Strip */}
              <div className="shrink-0 flex items-center justify-between gap-1 px-2 py-1.5 border-t border-slate-200/80 dark:border-neutral-800/80 bg-slate-50 dark:bg-[#0a0a0a]">
                <div className="flex items-center gap-1 overflow-x-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setCategoryFilter('all');
                      setCatalogLimit(60);
                    }}
                    className={`rounded px-2 py-0.5 text-[10px] font-semibold transition cursor-pointer shrink-0 ${
                      categoryFilter === 'all'
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-neutral-950'
                        : 'text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Semua
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCategoryFilter('saved');
                      setCatalogLimit(60);
                    }}
                    className={`rounded px-2 py-0.5 text-[10px] font-semibold transition cursor-pointer shrink-0 ${
                      categoryFilter === 'saved'
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-neutral-950'
                        : 'text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Tersimpan ({songs.length})
                  </button>
                  {CATEGORY_LABELS.filter((c) => c.id !== 'all')
                    .slice(0, 2)
                    .map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setCategoryFilter(cat.id);
                          setCatalogLimit(60);
                        }}
                        className={`rounded px-2 py-0.5 text-[10px] font-semibold transition cursor-pointer shrink-0 ${
                          categoryFilter === cat.id
                            ? 'bg-slate-900 dark:bg-white text-white dark:text-neutral-950'
                            : 'text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                </div>
                <span className="text-[10px] font-medium text-slate-400 dark:text-neutral-500 shrink-0">
                  {categoryFilter === 'saved' ? filteredLocalSongs.length : filteredCatalog.length}
                </span>
              </div>
            </div>
          ) : leftTab === 'bible' ? (
            /* ALKITAB (66 KITAB — PERJANJIAN LAMA & BARU + PENCARIAN AYAT) */
            <div className="flex-1 min-h-0 flex flex-col">
              <div className="p-3 space-y-2.5 border-b border-slate-200 dark:border-neutral-800/70 bg-white dark:bg-[#090909]">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (parsedBibleRef) void handleJumpToParsedRef();
                  }}
                  className="relative"
                >
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={bibleQuery}
                    onChange={(e) => setBibleQuery(e.target.value)}
                    placeholder="Ketik Yoh 3:16, Mzm 23, atau kata ayat..."
                    className="w-full rounded-xl border border-slate-300 dark:border-neutral-700/80 bg-slate-50 dark:bg-neutral-950/90 pl-9 pr-8 py-2.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-neutral-500 focus:border-indigo-500 focus:bg-white dark:focus:bg-neutral-950 focus:outline-none transition"
                  />
                  {bibleQuery && (
                    <button
                      type="button"
                      onClick={() => setBibleQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </form>

                {parsedBibleRef && (
                  <button
                    type="button"
                    onClick={() => void handleJumpToParsedRef()}
                    className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-500 px-3 py-2 text-xs font-bold text-white shadow-sm transition cursor-pointer flex items-center justify-between"
                  >
                    <span>
                      Buka {parsedBibleRef.book.name} {parsedBibleRef.chapter}
                      {parsedBibleRef.verseStart
                        ? `:${parsedBibleRef.verseStart}${
                            parsedBibleRef.verseEnd &&
                            parsedBibleRef.verseEnd !== parsedBibleRef.verseStart
                              ? `–${parsedBibleRef.verseEnd}`
                              : ''
                          }`
                        : ''}
                    </span>
                    <span className="text-[10px] opacity-90">Enter ↵</span>
                  </button>
                )}

                <div className="flex items-center gap-1.5">
                  <select
                    aria-label="Terjemahan Alkitab"
                    value={bibleTranslation}
                    onChange={(e) => setBibleTranslation(e.target.value as BibleTranslationId)}
                    className="rounded-lg border border-slate-300 dark:border-neutral-700 bg-slate-50 dark:bg-neutral-950 px-2 py-1 text-[11px] font-semibold text-slate-800 dark:text-neutral-100 focus:border-indigo-500 focus:outline-none cursor-pointer"
                  >
                    {BIBLE_TRANSLATIONS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center gap-1 ml-auto">
                    {(
                      [
                        { id: 'all', label: 'Semua' },
                        { id: 'PL', label: 'PL (39)' },
                        { id: 'PB', label: 'PB (27)' },
                      ] as { id: 'all' | BibleTestament; label: string }[]
                    ).map((tf) => (
                      <button
                        key={tf.id}
                        type="button"
                        onClick={() => setBibleTestamentFilter(tf.id)}
                        className={`rounded-md px-2 py-1 text-[10.5px] font-semibold transition cursor-pointer ${
                          bibleTestamentFilter === tf.id
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 dark:bg-neutral-900 text-slate-600 dark:text-neutral-400 border border-slate-200 dark:border-neutral-800'
                        }`}
                      >
                        {tf.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
                {bibleQuery.trim().length >= 3 && !parsedBibleRef && (
                  <div>
                    <div className="flex items-center justify-between px-1.5 mb-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
                        Hasil Pencarian Ayat ({bibleSearchHits.length})
                      </span>
                      {bibleSearching && (
                        <Loader2 className="h-3 w-3 animate-spin text-indigo-500" />
                      )}
                    </div>

                    {bibleSearching ? (
                      <div className="flex items-center justify-center gap-2 py-4 text-xs text-slate-500">
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-500" />
                        Mencari di seluruh 66 kitab...
                      </div>
                    ) : bibleSearchHits.length > 0 ? (
                      <div className="space-y-1.5 mb-3">
                        {bibleSearchHits.map((hit, idx) => (
                          <button
                            key={`${hit.bookId}-${hit.chapter}-${hit.verse}-${idx}`}
                            type="button"
                            onClick={() => projectSingleBibleHit(hit)}
                            className="w-full text-left rounded-xl border border-indigo-200 dark:border-indigo-500/25 bg-indigo-50/50 dark:bg-indigo-950/20 hover:border-indigo-400 dark:hover:border-indigo-500/50 p-2.5 transition cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-2 mb-0.5">
                              <span className="text-xs font-bold text-indigo-800 dark:text-indigo-300">
                                {hit.bookName} {hit.chapter}:{hit.verse}
                              </span>
                              <span className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-400">
                                Tampilkan
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-700 dark:text-neutral-300 line-clamp-2 leading-relaxed">
                              {hit.text}
                            </p>
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>
                )}

                <div>
                  <div className="px-1.5 mb-1.5 flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                      Daftar Kitab ({filteredBibleBooks.length})
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {filteredBibleBooks.map((book) => {
                      const active = bibleBook.id === book.id && centerView === 'bible';
                      return (
                        <button
                          key={book.id}
                          type="button"
                          onClick={() => {
                            setBibleBook(book);
                            setBibleChapter(1);
                            setHighlightedVerse(null);
                            setCenterView('bible');
                          }}
                          className={`text-left rounded-xl border px-2.5 py-2 transition cursor-pointer ${
                            active
                              ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-900 dark:text-indigo-200'
                              : 'border-slate-200/80 dark:border-neutral-800/70 bg-slate-50/60 dark:bg-neutral-900/40 hover:border-slate-300 dark:hover:border-neutral-700 text-slate-800 dark:text-neutral-200'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-semibold truncate">{book.name}</span>
                            <span
                              className={`shrink-0 text-[9.5px] font-bold ${
                                book.testament === 'PL'
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-indigo-600 dark:text-indigo-400'
                              }`}
                            >
                              {book.testament}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-neutral-400 mt-0.5">
                            {book.chapters} Pasal
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          ) : leftTab === 'media' ? (
            /* MEDIA: YOUTUBE LIVE SEARCH/PREVIEW + POWERPOINT (.PPTX, GAMBAR, VIDEO) */
            <div className="flex-1 min-h-0 flex flex-col">
              {/* Sub-tab Switcher: YouTube | PPT & File */}
              <div className="px-2.5 pt-2.5 pb-2 border-b border-slate-200 dark:border-neutral-800/70 bg-white dark:bg-[#090909]">
                <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 dark:bg-neutral-900 p-1 border border-slate-200/80 dark:border-neutral-800">
                  <button
                    type="button"
                    onClick={() => setMediaSubTab('youtube')}
                    className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                      mediaSubTab === 'youtube'
                        ? 'bg-white dark:bg-neutral-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-neutral-200'
                    }`}
                  >
                    <Youtube className="h-3.5 w-3.5 text-red-500 shrink-0" />
                    YouTube
                  </button>
                  <button
                    type="button"
                    onClick={() => setMediaSubTab('files')}
                    className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                      mediaSubTab === 'files'
                        ? 'bg-white dark:bg-neutral-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-neutral-200'
                    }`}
                  >
                    <Presentation className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                    PPT &amp; File
                    {pptDecks.length + mediaItems.length > 0 && (
                      <span className="text-[10px] opacity-80">
                        ({pptDecks.length + mediaItems.length})
                      </span>
                    )}
                  </button>
                </div>
              </div>

              {mediaSubTab === 'youtube' ? (
                <div className="flex-1 min-h-0 flex flex-col">
                  {/* Search / Paste YouTube Bar */}
                  <div className="p-2.5 border-b border-slate-200 dark:border-neutral-800/70 bg-white dark:bg-[#080808] space-y-2">
                    <form onSubmit={handleAddYouTubeVideo} className="flex gap-1.5">
                      <input
                        type="text"
                        value={youtubeUrlInput}
                        onChange={(e) => setYoutubeUrlInput(e.target.value)}
                        placeholder="Cari video YouTube atau tempel link..."
                        className="flex-1 min-w-0 rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2.5 py-1.5 text-[11px] text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-neutral-500 focus:border-red-500 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={loadingYoutube}
                        className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-red-600 hover:bg-red-500 px-2.5 py-1.5 text-[11px] font-semibold text-white transition cursor-pointer disabled:opacity-60"
                      >
                        {loadingYoutube ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Search className="h-3 w-3" />
                        )}
                        Cari
                      </button>
                    </form>
                    <div className="flex items-center justify-between gap-1 text-[10px] text-slate-500 dark:text-neutral-400">
                      <span>Ketik judul lagu/video atau tempel link</span>
                      <a
                        href="https://www.youtube.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 font-semibold text-red-600 dark:text-red-400 hover:underline shrink-0"
                      >
                        Buka YouTube
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    </div>
                    {youtubeSearchError && (
                      <p className="text-[10.5px] text-amber-600 dark:text-amber-400 leading-snug">
                        {youtubeSearchError}
                      </p>
                    )}
                  </div>

                  {/* YouTube Search Results + Saved List */}
                  <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
                    {youtubeSearchResults.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between px-1">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-red-600 dark:text-red-400">
                            Hasil Pencarian YouTube ({youtubeSearchResults.length})
                          </span>
                          <button
                            type="button"
                            onClick={() => setYoutubeSearchResults([])}
                            className="text-[10px] text-slate-400 hover:text-slate-700 dark:hover:text-neutral-200 cursor-pointer"
                          >
                            Tutup
                          </button>
                        </div>
                        {youtubeSearchResults.map((res) => {
                          const isSelected =
                            centerView === 'youtube' &&
                            selectedYoutubeItem?.videoId === res.videoId;
                          return (
                            <div
                              key={res.videoId}
                              onClick={() =>
                                openOrAddYouTubeById(res.videoId, res.title, res.channel)
                              }
                              className={`group rounded-xl border p-2 transition cursor-pointer flex items-center gap-2 ${
                                isSelected
                                  ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-500/10'
                                  : 'border-slate-200/80 dark:border-neutral-800/70 bg-slate-50/60 dark:bg-neutral-900/40 hover:border-sky-400 dark:hover:border-neutral-700'
                              }`}
                            >
                              <div className="relative h-11 w-18 shrink-0 rounded-md overflow-hidden bg-black">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={`https://i.ytimg.com/vi/${res.videoId}/mqdefault.jpg`}
                                  alt={res.title}
                                  loading="lazy"
                                  className="h-full w-full object-cover"
                                />
                                {res.duration && (
                                  <span className="absolute bottom-0.5 right-0.5 rounded bg-black/80 px-1 text-[9px] font-mono text-white">
                                    {res.duration}
                                  </span>
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-[11px] font-semibold text-slate-900 dark:text-white line-clamp-2 leading-tight">
                                  {res.title}
                                </p>
                                <p className="text-[10px] text-slate-500 dark:text-neutral-400 truncate mt-0.5">
                                  {res.channel}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Saved / Recent YouTube Videos */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between px-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                          Riwayat &amp; Tersimpan ({youtubeItems.length})
                        </span>
                      </div>

                      {youtubeItems.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-slate-300 dark:border-neutral-800 p-4 text-center text-[11px] text-slate-500 dark:text-neutral-400 space-y-1">
                          <Youtube className="h-6 w-6 mx-auto text-red-500/80" />
                          <p className="font-semibold text-slate-700 dark:text-neutral-300">
                            Cari atau Tempel Video YouTube
                          </p>
                          <p className="text-[10.5px]">
                            Ketik judul (misal: <strong>JPCC Worship</strong> atau <strong>Countdown Ibadah 5 Menit</strong>) lalu klik <strong>Cari</strong> — langsung muncul &amp; bisa dicek sebelum tayang ke proyektor!
                          </p>
                        </div>
                      ) : (
                        youtubeItems.map((item) => {
                          const isSelected =
                            centerView === 'youtube' && selectedYoutubeItem?.id === item.id;
                          const isLiveYt =
                            liveState.contentType === 'youtube' &&
                            liveState.youtubeVideoId === item.videoId &&
                            liveState.mode === 'live';

                          return (
                            <div
                              key={item.id}
                              onClick={() => {
                                setSelectedYoutubeId(item.id);
                                setCenterView('youtube');
                              }}
                              className={`group rounded-xl border p-2 transition cursor-pointer flex items-center gap-2 ${
                                isLiveYt
                                  ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-500/10'
                                  : isSelected
                                  ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-500/10'
                                  : 'border-slate-200/80 dark:border-neutral-800/70 bg-slate-50/60 dark:bg-neutral-900/40 hover:border-slate-400 dark:hover:border-neutral-700'
                              }`}
                            >
                              <div className="relative h-10 w-16 shrink-0 rounded-md overflow-hidden bg-black">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={`https://i.ytimg.com/vi/${item.videoId}/mqdefault.jpg`}
                                  alt={item.title}
                                  className="h-full w-full object-cover"
                                />
                                {isLiveYt && (
                                  <span className="absolute top-0.5 left-0.5 rounded bg-emerald-600 px-1 py-0.2 text-[8px] font-bold text-white">
                                    LIVE
                                  </span>
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-[11px] font-semibold text-slate-900 dark:text-white truncate">
                                  {item.title}
                                </p>
                                <p className="text-[10px] text-slate-500 dark:text-neutral-400 truncate">
                                  {item.channel || 'YouTube'}
                                </p>
                              </div>
                              <div
                                className="flex items-center gap-1 shrink-0"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedYoutubeId(item.id);
                                    setCenterView('youtube');
                                    projectYouTubeVideo(item, 0, true);
                                  }}
                                  title="Tayangkan langsung ke proyektor"
                                  className="rounded-md bg-emerald-600 hover:bg-emerald-500 p-1.5 text-white transition cursor-pointer"
                                >
                                  <Play className="h-3 w-3 fill-current" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteYouTubeItem(item.id)}
                                  title="Hapus dari daftar"
                                  className="rounded-md p-1.5 text-slate-400 hover:bg-rose-100 dark:hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex-1 min-h-0 flex flex-col">
                  <div className="p-3 border-b border-slate-200 dark:border-neutral-800/70 bg-white dark:bg-[#090909]">
                    <button
                      type="button"
                      disabled={parsingMedia}
                      onClick={() => mediaUploadInputRef.current?.click()}
                      className="w-full rounded-xl border-2 border-dashed border-amber-400/80 dark:border-amber-500/45 bg-amber-50/50 dark:bg-amber-500/5 hover:bg-amber-50 dark:hover:bg-amber-500/10 hover:border-amber-500 px-3 py-4 text-center transition cursor-pointer disabled:opacity-60 space-y-1.5"
                    >
                      <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                        {parsingMedia ? (
                          <Loader2 className="h-4.5 w-4.5 animate-spin" />
                        ) : (
                          <Upload className="h-4.5 w-4.5" />
                        )}
                      </div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        {parsingMedia ? 'Memproses file...' : 'Ambil atau Seret PPT & Media'}
                      </p>
                      <p className="text-[10.5px] text-slate-500 dark:text-neutral-400">
                        PowerPoint (.pptx), Gambar (PNG/JPG), Video (MP4/WebM)
                      </p>
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto p-2.5 space-y-4">
                {/* POWERPOINT DECKS */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between px-1">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                      <Presentation className="h-3 w-3" />
                      Presentasi PPT ({pptDecks.length})
                    </span>
                  </div>

                  {pptDecks.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300 dark:border-neutral-800 p-3.5 text-center text-[11px] text-slate-500 dark:text-neutral-400">
                      Belum ada file <strong>.pptx</strong>. Klik kotak di atas atau seret file PowerPoint ke layar.
                    </div>
                  ) : (
                    pptDecks.map((deck) => {
                      const isSelected = centerView === 'ppt' && selectedPptDeck?.id === deck.id;
                      const isLive =
                        liveState.contentType === 'ppt' &&
                        liveState.songId === `ppt:${deck.id}` &&
                        liveState.mode === 'live';

                      return (
                        <div
                          key={deck.id}
                          onClick={() => {
                            setSelectedPptId(deck.id);
                            setCenterView('ppt');
                          }}
                          className={`group rounded-xl border p-2.5 transition cursor-pointer flex items-center justify-between gap-2 ${
                            isSelected
                              ? 'border-amber-500 bg-amber-50 dark:bg-amber-500/10'
                              : 'border-slate-200/80 dark:border-neutral-800/70 bg-slate-50/60 dark:bg-neutral-900/40 hover:border-amber-400/70 dark:hover:border-neutral-700'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              {isLive && (
                                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                              )}
                              <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                {deck.name}
                              </p>
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-neutral-400 mt-0.5">
                              {deck.slides.length} Slide PowerPoint
                            </p>
                          </div>

                          <div
                            className="flex items-center gap-1 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedPptId(deck.id);
                                setCenterView('ppt');
                                projectPptSlide(deck, 0, true);
                              }}
                              title="Tayangkan Slide 1"
                              className="rounded-md bg-emerald-600/90 dark:bg-emerald-500 p-1.5 text-white dark:text-neutral-950 hover:bg-emerald-500 transition cursor-pointer"
                            >
                              <Play className="h-3 w-3 fill-current" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeletePptDeck(deck.id)}
                              title="Hapus PPT"
                              className="rounded-md p-1.5 text-slate-400 hover:bg-rose-100 dark:hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* IMAGES & VIDEOS */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between px-1">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                      <Film className="h-3 w-3" />
                      Gambar &amp; Video ({mediaItems.length})
                    </span>
                  </div>

                  {mediaItems.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300 dark:border-neutral-800 p-3.5 text-center text-[11px] text-slate-500 dark:text-neutral-400">
                      Belum ada gambar atau video. Klik kotak di atas atau seret foto/video ke layar untuk langsung tayang.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      {mediaItems.map((item) => {
                        const isLive =
                          liveState.contentType === 'media' &&
                          liveState.mediaId === item.id &&
                          liveState.mode === 'live';

                        return (
                          <div
                            key={item.id}
                            onClick={() => projectMediaItem(item, false)}
                            className={`group relative overflow-hidden rounded-xl border transition cursor-pointer ${
                              isLive
                                ? 'border-emerald-500 ring-2 ring-emerald-500/35'
                                : 'border-slate-200 dark:border-neutral-800 hover:border-amber-400 dark:hover:border-neutral-600'
                            }`}
                          >
                            <div className="relative aspect-video w-full bg-black overflow-hidden">
                              {item.type === 'video' ? (
                                <video
                                  src={item.url}
                                  muted
                                  playsInline
                                  preload="metadata"
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  src={item.url}
                                  alt={item.name}
                                  className="h-full w-full object-cover"
                                />
                              )}
                              <div className="absolute top-1 left-1 flex items-center gap-1">
                                <span className="rounded bg-black/70 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white backdrop-blur-xs">
                                  {item.type === 'video' ? 'VIDEO' : 'GAMBAR'}
                                </span>
                                {isLive && (
                                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse shadow-xs" />
                                )}
                              </div>
                              <div
                                className="absolute top-1 right-1 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setBackground(
                                      item.type === 'video' ? 'custom-video' : 'custom-image',
                                      item.url,
                                      item.type
                                    );
                                    showToast(`"${item.name}" dipasang sebagai Background lirik!`);
                                  }}
                                  title="Jadikan Background Lirik"
                                  className="rounded bg-black/75 p-1 text-amber-300 hover:bg-black cursor-pointer"
                                >
                                  <ImageIcon className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteMediaItem(item)}
                                  title="Hapus media"
                                  className="rounded bg-black/75 p-1 text-rose-400 hover:bg-black cursor-pointer"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            </div>
                            <div className="bg-white dark:bg-neutral-900/95 px-2 py-1.5">
                              <p className="text-[11px] font-semibold text-slate-900 dark:text-neutral-100 truncate">
                                {item.name}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
                </div>
              )}
            </div>
          ) : null}
          </div>
        </section>

        {/* ================= KOLOM 2 (TENGAH — PRATINJAU / PREVIEW, BISA DISEMBUNYIKAN) ================= */}
        {showPreviewPane && (
          <section className="flex flex-col min-h-[460px] lg:min-h-0 lg:overflow-hidden bg-white dark:bg-[#060606]">
            {/* PREVIEW HEADER BAR (VanoWorship-style) */}
            <div className="shrink-0 px-3 py-2 border-b border-slate-200 dark:border-neutral-800/80 bg-slate-50 dark:bg-[#0a0a0a] flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-sky-500 shrink-0" />
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    Pratinjau
                  </span>
                  {centerView === 'song' && selectedSong && isSelectedSongOnAir && (
                    <span className="rounded bg-emerald-500/15 px-1.5 py-0.2 text-[9.5px] font-bold text-emerald-600 dark:text-emerald-400">
                      Sedang Live
                    </span>
                  )}
                  {centerView === 'song' && selectedSong && isSelectedSongPaused && (
                    <span className="rounded bg-sky-500/15 px-1.5 py-0.2 text-[9.5px] font-bold text-sky-600 dark:text-sky-400">
                      {projectorModeLabel}
                    </span>
                  )}
                  {centerView === 'bible' && isBibleChapterOnAir && (
                    <span className="rounded bg-emerald-500/15 px-1.5 py-0.2 text-[9.5px] font-bold text-emerald-600 dark:text-emerald-400">
                      Sedang Live
                    </span>
                  )}
                  {centerView === 'bible' && isBibleChapterPaused && (
                    <span className="rounded bg-sky-500/15 px-1.5 py-0.2 text-[9.5px] font-bold text-sky-600 dark:text-sky-400">
                      {projectorModeLabel}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-neutral-400 truncate mt-0.5">
                  {centerView === 'bible'
                    ? `${bibleBook.name} ${bibleChapter} (${bibleTranslation}) • ${bibleVerses.length} Ayat`
                    : centerView === 'ppt' && selectedPptDeck
                    ? `${selectedPptDeck.name} • ${selectedPptDeck.slides.length} Slide`
                    : centerView === 'youtube' && selectedYoutubeItem
                    ? selectedYoutubeItem.title
                    : selectedSong
                    ? `${selectedSong.title}${selectedSong.musicalKey ? ` • ${selectedSong.musicalKey}` : ''}`
                    : 'Pilih lagu, ayat, atau media di kiri'}
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {centerView === 'song' && selectedSong && (
                  <>
                    {altVersions.length > 1 && (
                      <button
                        type="button"
                        onClick={handleCycleAltVersion}
                        title="Ganti versi lirik"
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-2 py-1 text-[10.5px] font-semibold text-violet-600 dark:text-violet-300 hover:border-violet-400 transition cursor-pointer"
                      >
                        <Globe className="h-3 w-3" />
                        v{altVersionIdx + 1}
                      </button>
                    )}
                    {!isSelectedSavedLocally && (
                      <button
                        type="button"
                        onClick={() => handleSaveOnlineToLibrary(selectedSong)}
                        title="Simpan lagu ini ke pustaka offline"
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-2 py-1 text-[10.5px] font-semibold text-sky-600 dark:text-sky-300 hover:border-sky-400 transition cursor-pointer"
                      >
                        <BookmarkPlus className="h-3 w-3" />
                        Simpan
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleInSchedule(selectedSong)}
                      title={isSelectedInSchedule ? 'Sudah di Jadwal Ibadah' : 'Tambahkan ke Jadwal Ibadah'}
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10.5px] font-semibold transition cursor-pointer ${
                        isSelectedInSchedule
                          ? 'border-sky-400/50 bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300'
                          : 'border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-slate-600 dark:text-neutral-300 hover:border-sky-400'
                      }`}
                    >
                      {isSelectedInSchedule ? (
                        <Check className="h-3 w-3" />
                      ) : (
                        <Plus className="h-3 w-3" />
                      )}
                      <span className="hidden xl:inline">Jadwal</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingReferenceUrl(undefined);
                        setEditingSong(selectedSong);
                      }}
                      title="Edit lirik lagu ini"
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-2 py-1 text-[10.5px] font-semibold text-slate-700 dark:text-neutral-200 hover:border-amber-500 hover:text-amber-600 dark:hover:text-amber-300 transition cursor-pointer"
                    >
                      <Edit3 className="h-3 w-3" />
                      <span className="hidden xl:inline">Edit</span>
                    </button>
                    {isCloudAdmin && (
                      <button
                        type="button"
                        disabled={publishingCentral}
                        onClick={() => void handlePublishSelectedToCentral()}
                        title="Terbitkan lagu ini ke Katalog Pusat"
                        className="inline-flex items-center justify-center rounded-md border border-sky-300 dark:border-sky-500/40 bg-sky-50 dark:bg-sky-500/10 p-1 text-sky-600 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-500/20 transition cursor-pointer disabled:opacity-60"
                      >
                        {publishingCentral ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Cloud className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}
                  </>
                )}
                {centerView === 'ppt' && (
                  <button
                    type="button"
                    onClick={() => mediaUploadInputRef.current?.click()}
                    title="Upload file PPTX / Media"
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-2 py-1 text-[10.5px] font-semibold text-slate-700 dark:text-neutral-200 hover:border-amber-500 transition cursor-pointer"
                  >
                    <Upload className="h-3 w-3 text-amber-500" />
                    PPT
                  </button>
                )}

                <button
                  type="button"
                  onClick={goLiveFromPreview}
                  title="Tayangkan isi Pratinjau ke Live Proyektor (Shortcut: G)"
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-[11px] font-bold transition cursor-pointer ${
                    hasPendingPreview
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm shadow-emerald-600/30 ring-2 ring-emerald-400/40'
                      : 'bg-slate-900 dark:bg-white text-white dark:text-neutral-950 hover:opacity-90'
                  }`}
                >
                  <Play className="h-3 w-3 fill-current" />
                  <span>Go Live</span>
                </button>
              </div>
            </div>

            {/* COMPACT COLLAPSIBLE TOOL STRIP (Background ▾ | Countdown | Sambutan | Warta + Font/Color) */}
            <div className="shrink-0 px-2 py-1.5 border-b border-slate-200 dark:border-neutral-800/80 bg-white dark:bg-[#080808] flex items-center gap-1 overflow-x-auto">
              <button
                type="button"
                onClick={() => togglePreviewDrawer('backgrounds')}
                className={`shrink-0 inline-flex items-center gap-1 rounded-md border px-1.5 py-1 text-[10px] font-semibold transition cursor-pointer ${
                  previewDrawerTab === 'backgrounds'
                    ? 'border-sky-500 bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300'
                    : 'border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900/90 text-slate-700 dark:text-neutral-300 hover:border-slate-300 dark:hover:border-neutral-700'
                }`}
              >
                <ImageIcon className="h-3 w-3 text-amber-500 shrink-0" />
                <span>Background</span>
                <ChevronDown
                  className={`h-2.5 w-2.5 transition-transform ${
                    previewDrawerTab === 'backgrounds' ? 'rotate-180' : ''
                  }`}
                />
              </button>
              <button
                type="button"
                onClick={() => togglePreviewDrawer('countdown')}
                className={`shrink-0 inline-flex items-center gap-1 rounded-md border px-1.5 py-1 text-[10px] font-semibold transition cursor-pointer ${
                  previewDrawerTab === 'countdown'
                    ? 'border-sky-500 bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300'
                    : 'border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900/90 text-slate-700 dark:text-neutral-300 hover:border-slate-300 dark:hover:border-neutral-700'
                }`}
              >
                <Timer className="h-3 w-3 text-sky-500 shrink-0" />
                <span>Countdown</span>
              </button>
              <button
                type="button"
                onClick={() => togglePreviewDrawer('typography')}
                className={`shrink-0 inline-flex items-center gap-1 rounded-md border px-1.5 py-1 text-[10px] font-semibold transition cursor-pointer ${
                  previewDrawerTab === 'typography'
                    ? 'border-sky-500 bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300'
                    : 'border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900/90 text-slate-700 dark:text-neutral-300 hover:border-slate-300 dark:hover:border-neutral-700'
                }`}
              >
                <Tv className="h-3 w-3 text-amber-500 shrink-0" />
                <span>Sambutan</span>
              </button>
              <button
                type="button"
                onClick={() => togglePreviewDrawer('announcements')}
                className={`shrink-0 inline-flex items-center gap-1 rounded-md border px-1.5 py-1 text-[10px] font-semibold transition cursor-pointer ${
                  previewDrawerTab === 'announcements'
                    ? 'border-sky-500 bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300'
                    : 'border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900/90 text-slate-700 dark:text-neutral-300 hover:border-slate-300 dark:hover:border-neutral-700'
                }`}
              >
                <Megaphone className="h-3 w-3 text-emerald-500 shrink-0" />
                <span>Warta</span>
              </button>

              {/* Inline Compact Font & Text Color Picker */}
              <div className="ml-auto shrink-0 flex items-center gap-1 rounded-md border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900/90 px-1.5 h-[25px] w-[112px] xl:w-[132px]">
                <Sparkles className="h-3 w-3 text-amber-500 shrink-0" />
                <select
                  aria-label="Pilih Font Teks Pratinjau"
                  value={
                    FONT_PRESETS.some((f) => f.id === effectivePreviewState.typography.fontFamily)
                      ? effectivePreviewState.typography.fontFamily
                      : 'sans'
                  }
                  onChange={(e) => handleSelectFont(e.target.value as FontFamilyOption)}
                  className="w-full min-w-0 bg-transparent text-[10px] font-semibold text-slate-800 dark:text-neutral-200 focus:outline-none cursor-pointer"
                >
                  {FONT_PRESETS.map((f) => (
                    <option
                      key={f.id}
                      value={f.id}
                      className="bg-white dark:bg-neutral-900 text-slate-900 dark:text-white"
                    >
                      {f.label}
                    </option>
                  ))}
                </select>
                <label
                  title="Ubah warna teks di Pratinjau"
                  className="relative flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-slate-300 dark:border-white/60 cursor-pointer"
                  style={{
                    backgroundColor: effectivePreviewState.typography.textColor || '#ffffff',
                  }}
                >
                  <input
                    type="color"
                    aria-label="Pilih warna teks"
                    value={effectivePreviewState.typography.textColor || '#ffffff'}
                    onChange={(e) => updateTypography({ textColor: e.target.value })}
                    className="sr-only"
                  />
                </label>
                {(effectivePreviewState.typography.textColor || '#ffffff').toLowerCase() !==
                  '#ffffff' && (
                  <button
                    type="button"
                    onClick={() =>
                      updateTypography(
                        { textColor: '#ffffff' },
                        'Warna teks Pratinjau dikembalikan ke Putih'
                      )
                    }
                    title="Reset warna teks ke Putih"
                    className="text-slate-500 dark:text-neutral-400 hover:text-amber-500 cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>

            {/* COLLAPSIBLE STUDIO DRAWER — 0px WHEN CLOSED SO SLIDES & MONITOR GET FULL SPACE */}
            {previewDrawerTab !== 'none' && (
              <div className="shrink-0 h-[250px] flex flex-col border-b border-slate-200 dark:border-neutral-800 bg-slate-50/60 dark:bg-[#0a0a0a]">
                <div className="shrink-0 px-2.5 py-1 border-b border-slate-200/80 dark:border-neutral-800/70 flex items-center justify-between text-[10.5px]">
                  <span className="font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                    {previewDrawerTab === 'backgrounds'
                      ? 'Background & Video Motion'
                      : previewDrawerTab === 'countdown'
                      ? 'Countdown Ibadah'
                      : previewDrawerTab === 'typography'
                      ? 'Pengaturan Teks & Sambutan'
                      : 'Warta & Pengumuman'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPreviewDrawerTab('none')}
                    className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:text-neutral-400 hover:bg-slate-200 dark:hover:bg-neutral-800 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                    Tutup
                  </button>
                </div>
                {renderStudioBody(false)}
              </div>
            )}

            {/* SCROLLABLE PREVIEW SLIDES / BIBLE / PPT / YOUTUBE */}
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-slate-50/40 dark:bg-[#050505]">
              {centerView === 'bible' ? (
                <>
                  {/* Compact Bible Controls */}
                  <div className="shrink-0 px-2.5 py-1.5 border-b border-slate-200/80 dark:border-neutral-800/70 bg-white dark:bg-[#080808] flex items-center justify-between gap-1.5 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <div className="inline-flex items-center rounded-md border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 overflow-hidden">
                        <button
                          type="button"
                          disabled={bibleChapter <= 1}
                          onClick={() => {
                            setBibleChapter((c) => Math.max(1, c - 1));
                            setHighlightedVerse(null);
                          }}
                          title="Pasal Sebelumnya"
                          className="px-1.5 py-1 text-slate-700 dark:text-neutral-200 hover:bg-slate-200 dark:hover:bg-neutral-800 disabled:opacity-35 cursor-pointer"
                        >
                          <ChevronLeft className="h-3 w-3" />
                        </button>
                        <select
                          aria-label="Pilih Pasal"
                          value={bibleChapter}
                          onChange={(e) => {
                            setBibleChapter(parseInt(e.target.value, 10));
                            setHighlightedVerse(null);
                          }}
                          className="bg-transparent px-1.5 py-0.5 text-[11px] font-bold text-slate-900 dark:text-white focus:outline-none cursor-pointer"
                        >
                          {Array.from({ length: bibleBook.chapters }, (_, i) => i + 1).map((ch) => (
                            <option
                              key={ch}
                              value={ch}
                              className="bg-white dark:bg-neutral-900 text-slate-900 dark:text-white"
                            >
                              Pasal {ch}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={bibleChapter >= bibleBook.chapters}
                          onClick={() => {
                            setBibleChapter((c) => Math.min(bibleBook.chapters, c + 1));
                            setHighlightedVerse(null);
                          }}
                          title="Pasal Berikutnya"
                          className="px-1.5 py-1 text-slate-700 dark:text-neutral-200 hover:bg-slate-200 dark:hover:bg-neutral-800 disabled:opacity-35 cursor-pointer"
                        >
                          <ChevronRight className="h-3 w-3" />
                        </button>
                      </div>

                      <select
                        aria-label="Pilih Ayat"
                        disabled={bibleVerses.length === 0}
                        value={highlightedVerse ?? ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (!val) {
                            setHighlightedVerse(null);
                            return;
                          }
                          const verseNum = parseInt(val, 10);
                          setHighlightedVerse(verseNum);
                          const targetIdx = bibleSlides.findIndex(
                            (s) => verseNum >= s.startVerse && verseNum <= s.endVerse
                          );
                          if (targetIdx >= 0) {
                            requestAnimationFrame(() => {
                              document
                                .getElementById(`bible-slide-${targetIdx}`)
                                ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                            });
                          }
                        }}
                        className="rounded-md border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 px-2 py-1 text-[11px] font-semibold text-slate-900 dark:text-white focus:outline-none cursor-pointer disabled:opacity-40"
                      >
                        <option value="" className="bg-white dark:bg-neutral-900">
                          Ayat ({bibleVerses.length})
                        </option>
                        {bibleVerses.map((v) => (
                          <option
                            key={v.verse}
                            value={v.verse}
                            className="bg-white dark:bg-neutral-900"
                          >
                            Ayat {v.verse}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="inline-flex items-center rounded-md border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 p-0.5 text-[10px]">
                      {([1, 2, 3] as (1 | 2 | 3)[]).map((count) => (
                        <button
                          key={count}
                          type="button"
                          onClick={() => setVersesPerSlide(count)}
                          className={`rounded px-1.5 py-0.5 font-semibold transition cursor-pointer ${
                            versesPerSlide === count
                              ? 'bg-indigo-600 text-white'
                              : 'text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          {count} Ayat
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-2 space-y-1">
                    {bibleLoading ? (
                      <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-500 dark:text-neutral-400">
                        <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
                        Memuat {bibleBook.name} {bibleChapter}...
                      </div>
                    ) : bibleError ? (
                      <div className="rounded-lg border border-rose-300 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 p-3 text-center text-xs text-rose-700 dark:text-rose-300">
                        {bibleError}
                      </div>
                    ) : (
                      bibleSlides.map((slide, idx) => {
                        const activeKey = `bible:${bibleTranslation}:${bibleBook.id}:${bibleChapter}`;
                        const isPreviewing =
                          effectivePreviewState.songId === activeKey &&
                          effectivePreviewState.slideIndex === idx;
                        const isHighlighted =
                          highlightedVerse !== null &&
                          highlightedVerse >= slide.startVerse &&
                          highlightedVerse <= slide.endVerse;

                        return (
                          <button
                            key={slide.id}
                            id={`bible-slide-${idx}`}
                            type="button"
                            onClick={() => {
                              setHighlightedVerse(slide.startVerse);
                              projectBibleSlide(idx);
                            }}
                            onDoubleClick={() => {
                              setHighlightedVerse(slide.startVerse);
                              projectBibleSlide(idx, true);
                            }}
                            className={`w-full text-left rounded-lg border border-l-[3px] border-l-indigo-500 px-2.5 py-2 transition cursor-pointer ${
                              isPreviewing
                                ? 'border-sky-500 bg-sky-50 dark:bg-sky-500/15 ring-1 ring-sky-400/40'
                                : isHighlighted
                                ? 'border-indigo-400 bg-indigo-50/70 dark:bg-indigo-950/35'
                                : 'border-slate-200/80 dark:border-neutral-800/80 bg-white dark:bg-[#0d0d0d] hover:border-sky-400 dark:hover:border-neutral-700'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-0.5">
                              <span className="text-[10px] font-bold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                                {bibleBook.name} {bibleChapter}:{slide.startVerse}
                                {slide.endVerse !== slide.startVerse ? `–${slide.endVerse}` : ''}
                              </span>
                              {isPreviewing && (
                                <span className="text-[9.5px] font-bold text-sky-600 dark:text-sky-400">
                                  PRATINJAU
                                </span>
                              )}
                            </div>
                            <p className="text-[12px] leading-snug text-slate-800 dark:text-neutral-200 line-clamp-3">
                              {slide.lines.join(' ')}
                            </p>
                          </button>
                        );
                      })
                    )}
                  </div>
                </>
              ) : centerView === 'ppt' && selectedPptDeck ? (
                <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
                  {selectedPptDeck.slides.map((slide, idx) => {
                    const isPreviewing =
                      effectivePreviewState.contentType === 'ppt' &&
                      effectivePreviewState.songId === `ppt:${selectedPptDeck.id}` &&
                      effectivePreviewState.slideIndex === idx;

                    return (
                      <button
                        key={slide.id}
                        type="button"
                        onClick={() => projectPptSlide(selectedPptDeck, idx)}
                        onDoubleClick={() => projectPptSlide(selectedPptDeck, idx, true)}
                        className={`w-full text-left rounded-lg border border-l-[3px] border-l-amber-500 p-2.5 transition cursor-pointer flex items-start gap-2.5 ${
                          isPreviewing
                            ? 'border-sky-500 bg-sky-50 dark:bg-sky-500/15 ring-1 ring-sky-400/40'
                            : 'border-slate-200/80 dark:border-neutral-800/80 bg-white dark:bg-[#0d0d0d] hover:border-sky-400 dark:hover:border-neutral-700'
                        }`}
                      >
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-slate-100 dark:bg-neutral-800 text-[10px] font-bold text-slate-600 dark:text-neutral-300">
                          {idx + 1}
                        </span>
                        <div className="min-w-0 flex-1 space-y-1">
                          {slide.imageUrl && (
                            <div className="w-full aspect-video rounded overflow-hidden bg-black border border-slate-200 dark:border-neutral-800">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={slide.imageUrl}
                                alt={slide.title || `Slide ${idx + 1}`}
                                className="h-full w-full object-contain"
                              />
                            </div>
                          )}
                          {slide.title && (
                            <p className="text-[12px] font-bold text-slate-900 dark:text-white truncate">
                              {slide.title}
                            </p>
                          )}
                          {slide.lines.length > 0 && (
                            <p className="text-[11px] text-slate-600 dark:text-neutral-400 line-clamp-2 whitespace-pre-line">
                              {slide.lines.join('\n')}
                            </p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : centerView === 'youtube' && selectedYoutubeItem ? (
                <div className="flex-1 overflow-y-auto p-3 space-y-3">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 font-bold text-red-600 dark:text-red-400">
                      <Youtube className="h-3.5 w-3.5" />
                      Preview Video YouTube
                    </span>
                    <a
                      href={`https://www.youtube.com/watch?v=${selectedYoutubeItem.videoId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-slate-500 dark:text-neutral-400 hover:text-sky-500"
                    >
                      Buka
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                  <div className="w-full aspect-video rounded-xl overflow-hidden border border-slate-300 dark:border-neutral-800 bg-black">
                    <iframe
                      key={`yt-preview-${selectedYoutubeItem.videoId}`}
                      src={`https://www.youtube.com/embed/${selectedYoutubeItem.videoId}?rel=0&modestbranding=1&playsinline=1`}
                      title={selectedYoutubeItem.title}
                      sandbox="allow-scripts allow-same-origin allow-presentation"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                      referrerPolicy="strict-origin-when-cross-origin"
                      className="h-full w-full border-0"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-[11px] text-slate-500 dark:text-neutral-400 shrink-0">
                      Mulai:
                    </label>
                    <input
                      type="text"
                      value={youtubeStartInput}
                      onChange={(e) => setYoutubeStartInput(e.target.value)}
                      placeholder="0:00"
                      className="w-16 rounded-md border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2 py-1 text-[11px] font-mono text-center text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        projectYouTubeVideo(
                          selectedYoutubeItem,
                          parseStartSeconds(youtubeStartInput),
                          true
                        )
                      }
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 py-1.5 px-3 text-[11.5px] font-bold text-white transition cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      Tayangkan ke Live
                    </button>
                  </div>
                </div>
              ) : selectedSong ? (
                <>
                  {/* Quick Section Jump Chips (V1, C, B — persis VanoWorship!) */}
                  {selectedSlides.length > 0 && (
                    <div className="shrink-0 px-2.5 py-1.5 border-b border-slate-200/70 dark:border-neutral-800/70 flex items-center gap-1 overflow-x-auto bg-white dark:bg-[#070707]">
                      {selectedSlides.map((slide, idx) => {
                        const code = getShortSectionCode(slide.label, slide.type, idx);
                        const isActive =
                          effectivePreviewState.contentType === 'song' &&
                          effectivePreviewState.songId === selectedSong.id &&
                          effectivePreviewState.slideIndex === idx;
                        const isChorus =
                          slide.type === 'chorus' ||
                          slide.label.toLowerCase().includes('reff') ||
                          slide.label.toLowerCase().includes('chorus');

                        return (
                          <button
                            key={`pchip-${slide.id}`}
                            type="button"
                            onClick={() => {
                              projectSlide(selectedSong, idx);
                              document
                                .getElementById(`preview-slide-${idx}`)
                                ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                            }}
                            title={`${slide.label} (Klik untuk Pratinjau)`}
                            className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold transition cursor-pointer ${
                              isActive
                                ? 'bg-sky-600 text-white shadow-xs'
                                : isChorus
                                ? 'bg-violet-500/15 text-violet-700 dark:text-violet-300 hover:bg-violet-500/25'
                                : 'bg-slate-100 dark:bg-neutral-800/90 text-slate-700 dark:text-neutral-300 hover:bg-slate-200 dark:hover:bg-neutral-700'
                            }`}
                          >
                            {code}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Compact VanoWorship-Style Preview Slide List */}
                  <div className="flex-1 overflow-y-auto px-2.5 py-2 space-y-1">
                    {selectedSlides.map((slide, idx) => {
                      const prevLabel = idx > 0 ? selectedSlides[idx - 1].label : null;
                      const showSectionHeading = slide.label !== prevLabel;
                      const isThisSlidePreview =
                        effectivePreviewState.contentType === 'song' &&
                        effectivePreviewState.songId === selectedSong.id &&
                        effectivePreviewState.slideIndex === idx;
                      const isChorus =
                        slide.type === 'chorus' ||
                        slide.label.toLowerCase().includes('reff') ||
                        slide.label.toLowerCase().includes('chorus');

                      return (
                        <React.Fragment key={slide.id}>
                          {showSectionHeading && (
                            <div className="pt-1.5 first:pt-0 pb-0.5">
                              <span
                                className={`inline-block rounded px-1.5 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wider ${
                                  isChorus
                                    ? 'bg-violet-500/20 text-violet-700 dark:text-violet-300'
                                    : slide.type === 'bridge'
                                    ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                                    : 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                                }`}
                              >
                                {slide.label}
                              </span>
                            </div>
                          )}
                          <button
                            id={`preview-slide-${idx}`}
                            type="button"
                            onClick={() => projectSlide(selectedSong, idx)}
                            onDoubleClick={() => projectSlide(selectedSong, idx, true)}
                            className={`w-full text-left rounded-md border border-l-[3px] px-2.5 py-2 transition cursor-pointer flex items-start gap-2.5 ${
                              isThisSlidePreview
                                ? 'border-sky-500/80 border-l-sky-500 bg-sky-50 dark:bg-sky-500/15 text-slate-950 dark:text-white shadow-xs'
                                : `${getSectionAccentBorder(slide.type)} border-transparent hover:border-slate-200 dark:hover:border-neutral-800 bg-white/80 dark:bg-[#0d0d0d] hover:bg-slate-100/80 dark:hover:bg-[#141414] text-slate-800 dark:text-neutral-200`
                            }`}
                          >
                            <span
                              className={`flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded text-[10px] font-bold mt-0.5 ${
                                isThisSlidePreview
                                  ? 'bg-sky-600 text-white'
                                  : 'bg-slate-100 dark:bg-neutral-800 text-slate-500 dark:text-neutral-400'
                              }`}
                            >
                              {idx + 1}
                            </span>
                            <div className="min-w-0 flex-1 text-[12.5px] font-medium leading-snug whitespace-pre-line">
                              {slide.lines.join('\n')}
                            </div>
                          </button>
                        </React.Fragment>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-slate-500 dark:text-neutral-400">
                  <BookOpen className="h-8 w-8 mb-2 text-slate-300 dark:text-neutral-700" />
                  <p className="text-xs font-semibold text-slate-700 dark:text-neutral-300">
                    Pilih Lagu di Pustaka Kiri
                  </p>
                  <p className="text-[11px] mt-0.5">
                    Klik 1× untuk Pratinjau • Klik 2× untuk langsung Live
                  </p>
                </div>
              )}
            </div>

            {/* PINNED BOTTOM 16:9 MONITOR PRATINJAU (VanoWorship-style) */}
            <div className="shrink-0 p-2.5 border-t border-slate-200 dark:border-neutral-800/80 bg-slate-50 dark:bg-[#0a0a0a] space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[10px]">
                <span className="inline-flex items-center gap-1.5 font-extrabold uppercase tracking-wider text-sky-600 dark:text-sky-400 shrink-0">
                  <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                  Monitor Pratinjau
                </span>
                <span className="truncate text-slate-500 dark:text-neutral-400 font-medium">
                  {previewNowSummary}
                </span>
              </div>
              <div
                onDoubleClick={goLiveFromPreview}
                title="Klik ganda untuk langsung Go Live ke Proyektor"
                className={`relative w-full aspect-video rounded-xl overflow-hidden border shadow-sm transition cursor-pointer ${
                  hasPendingPreview
                    ? 'border-sky-500/80 ring-1 ring-sky-400/35'
                    : 'border-slate-300 dark:border-neutral-800'
                }`}
              >
                <SlideCanvas
                  state={effectivePreviewState}
                  isPreview
                  className="h-full w-full"
                />
              </div>
            </div>
          </section>
        )}

        {/* ================= KOLOM 3 (KANAN — LIVE PROYEKTOR INDEPENDEN) ================= */}
        <section className="flex flex-col min-h-[460px] lg:min-h-0 lg:overflow-hidden bg-white dark:bg-[#060606]">
          {/* LIVE HEADER BAR */}
          <div className="shrink-0 px-3 py-2 border-b border-slate-200 dark:border-neutral-800/80 bg-slate-50 dark:bg-[#0a0a0a] space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <Radio
                    className={`h-3.5 w-3.5 shrink-0 ${
                      liveState.mode === 'live'
                        ? 'text-rose-500 animate-pulse'
                        : 'text-slate-400 dark:text-neutral-500'
                    }`}
                  />
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    Live
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.2 text-[9.5px] font-bold ${
                      liveState.mode === 'live'
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : liveState.mode === 'clear'
                        ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
                        : liveState.mode === 'logo'
                        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                        : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {liveState.mode === 'live' ? 'Tayang' : projectorModeLabel}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-neutral-400 truncate mt-0.5">
                  {liveState.songTitle || liveNowSummary}
                </p>
              </div>

              {/* Prev / Next Live Steppers + Media/Countdown quick actions */}
              <div className="flex items-center gap-1 shrink-0">
                {!showPreviewPane && liveSongResolved && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingReferenceUrl(undefined);
                      setEditingSong(liveSongResolved);
                    }}
                    title="Edit lirik lagu yang sedang Live"
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-2 py-1 text-[10.5px] font-semibold text-slate-700 dark:text-neutral-200 hover:border-amber-500 transition cursor-pointer"
                  >
                    <Edit3 className="h-3 w-3" />
                    Edit
                  </button>
                )}
                {liveState.contentType === 'media' && liveState.mediaType === 'video' && (
                  <button
                    type="button"
                    onClick={toggleLiveMediaMute}
                    title={liveState.mediaMuted ? 'Nyalakan suara video' : 'Bisukan suara video'}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-2 py-1 text-[10.5px] font-semibold text-slate-700 dark:text-neutral-200 hover:border-amber-500 transition cursor-pointer"
                  >
                    {liveState.mediaMuted ? (
                      <VolumeX className="h-3 w-3 text-rose-500" />
                    ) : (
                      <Volume2 className="h-3 w-3 text-emerald-500" />
                    )}
                  </button>
                )}
                {liveState.contentType === 'countdown' && (
                  <button
                    type="button"
                    onClick={togglePauseLiveCountdown}
                    title={liveState.countdownPaused ? 'Lanjutkan Countdown' : 'Jeda Countdown'}
                    className="inline-flex items-center gap-1 rounded-md border border-sky-500/40 bg-sky-500/10 px-2 py-1 text-[10.5px] font-semibold text-sky-600 dark:text-sky-300 hover:bg-sky-500/20 transition cursor-pointer"
                  >
                    {liveState.countdownPaused ? (
                      <>
                        <Play className="h-3 w-3 fill-current" />
                        Lanjut
                      </>
                    ) : (
                      <>
                        <Pause className="h-3 w-3 fill-current" />
                        Jeda
                      </>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => stepLiveSlide(-1)}
                  title="Slide Live Sebelumnya (←)"
                  aria-label="Sebelumnya"
                  disabled={
                    liveState.contentType === 'ppt'
                      ? pptDecks.length === 0
                      : liveState.contentType === 'media'
                      ? mediaItems.length <= 1
                      : liveState.contentType === 'scripture'
                      ? bibleSlides.length === 0
                      : liveSlides.length === 0 && selectedSlides.length === 0
                  }
                  className="inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 h-7 w-7 text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 disabled:opacity-35 transition cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => stepLiveSlide(1)}
                  title="Slide Live Berikutnya (→)"
                  aria-label="Berikutnya"
                  disabled={
                    liveState.contentType === 'ppt'
                      ? pptDecks.length === 0
                      : liveState.contentType === 'media'
                      ? mediaItems.length <= 1
                      : liveState.contentType === 'scripture'
                      ? bibleSlides.length === 0
                      : liveSlides.length === 0 && selectedSlides.length === 0
                  }
                  className="inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 h-7 w-7 text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 disabled:opacity-35 transition cursor-pointer"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* 4 LIVE OUTPUT MODE CONTROLS (Lirik | Clear | Sambutan | Gelap) */}
            <div className="grid grid-cols-4 gap-1">
              <button
                type="button"
                onClick={() => setProjectionMode('live')}
                className={`inline-flex items-center justify-center gap-1 rounded-md border py-1 text-[10.5px] font-bold transition cursor-pointer ${
                  liveState.mode === 'live'
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/80 text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Radio className="h-3 w-3 shrink-0" />
                <span>Lirik</span>
              </button>
              <button
                type="button"
                onClick={() => setProjectionMode('clear')}
                title="Clear teks (background tetap jalan) — Shortcut: C"
                className={`inline-flex items-center justify-center gap-1 rounded-md border py-1 text-[10.5px] font-bold transition cursor-pointer ${
                  liveState.mode === 'clear'
                    ? 'border-sky-500 bg-sky-50 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300'
                    : 'border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/80 text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <EyeOff className="h-3 w-3 shrink-0" />
                <span>Clear</span>
              </button>
              <button
                type="button"
                onClick={() => setProjectionMode('logo')}
                title="Tampilkan layar Sambutan — Shortcut: L"
                className={`inline-flex items-center justify-center gap-1 rounded-md border py-1 text-[10.5px] font-bold transition cursor-pointer ${
                  liveState.mode === 'logo'
                    ? 'border-amber-500 bg-amber-50 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300'
                    : 'border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/80 text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Tv className="h-3 w-3 shrink-0" />
                <span>Sambutan</span>
              </button>
              <button
                type="button"
                onClick={() => setProjectionMode('black')}
                title="Layar gelap penuh — Shortcut: B"
                className={`inline-flex items-center justify-center gap-1 rounded-md border py-1 text-[10.5px] font-bold transition cursor-pointer ${
                  liveState.mode === 'black'
                    ? 'border-rose-500 bg-rose-50 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300'
                    : 'border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/80 text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Square className="h-2.5 w-2.5 fill-current shrink-0" />
                <span>Gelap</span>
              </button>
            </div>
          </div>

          {/* WHEN PRATINJAU IS HIDDEN: EXPOSE COMPACT STUDIO TOOL STRIP RIGHT HERE IN LIVE COLUMN */}
          {!showPreviewPane && (
            <>
              <div className="shrink-0 px-2.5 py-1.5 border-b border-slate-200 dark:border-neutral-800/80 bg-white dark:bg-[#080808] flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => togglePreviewDrawer('backgrounds')}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10.5px] font-semibold transition cursor-pointer ${
                    previewDrawerTab === 'backgrounds'
                      ? 'border-sky-500 bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300'
                      : 'border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900/90 text-slate-700 dark:text-neutral-300'
                  }`}
                >
                  <ImageIcon className="h-3 w-3 text-amber-500" />
                  Background
                </button>
                <button
                  type="button"
                  onClick={() => togglePreviewDrawer('countdown')}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10.5px] font-semibold transition cursor-pointer ${
                    previewDrawerTab === 'countdown'
                      ? 'border-sky-500 bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300'
                      : 'border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900/90 text-slate-700 dark:text-neutral-300'
                  }`}
                >
                  <Timer className="h-3 w-3 text-sky-500" />
                  Countdown
                </button>
                <button
                  type="button"
                  onClick={() => togglePreviewDrawer('typography')}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10.5px] font-semibold transition cursor-pointer ${
                    previewDrawerTab === 'typography'
                      ? 'border-sky-500 bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300'
                      : 'border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900/90 text-slate-700 dark:text-neutral-300'
                  }`}
                >
                  <Tv className="h-3 w-3 text-amber-500" />
                  Sambutan
                </button>
                <button
                  type="button"
                  onClick={() => togglePreviewDrawer('announcements')}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10.5px] font-semibold transition cursor-pointer ${
                    previewDrawerTab === 'announcements'
                      ? 'border-sky-500 bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300'
                      : 'border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900/90 text-slate-700 dark:text-neutral-300'
                  }`}
                >
                  <Megaphone className="h-3 w-3 text-emerald-500" />
                  Warta
                </button>
                <div className="ml-auto flex items-center gap-1 rounded-md border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900/90 px-1.5 h-[26px]">
                  <Sparkles className="h-3 w-3 text-amber-500 shrink-0" />
                  <select
                    aria-label="Pilih Font Teks Live"
                    value={
                      FONT_PRESETS.some((f) => f.id === liveState.typography.fontFamily)
                        ? liveState.typography.fontFamily
                        : 'sans'
                    }
                    onChange={(e) => handleSelectFont(e.target.value as FontFamilyOption)}
                    className="bg-transparent text-[10.5px] font-semibold text-slate-800 dark:text-neutral-200 focus:outline-none cursor-pointer"
                  >
                    {FONT_PRESETS.map((f) => (
                      <option
                        key={f.id}
                        value={f.id}
                        className="bg-white dark:bg-neutral-900 text-slate-900 dark:text-white"
                      >
                        {f.label}
                      </option>
                    ))}
                  </select>
                  <label
                    title="Ubah warna teks Live"
                    className="relative flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-slate-300 dark:border-white/60 cursor-pointer"
                    style={{
                      backgroundColor: liveState.typography.textColor || '#ffffff',
                    }}
                  >
                    <input
                      type="color"
                      aria-label="Pilih warna teks Live"
                      value={liveState.typography.textColor || '#ffffff'}
                      onChange={(e) => updateTypography({ textColor: e.target.value })}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>
              {previewDrawerTab !== 'none' && (
                <div className="shrink-0 h-[250px] flex flex-col border-b border-slate-200 dark:border-neutral-800 bg-slate-50/60 dark:bg-[#0a0a0a]">
                  <div className="shrink-0 px-2.5 py-1 border-b border-slate-200/80 dark:border-neutral-800/70 flex items-center justify-between text-[10.5px]">
                    <span className="font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                      {previewDrawerTab === 'backgrounds'
                        ? 'Background & Video Motion'
                        : previewDrawerTab === 'countdown'
                        ? 'Countdown Ibadah'
                        : previewDrawerTab === 'typography'
                        ? 'Pengaturan Teks & Sambutan'
                        : 'Warta & Pengumuman'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPreviewDrawerTab('none')}
                      className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:text-neutral-400 hover:bg-slate-200 dark:hover:bg-neutral-800 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                      Tutup
                    </button>
                  </div>
                  {renderStudioBody(false)}
                </div>
              )}
            </>
          )}

          {/* INDEPENDENT LIVE SLIDE LIST (KLIK LANGSUNG GANTI PROYEKTOR TANPA GANGGU PRATINJAU!) */}
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-slate-50/40 dark:bg-[#050505]">
            {liveState.contentType === 'song' && liveSlides.length > 0 ? (
              <>
                {/* Quick Section Jump Chips for LIVE song */}
                <div className="shrink-0 px-2.5 py-1.5 border-b border-slate-200/70 dark:border-neutral-800/70 flex items-center gap-1 overflow-x-auto bg-white dark:bg-[#070707]">
                  {liveSlides.map((slide, idx) => {
                    const code = getShortSectionCode(slide.label, slide.type, idx);
                    const isActive = liveState.slideIndex === idx;
                    const isChorus =
                      slide.type === 'chorus' ||
                      slide.label.toLowerCase().includes('reff') ||
                      slide.label.toLowerCase().includes('chorus');

                    return (
                      <button
                        key={`lchip-${slide.id}`}
                        type="button"
                        onClick={() => {
                          jumpToLiveSongSlide(idx);
                          document
                            .getElementById(`live-slide-${idx}`)
                            ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                        }}
                        title={`Langsung tayang ${slide.label} ke Proyektor`}
                        className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold transition cursor-pointer ${
                          isActive
                            ? 'bg-rose-600 text-white shadow-xs'
                            : isChorus
                            ? 'bg-violet-500/15 text-violet-700 dark:text-violet-300 hover:bg-violet-500/25'
                            : 'bg-slate-100 dark:bg-neutral-800/90 text-slate-700 dark:text-neutral-300 hover:bg-slate-200 dark:hover:bg-neutral-700'
                        }`}
                      >
                        {code}
                      </button>
                    );
                  })}
                </div>

                {/* Live Numbered Slide Rows (VanoWorship crimson active highlight!) */}
                <div className="flex-1 overflow-y-auto px-2.5 py-2 space-y-1">
                  {liveSlides.map((slide, idx) => {
                    const prevLabel = idx > 0 ? liveSlides[idx - 1].label : null;
                    const showSectionHeading = slide.label !== prevLabel;
                    const isThisLive = liveState.slideIndex === idx;
                    const isChorus =
                      slide.type === 'chorus' ||
                      slide.label.toLowerCase().includes('reff') ||
                      slide.label.toLowerCase().includes('chorus');

                    return (
                      <React.Fragment key={`live-${slide.id}`}>
                        {showSectionHeading && (
                          <div className="pt-1.5 first:pt-0 pb-0.5">
                            <span
                              className={`inline-block rounded px-1.5 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wider ${
                                isChorus
                                  ? 'bg-violet-500/20 text-violet-700 dark:text-violet-300'
                                  : slide.type === 'bridge'
                                  ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                                  : 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                              }`}
                            >
                              {slide.label}
                            </span>
                          </div>
                        )}
                        <button
                          id={`live-slide-${idx}`}
                          type="button"
                          onClick={() => jumpToLiveSongSlide(idx)}
                          className={`w-full text-left rounded-md border border-l-[3px] px-2.5 py-2 transition cursor-pointer flex items-start gap-2.5 ${
                            isThisLive
                              ? 'border-rose-500/80 border-l-rose-500 bg-rose-50 dark:bg-rose-950/45 text-slate-950 dark:text-white shadow-xs'
                              : `${getSectionAccentBorder(slide.type)} border-transparent hover:border-slate-200 dark:hover:border-neutral-800 bg-white/80 dark:bg-[#0d0d0d] hover:bg-slate-100/80 dark:hover:bg-[#141414] text-slate-800 dark:text-neutral-200`
                          }`}
                        >
                          <span
                            className={`flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded text-[10px] font-bold mt-0.5 ${
                              isThisLive
                                ? 'bg-rose-600 text-white'
                                : 'bg-slate-100 dark:bg-neutral-800 text-slate-500 dark:text-neutral-400'
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <div className="min-w-0 flex-1 text-[12.5px] font-medium leading-snug whitespace-pre-line">
                            {slide.lines.join('\n')}
                          </div>
                        </button>
                      </React.Fragment>
                    );
                  })}
                </div>
              </>
            ) : liveState.contentType === 'ppt' && livePptDeck ? (
              <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
                {livePptDeck.slides.map((slide, idx) => {
                  const isThisLive = liveState.slideIndex === idx;
                  return (
                    <button
                      key={`live-ppt-${slide.id}`}
                      type="button"
                      onClick={() => jumpToLivePptSlide(idx)}
                      className={`w-full text-left rounded-lg border border-l-[3px] p-2.5 transition cursor-pointer flex items-start gap-2.5 ${
                        isThisLive
                          ? 'border-rose-500/80 border-l-rose-500 bg-rose-50 dark:bg-rose-950/45'
                          : 'border-slate-200/80 dark:border-neutral-800/80 border-l-amber-500 bg-white dark:bg-[#0d0d0d] hover:border-rose-400'
                      }`}
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded text-[10px] font-bold ${
                          isThisLive
                            ? 'bg-rose-600 text-white'
                            : 'bg-slate-100 dark:bg-neutral-800 text-slate-600 dark:text-neutral-300'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[12px] font-bold text-slate-900 dark:text-white truncate">
                          {slide.title || `Slide ${idx + 1}`}
                        </p>
                        {slide.lines.length > 0 && (
                          <p className="text-[11px] text-slate-600 dark:text-neutral-400 line-clamp-2">
                            {slide.lines.join(' ')}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : liveState.contentType === 'scripture' &&
              liveState.songId === currentBibleKey &&
              bibleSlides.length > 0 ? (
              <div className="flex-1 overflow-y-auto p-2 space-y-1">
                {bibleSlides.map((slide, idx) => {
                  const isThisLive = liveState.slideIndex === idx;
                  return (
                    <button
                      key={`live-bible-${slide.id}`}
                      type="button"
                      onClick={() => projectBibleSlide(idx, true)}
                      className={`w-full text-left rounded-lg border border-l-[3px] px-2.5 py-2 transition cursor-pointer ${
                        isThisLive
                          ? 'border-rose-500/80 border-l-rose-500 bg-rose-50 dark:bg-rose-950/45'
                          : 'border-slate-200/80 dark:border-neutral-800/80 border-l-indigo-500 bg-white dark:bg-[#0d0d0d] hover:border-rose-400'
                      }`}
                    >
                      <span className="text-[10px] font-bold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                        {bibleBook.name} {bibleChapter}:{slide.startVerse}
                        {slide.endVerse !== slide.startVerse ? `–${slide.endVerse}` : ''}
                      </span>
                      <p className="text-[12px] leading-snug text-slate-800 dark:text-neutral-200 line-clamp-3 mt-0.5">
                        {slide.lines.join(' ')}
                      </p>
                    </button>
                  );
                })}
              </div>
            ) : liveState.contentType === 'youtube' && liveState.youtubeVideoId ? (
              <div className="flex-1 flex flex-col items-center justify-center p-4 text-center space-y-3">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-red-500/15 px-3 py-1 text-[11px] font-bold text-red-500">
                  <Youtube className="h-3.5 w-3.5" />
                  Video YouTube Sedang Live
                </div>
                <p className="text-xs font-semibold text-slate-800 dark:text-neutral-200 max-w-xs line-clamp-2">
                  {liveState.songTitle || 'YouTube Video'}
                </p>
                <div className="grid grid-cols-2 gap-1.5 w-full max-w-[260px]">
                  <button
                    type="button"
                    onClick={() => controlLiveYouTube('toggle-play')}
                    className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-neutral-950 py-1.5 text-[11px] font-bold cursor-pointer"
                  >
                    {liveState.youtubePlaying !== false ? (
                      <>
                        <Pause className="h-3 w-3 fill-current" />
                        Jeda
                      </>
                    ) : (
                      <>
                        <Play className="h-3 w-3 fill-current" />
                        Putar
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => controlLiveYouTube('toggle-mute')}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-neutral-200 cursor-pointer"
                  >
                    {liveState.youtubeMuted ? (
                      <>
                        <VolumeX className="h-3 w-3 text-rose-500" />
                        Bisu
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3 w-3 text-emerald-500" />
                        Suara
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => controlLiveYouTube('restart')}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-neutral-200 cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Ulang
                  </button>
                  <button
                    type="button"
                    onClick={() => controlLiveYouTube('stop')}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 py-1.5 text-[11px] font-semibold text-rose-600 dark:text-rose-300 cursor-pointer"
                  >
                    <Square className="h-3 w-3 fill-current" />
                    Stop
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-5 text-center space-y-2 text-slate-500 dark:text-neutral-400">
                <Radio className="h-7 w-7 text-slate-300 dark:text-neutral-700" />
                <p className="text-xs font-semibold text-slate-700 dark:text-neutral-200">
                  {liveNowSummary}
                </p>
                {liveState.contentType === 'countdown' && (
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={togglePauseLiveCountdown}
                      className="inline-flex items-center gap-1 rounded-lg bg-sky-600 hover:bg-sky-500 px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer"
                    >
                      {liveState.countdownPaused ? (
                        <>
                          <Play className="h-3 w-3 fill-current" />
                          Lanjutkan
                        </>
                      ) : (
                        <>
                          <Pause className="h-3 w-3 fill-current" />
                          Jeda
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => startCountdownLive(countdownMinutes)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-3 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-neutral-200 cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Ulang
                    </button>
                  </div>
                )}
                {showPreviewPane && (
                  <p className="text-[11px] max-w-xs">
                    Pilih slide di Pratinjau lalu klik <strong>Go Live</strong> untuk menayangkannya di proyektor.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* PINNED BOTTOM 16:9 MONITOR LIVE OUTPUT (VanoWorship-style) */}
          <div className="shrink-0 p-2.5 border-t border-slate-200 dark:border-neutral-800/80 bg-slate-50 dark:bg-[#0a0a0a] space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[10px]">
              <span className="inline-flex items-center gap-1.5 font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 shrink-0">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Monitor Live Output
              </span>
              <span className="truncate text-slate-500 dark:text-neutral-400 font-medium">
                {liveNowSummary}
              </span>
            </div>
            <div
              className={`relative w-full aspect-video rounded-xl overflow-hidden border shadow-sm transition ${
                liveState.mode === 'live'
                  ? 'border-emerald-500/75 ring-1 ring-emerald-500/25'
                  : 'border-slate-300 dark:border-neutral-800'
              }`}
            >
              <SlideCanvas state={liveState} isPreview className="h-full w-full" />
            </div>
          </div>
        </section>
      </div>

      {/* SLIM VANOWORSHIP-STYLE BOTTOM STATUS BAR */}
      <footer className="shrink-0 h-8 px-3 border-t border-slate-200 dark:border-neutral-800/80 bg-white dark:bg-[#060606] flex items-center justify-between gap-3 text-[11px] text-slate-500 dark:text-neutral-400">
        <span className="truncate hidden sm:inline">
          {showPreviewPane
            ? 'Klik 1× = Pratinjau • Klik 2× / Go Live = Tayang ke Proyektor'
            : 'Mode Cepat: Klik langsung tayang ke Proyektor'}
        </span>

        <button
          type="button"
          onClick={toggleShowPreviewPane}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-neutral-200 hover:border-sky-500 hover:text-sky-600 dark:hover:text-sky-400 transition cursor-pointer shrink-0"
        >
          <Columns2 className="h-3 w-3" />
          <span>{showPreviewPane ? 'Sembunyikan Pratinjau' : 'Tampilkan Pratinjau'}</span>
        </button>

        <div className="flex items-center gap-2.5 shrink-0">
          <span className="hidden md:inline text-[10.5px]">
            <kbd className="rounded bg-slate-100 dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 px-1 py-0.2 text-[10px]">
              ← →
            </kbd>{' '}
            Live •{' '}
            <kbd className="rounded bg-slate-100 dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 px-1 py-0.2 text-[10px]">
              G
            </kbd>{' '}
            Go Live
          </span>
          <span
            className={`inline-flex items-center gap-1 font-semibold ${
              projectorConnected
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-slate-500 dark:text-neutral-400'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                projectorConnected ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400 dark:bg-neutral-600'
              }`}
            />
            {projectorConnected ? 'Proyektor Terhubung' : 'Monitor Lokal'}
          </span>
        </div>
      </footer>

      {/* SINGLE-SCREEN FULLSCREEN OVERLAY */}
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

      {/* EASYWORSHIP & MULTI-FORMAT IMPORTER MODAL */}
      {easyWorshipModalOpen && (
        <EasyWorshipImportModal
          existingSongTitles={new Set(songs.map((s) => s.title.toLowerCase().trim()))}
          isCloudSignedIn={Boolean(cloudUser)}
          onImportSongs={(importedSongs) => {
            if (importedSongs.length === 0) return;
            const merged = [...importedSongs, ...songs];
            setSongs(merged);
            saveSongs(merged);
            setSelectedSong(importedSongs[0]);
            setLeftTab('songs');
            setCenterView('song');
            showToast(
              cloudUser
                ? `Berhasil mengimpor ${importedSongs.length} lagu (otomatis sinkron ke Cloud)!`
                : `Berhasil mengimpor ${importedSongs.length} lagu baru!`
            );
          }}
          onClose={() => setEasyWorshipModalOpen(false)}
        />
      )}

      {/* CLOUD SYNC & AUTH MODAL */}
      {cloudModalOpen && (
        <CloudSyncModal
          user={cloudUser}
          isAdmin={isCloudAdmin}
          churchLabel={churchLabel}
          onChurchLabelChange={handleChurchLabelChange}
          syncStatus={syncStatus}
          lastSyncedAt={lastSyncedAt}
          centralSongCount={centralSongCount}
          localStats={{
            customSongs: songs.filter((s) => s.source === 'custom').length,
            schedule: scheduleIds.length,
            announcements: announcements.length,
            youtube: youtubeItems.length,
          }}
          customSongs={songs.filter((s) => s.source === 'custom')}
          scheduleSongs={scheduleIds
            .map((id) => songs.find((s) => s.id === id))
            .filter((s): s is Song => Boolean(s))}
          announcements={announcements}
          youtubeItems={youtubeItems}
          onOpenSongInStudio={(song) => {
            setSelectedSong(song);
            setLeftTab('songs');
            setCenterView('song');
            setCloudModalOpen(false);
          }}
          onOpenImportModal={() => {
            setCloudModalOpen(false);
            setEasyWorshipModalOpen(true);
          }}
          onOpenNewSong={() => {
            setCloudModalOpen(false);
            setEditingReferenceUrl(undefined);
            setEditingSong(null);
          }}
          onOpenAnnouncementsInStudio={() => {
            setStudioTab('announcements');
            setCloudModalOpen(false);
          }}
          onOpenYouTubeInStudio={(item) => {
            setSelectedYoutubeId(item.id);
            setLeftTab('media');
            setMediaSubTab('youtube');
            setCenterView('youtube');
            setCloudModalOpen(false);
          }}
          onPushToCloud={() => handlePushToCloud(cloudUser, false)}
          onPullFromCloud={() => handlePullFromCloud(cloudUser, false)}
          onRefreshCentral={() => handleRefreshCentral(false)}
          onSignedIn={handleCloudSignedIn}
          onSignedOut={handleCloudSignedOut}
          onClose={() => setCloudModalOpen(false)}
        />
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

      {/* TOAST NOTIFICATION */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl border border-amber-400 dark:border-amber-500/40 bg-white dark:bg-[#121212]/95 px-4 py-2.5 text-xs font-semibold text-slate-900 dark:text-amber-100 shadow-2xl backdrop-blur-md animate-fade-in">
          {toast}
        </div>
      )}
    </div>
  );
};
