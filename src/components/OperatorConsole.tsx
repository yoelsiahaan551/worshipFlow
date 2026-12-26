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
  const [dualScreenMode, setDualScreenMode] = useState<boolean>(true);
  const dualScreenModeRef = useRef<boolean>(true);
  const [previewState, setPreviewState] = useState<LiveProjectionState | null>(null);
  const previewStateRef = useRef<LiveProjectionState | null>(null);
  const [countdownMinutes, setCountdownMinutes] = useState<number>(5);
  const [countdownTitle, setCountdownTitle] = useState<string>('IBADAH SEGERA DIMULAI');
  const [countdownSubtitle, setCountdownSubtitle] = useState<string>(
    'Selamat Datang • Tuhan Yesus Memberkati'
  );
  const [studioPopupOpen, setStudioPopupOpen] = useState(false);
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
    // Always enforce the user's saved/locked font & typography across all song switches
    const enforcedState: LiveProjectionState = {
      ...nextState,
      typography: { ...lockedTypographyRef.current },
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

  const toggleDualScreenMode = useCallback((next: boolean) => {
    setDualScreenMode(next);
    dualScreenModeRef.current = next;
    try {
      localStorage.setItem('worshell_dual_screen_v1', next ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
    showToast(
      next
        ? 'Mode 2 Layar aktif (Preview kiri & Live kanan — klik Go Live untuk menayangkan)'
        : 'Mode 1 Layar aktif (klik slide langsung tayang ke proyektor)'
    );
  }, [showToast]);

  const stageOrBroadcast = useCallback(
    (candidateState: LiveProjectionState, forceLive = false) => {
      const normalized: LiveProjectionState = {
        ...candidateState,
        typography: { ...lockedTypographyRef.current },
        updatedAt: Date.now(),
      };
      setPreviewState(normalized);
      previewStateRef.current = normalized;

      const curLive = liveStateRef.current;
      const sameActiveSource =
        Boolean(normalized.songId) &&
        curLive.songId === normalized.songId &&
        curLive.contentType === normalized.contentType;

      if (!dualScreenModeRef.current || forceLive || sameActiveSource) {
        broadcastLiveState(normalized);
      }
    },
    [broadcastLiveState]
  );

  const goLiveFromPreview = useCallback(() => {
    const staged = previewStateRef.current;
    if (!staged) return;
    let nextToGoLive: LiveProjectionState = {
      ...staged,
      mode: 'live',
      typography: { ...lockedTypographyRef.current },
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
    setPreviewState(nextToGoLive);
    previewStateRef.current = nextToGoLive;
    broadcastLiveState(nextToGoLive);
    showToast(
      nextToGoLive.songTitle
        ? `Go Live: "${nextToGoLive.songTitle}" sedang tayang`
        : 'Go Live ke Proyektor!'
    );
  }, [broadcastLiveState, countdownMinutes, showToast]);

  const buildCountdownState = useCallback(
    (durationSec: number, startImmediately: boolean): LiveProjectionState => {
      const safeDur = Math.max(10, Math.round(durationSec));
      const cleanTitle = countdownTitle.trim() || 'IBADAH SEGERA DIMULAI';
      const cleanSub = countdownSubtitle.trim();
      return {
        ...liveStateRef.current,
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
      if (!dualScreenModeRef.current) {
        const liveNext = buildCountdownState(mins * 60, true);
        setPreviewState(liveNext);
        previewStateRef.current = liveNext;
        broadcastLiveState(liveNext);
        showToast(`Countdown ${mins} menit dimulai di proyektor!`);
      } else {
        showToast(`Countdown ${mins} menit siap di Preview — klik Go Live untuk memulai!`);
      }
    },
    [countdownMinutes, buildCountdownState, broadcastLiveState, showToast]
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
      const savedDual = localStorage.getItem('worshell_dual_screen_v1');
      if (savedDual === '0') {
        setDualScreenMode(false);
        dualScreenModeRef.current = false;
      }
    } catch {
      // Default dark + dual screen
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

  const liveSlides = useMemo(() => {
    if (!liveSongRef) return [];
    return parseLyricsToSlides(liveSongRef.rawLyrics);
  }, [liveSongRef]);

  const projectSlide = useCallback(
    (song: Song, slideIndex: number, forceLive = false) => {
      const slides = parseLyricsToSlides(song.rawLyrics);
      if (slides.length === 0) return;
      const safeIndex = Math.max(0, Math.min(slideIndex, slides.length - 1));
      const slide = slides[safeIndex];
      setLiveSongRef(song);

      // EasyWorship Mode Lock: if Clear, Sambutan (logo), or Gelap (black) is active,
      // keep it locked even when clicking other slides so operator can prepare safely until clicking "Lirik"
      const currentMode = liveStateRef.current.mode;
      const nextMode: ProjectionMode =
        !forceLive && currentMode !== 'live' ? currentMode : 'live';

      stageOrBroadcast(
        {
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

  // In 2-screen Preview+Live mode, selecting a different song in the library automatically loads its Slide 1 into Preview without disturbing Live
  useEffect(() => {
    if (!dualScreenMode || !selectedSong) return;
    if (previewStateRef.current?.songId === selectedSong.id) return;
    const slides = parseLyricsToSlides(selectedSong.rawLyrics);
    if (slides.length === 0) return;
    const staged: LiveProjectionState = {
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
      songId: selectedSong.id,
      songTitle: selectedSong.title,
      songArtist: selectedSong.artist,
      slideIndex: 0,
      slideLabel: slides[0].label,
      slideLines: slides[0].lines,
      totalSlides: slides.length,
      mode: 'live',
      typography: { ...lockedTypographyRef.current },
      updatedAt: Date.now(),
    };
    setPreviewState(staged);
    previewStateRef.current = staged;
  }, [dualScreenMode, selectedSong]);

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
          projectPptSlide(activeDeck, nextIdx);
          return;
        }
      }

      if (centerView === 'ppt' && selectedPptDeck && selectedPptDeck.slides.length > 0) {
        projectPptSlide(selectedPptDeck, delta > 0 ? 0 : selectedPptDeck.slides.length - 1);
        return;
      }

      if (liveStateRef.current.contentType === 'media' && mediaItems.length > 0) {
        const currentIdx = mediaItems.findIndex(
          (m) => `media:${m.id}` === liveStateRef.current.songId
        );
        const baseIdx = currentIdx >= 0 ? currentIdx : 0;
        const nextIdx = Math.max(0, Math.min(mediaItems.length - 1, baseIdx + delta));
        projectMediaItem(mediaItems[nextIdx], false);
        return;
      }

      if (liveStateRef.current.contentType === 'announcement' && announcements.length > 0) {
        const currentIdx = announcements.findIndex(
          (a) => `ann:${a.id}` === liveStateRef.current.songId
        );
        const baseIdx = currentIdx >= 0 ? currentIdx : 0;
        const nextIdx = Math.max(0, Math.min(announcements.length - 1, baseIdx + delta));
        projectAnnouncement(announcements[nextIdx], nextIdx, announcements.length, false);
        return;
      }

      if (
        (liveStateRef.current.contentType === 'scripture' || centerView === 'bible') &&
        bibleSlides.length > 0 &&
        liveStateRef.current.songId === `bible:${bibleTranslation}:${bibleBook.id}:${bibleChapter}`
      ) {
        const nextIdx = Math.max(
          0,
          Math.min(bibleSlides.length - 1, liveStateRef.current.slideIndex + delta)
        );
        projectBibleSlide(nextIdx);
        return;
      }

      if (centerView === 'bible' && bibleSlides.length > 0) {
        projectBibleSlide(delta > 0 ? 0 : bibleSlides.length - 1);
        return;
      }

      const targetSong = liveSongRef || selectedSong;
      if (!targetSong) return;
      const slides = parseLyricsToSlides(targetSong.rawLyrics);
      if (slides.length === 0) return;

      const currentIdx =
        liveStateRef.current.songId === targetSong.id ? liveStateRef.current.slideIndex : -1;
      const nextIdx = Math.max(0, Math.min(slides.length - 1, currentIdx + delta));
      projectSlide(targetSong, nextIdx);
    },
    [
      pptDecks,
      selectedPptDeck,
      projectPptSlide,
      mediaItems,
      projectMediaItem,
      announcements,
      projectAnnouncement,
      centerView,
      bibleSlides,
      bibleTranslation,
      bibleBook.id,
      bibleChapter,
      projectBibleSlide,
      liveSongRef,
      selectedSong,
      projectSlide,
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
      const nextCustomUrl = customUrl ?? liveStateRef.current.customBackgroundUrl;
      const nextCustomType = customType ?? liveStateRef.current.customBackgroundType;
      if (previewStateRef.current) {
        const nextPreview: LiveProjectionState = {
          ...previewStateRef.current,
          backgroundId: presetId,
          customBackgroundUrl: nextCustomUrl,
          customBackgroundType: nextCustomType,
          updatedAt: Date.now(),
        };
        setPreviewState(nextPreview);
        previewStateRef.current = nextPreview;
      }
      broadcastLiveState({
        ...liveStateRef.current,
        backgroundId: presetId,
        customBackgroundUrl: nextCustomUrl,
        customBackgroundType: nextCustomType,
        updatedAt: Date.now(),
      });
    },
    [broadcastLiveState]
  );

  const updateTypography = useCallback(
    (patch: Partial<TypographySettings>, toastMsg?: string) => {
      const nextTypography: TypographySettings = {
        ...lockedTypographyRef.current,
        ...patch,
      };
      lockedTypographyRef.current = nextTypography;
      saveTypographySettings(nextTypography);
      if (previewStateRef.current) {
        const nextPreview: LiveProjectionState = {
          ...previewStateRef.current,
          typography: nextTypography,
          updatedAt: Date.now(),
        };
        setPreviewState(nextPreview);
        previewStateRef.current = nextPreview;
      }
      broadcastLiveState({
        ...liveStateRef.current,
        typography: nextTypography,
        updatedAt: Date.now(),
      });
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
        `Style tulisan "${preset.label}" disimpan — tetap dipakai untuk semua lagu`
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
      if (e.key === 'Escape' && studioPopupOpen) {
        e.preventDefault();
        setStudioPopupOpen(false);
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
      } else if ((e.key === 'g' || e.key === 'G') && dualScreenModeRef.current) {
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
    studioPopupOpen,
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

    showToast(exists ? 'Perubahan lirik disimpan!' : `"${saved.title}" ditambahkan ke daftar lagu!`);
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
    dualScreenMode &&
      previewState &&
      (previewState.songId !== liveState.songId ||
        previewState.slideIndex !== liveState.slideIndex ||
        previewState.contentType !== liveState.contentType ||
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
                    const active = liveState.backgroundId === preset.id;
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
                        value={liveState.typography.churchName}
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
                        value={liveState.typography.welcomeMessage}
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
                        className="w-full h-1.5 accent-slate-900 dark:accent-neutral-200 cursor-pointer"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-medium text-slate-600 dark:text-neutral-400">
                          Gelapkan Background
                        </span>
                        <span className="font-mono tabular-nums text-[11px] font-medium text-slate-700 dark:text-neutral-300 bg-slate-100 dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded px-1.5 py-0.5">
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
                            liveState.typography.textAlign === 'center'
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
                            liveState.typography.textAlign === 'left'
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
                        value={liveState.typography.transition}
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
                            liveState.typography.textShadow === s.id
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
                      onClick={() => updateTypography({ uppercase: !liveState.typography.uppercase })}
                      className="w-full flex items-center justify-between px-3 py-2.5 text-left hover:bg-slate-100/70 dark:hover:bg-neutral-900/60 transition cursor-pointer"
                    >
                      <span className="text-xs font-medium text-slate-700 dark:text-neutral-300">
                        Huruf Besar Semua (ALL CAPS)
                      </span>
                      <span
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                          liveState.typography.uppercase
                            ? 'bg-slate-900 dark:bg-white'
                            : 'bg-slate-300 dark:bg-neutral-800'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform ${
                            liveState.typography.uppercase
                              ? 'translate-x-4.5 bg-white dark:bg-neutral-950'
                              : 'translate-x-0.5 bg-white dark:bg-neutral-400'
                          }`}
                        />
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateTypography({ showSongMeta: !liveState.typography.showSongMeta })
                      }
                      className="w-full flex items-center justify-between px-3 py-2.5 text-left hover:bg-slate-100/70 dark:hover:bg-neutral-900/60 transition cursor-pointer"
                    >
                      <span className="text-xs font-medium text-slate-700 dark:text-neutral-300">
                        Tampilkan Judul Lagu di Pojok Bawah
                      </span>
                      <span
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                          liveState.typography.showSongMeta
                            ? 'bg-slate-900 dark:bg-white'
                            : 'bg-slate-300 dark:bg-neutral-800'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform ${
                            liveState.typography.showSongMeta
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
                          liveState.backgroundId === bgOpt.id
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
                  {dualScreenMode && (
                    <button
                      type="button"
                      onClick={() => stageCountdown(countdownMinutes)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 px-3.5 py-2 text-xs font-bold text-sky-700 dark:text-sky-300 transition cursor-pointer"
                    >
                      <Timer className="h-3.5 w-3.5" />
                      Siapkan di Preview
                    </button>
                  )}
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
                            <span>Mode 1 Layar Fullscreen</span>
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
            <span className="hidden xl:inline">1 Layar</span>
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

      {/* MAIN 3-COLUMN MULTIMEDIA WORKSPACE */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[300px_1fr_340px] xl:grid-cols-[335px_1fr_405px] 2xl:grid-cols-[380px_1fr_460px] divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-neutral-800/80 overflow-y-auto lg:overflow-hidden">
        {/* ================= KOLOM 1 (KIRI): PILIH & CARI LAGU ================= */}
        <section className="flex flex-col min-h-[380px] lg:min-h-0 bg-white dark:bg-[#060606]">
          {/* Section Label */}
          <div className="px-3.5 pt-2.5 pb-1.5 flex items-center justify-between bg-slate-50 dark:bg-[#0a0a0a]">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
              Lagu / Alkitab / Media
            </span>
            <span className="text-[11px] text-slate-400 dark:text-neutral-500">
              {leftTab === 'bible'
                ? '66 Kitab'
                : leftTab === 'media'
                ? `${youtubeItems.length} YT • ${pptDecks.length} PPT • ${mediaItems.length} Media`
                : `${songs.length} offline`}
            </span>
          </div>

          {/* 4 Clean Unified Tabs: Lagu, Alkitab, Media/PPT, Jadwal */}
          <div className="grid grid-cols-4 px-2 pb-2.5 gap-1 border-b border-slate-200 dark:border-neutral-800/80 bg-slate-50 dark:bg-[#0a0a0a]">
            <button
              type="button"
              onClick={() => {
                setLeftTab('songs');
                setCenterView('song');
              }}
              className={`flex items-center justify-center gap-1 rounded-lg px-1 py-2 text-[11px] font-semibold whitespace-nowrap transition cursor-pointer ${
                leftTab === 'songs'
                  ? 'bg-white dark:bg-neutral-800 text-slate-900 dark:text-white shadow-xs border border-slate-200 dark:border-neutral-700'
                  : 'text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-neutral-800/40'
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
              className={`flex items-center justify-center gap-1 rounded-lg px-1 py-2 text-[11px] font-semibold whitespace-nowrap transition cursor-pointer ${
                leftTab === 'bible'
                  ? 'bg-white dark:bg-neutral-800 text-slate-900 dark:text-white shadow-xs border border-slate-200 dark:border-neutral-700'
                  : 'text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-neutral-800/40'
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
              className={`flex items-center justify-center gap-1 rounded-lg px-1 py-2 text-[11px] font-semibold whitespace-nowrap transition cursor-pointer ${
                leftTab === 'media'
                  ? 'bg-white dark:bg-neutral-800 text-slate-900 dark:text-white shadow-xs border border-slate-200 dark:border-neutral-700'
                  : 'text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-neutral-800/40'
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
            <button
              type="button"
              onClick={() => {
                setLeftTab('schedule');
                setCenterView('song');
              }}
              className={`flex items-center justify-center gap-1 rounded-lg px-1 py-2 text-[11px] font-semibold whitespace-nowrap transition cursor-pointer ${
                leftTab === 'schedule'
                  ? 'bg-white dark:bg-neutral-800 text-slate-900 dark:text-white shadow-xs border border-slate-200 dark:border-neutral-700'
                  : 'text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-neutral-800/40'
              }`}
            >
              <ListMusic className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
              Jadwal
              {scheduleSongs.length > 0 && (
                <span className="text-[10px] font-bold text-sky-600 dark:text-sky-400">
                  ({scheduleSongs.length})
                </span>
              )}
            </button>
          </div>

          {leftTab === 'songs' ? (
            /* DAFTAR LAGU TERPADU (CARI JUDUL, POTONGAN LIRIK/REFF, OFFLINE, 8 BUKU KIDUNG & ONLINE) */
            <div className="flex-1 min-h-0 flex flex-col">
              <div className="p-3 space-y-2.5 border-b border-slate-200 dark:border-neutral-800/70 bg-white dark:bg-[#090909]">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setCatalogLimit(80);
                    }}
                    placeholder="Cari judul lagu atau sepenggal lirik..."
                    className="w-full rounded-xl border border-slate-300 dark:border-neutral-700/80 bg-slate-50 dark:bg-neutral-950/90 pl-9 pr-8 py-2.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-neutral-500 focus:border-emerald-500 focus:bg-white dark:focus:bg-neutral-950 focus:outline-none transition"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setCatalogLimit(80);
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {/* Unified Category & Offline Filter Pills */}
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setCategoryFilter('all');
                      setCatalogLimit(80);
                    }}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                      categoryFilter === 'all'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-neutral-900 text-slate-600 dark:text-neutral-400 border border-slate-200 dark:border-neutral-800 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    Semua
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCategoryFilter('saved');
                      setCatalogLimit(80);
                    }}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                      categoryFilter === 'saved'
                        ? 'bg-amber-500 text-slate-950 shadow-xs'
                        : 'bg-slate-100 dark:bg-neutral-900 text-slate-600 dark:text-neutral-400 border border-slate-200 dark:border-neutral-800 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <HardDrive className="h-3 w-3" />
                    Tersimpan ({songs.length})
                  </button>
                  {CATEGORY_LABELS.filter((c) => c.id !== 'all').map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setCategoryFilter(cat.id);
                        setCatalogLimit(80);
                      }}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                        categoryFilter === cat.id
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-slate-100 dark:bg-neutral-900 text-slate-600 dark:text-neutral-400 border border-slate-200 dark:border-neutral-800 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-neutral-400">
                  <span>
                    {categoryFilter === 'saved'
                      ? 'Lagu tersimpan offline & hasil editan Anda'
                      : 'Klik judul lagu untuk membuka liriknya'}
                  </span>
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                    {categoryFilter === 'saved'
                      ? `${filteredLocalSongs.length} lagu`
                      : `${filteredCatalog.length} lagu`}
                  </span>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
                {/* SAVED OFFLINE SONGS SECTION (shown in "Tersimpan" filter, OR at top when searching in "Semua") */}
                {(categoryFilter === 'saved' ||
                  (categoryFilter === 'all' &&
                    searchQuery.trim().length > 0 &&
                    filteredLocalSongs.length > 0)) && (
                  <div className="space-y-1">
                    {categoryFilter === 'all' && (
                      <div className="flex items-center justify-between px-1 pb-0.5">
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                          <HardDrive className="h-3 w-3" />
                          Tersimpan Offline ({filteredLocalSongs.length})
                        </span>
                      </div>
                    )}

                    {filteredLocalSongs.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-300 dark:border-neutral-800 p-4 text-center text-xs text-slate-500">
                        Tidak ada lagu tersimpan yang cocok.
                      </div>
                    ) : (
                      filteredLocalSongs
                        .slice(0, categoryFilter === 'saved' ? filteredLocalSongs.length : 8)
                        .map(({ song, matchedSnippet }) => {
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
                              }}
                              className={`group rounded-xl border p-2.5 transition cursor-pointer ${
                                isSelected
                                  ? 'border-amber-500 bg-amber-50 dark:bg-amber-500/10'
                                  : 'border-slate-200/80 dark:border-neutral-800/60 bg-slate-50/50 dark:bg-neutral-900/35 hover:border-slate-300 dark:hover:border-neutral-700 hover:bg-slate-100/80 dark:hover:bg-neutral-900/80'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5">
                                    {isLive && (
                                      <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                                    )}
                                    <p className="text-xs font-semibold text-slate-900 dark:text-neutral-100 truncate">
                                      {song.title}
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-1.5 mt-0.5">
                                    <p className="text-[11px] text-slate-500 dark:text-neutral-400 truncate">
                                      {song.artist || 'Rohani'}
                                    </p>
                                    {song.musicalKey && (
                                      <span className="shrink-0 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                                        • {song.musicalKey}
                                      </span>
                                    )}
                                  </div>
                                  {matchedSnippet && (
                                    <GoogleLyricSnippet snippet={matchedSnippet} query={searchQuery} />
                                  )}
                                </div>

                                <div
                                  className="flex items-center gap-0.5 opacity-85 group-hover:opacity-100 shrink-0"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <button
                                    type="button"
                                    onClick={() => toggleInSchedule(song)}
                                    title={inSchedule ? 'Hapus dari Jadwal' : 'Masukkan ke Jadwal Ibadah'}
                                    className={`rounded-md p-1.5 transition cursor-pointer ${
                                      inSchedule
                                        ? 'text-sky-600 dark:text-sky-400 bg-sky-100 dark:bg-sky-500/15'
                                        : 'text-slate-400 hover:bg-slate-200 dark:hover:bg-neutral-800 hover:text-slate-900 dark:hover:text-white'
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
                                    onClick={() => {
                                      setEditingReferenceUrl(undefined);
                                      setEditingSong(song);
                                    }}
                                    title="Edit lirik"
                                    className="rounded-md p-1.5 text-slate-400 hover:bg-slate-200 dark:hover:bg-neutral-800 hover:text-amber-600 dark:hover:text-amber-300 transition cursor-pointer"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                  </button>
                                  {song.source !== 'builtin' && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteSong(song.id)}
                                      title="Hapus lagu"
                                      className="rounded-md p-1.5 text-slate-400 hover:bg-rose-100 dark:hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })
                    )}
                  </div>
                )}

                {/* FULL CATALOG LIST (4,300+ SONGS) */}
                {categoryFilter !== 'saved' && (
                  <div className="space-y-1">
                    {categoryFilter === 'all' &&
                      searchQuery.trim().length > 0 &&
                      filteredLocalSongs.length > 0 &&
                      filteredCatalog.length > 0 && (
                        <div className="flex items-center justify-between px-1 pb-0.5">
                          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                            <Library className="h-3 w-3" />
                            Daftar Lagu ({filteredCatalog.length})
                          </span>
                        </div>
                      )}

                    {filteredCatalog.slice(0, catalogLimit).map(({ entry, matchedSnippet }) => {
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
                              ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/10'
                              : 'border-slate-200/80 dark:border-neutral-800/60 bg-slate-50/50 dark:bg-neutral-900/35 hover:border-slate-300 dark:hover:border-neutral-700 hover:bg-slate-100/80 dark:hover:bg-neutral-900/80'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`shrink-0 text-[10px] font-bold uppercase ${getCategoryBadgeStyle(
                                  entry.group
                                )}`}
                              >
                                {getCategoryTagText(entry)}
                              </span>
                              <p className="text-xs font-semibold text-slate-900 dark:text-neutral-100 truncate">
                                {entry.title}
                              </p>
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-neutral-400 truncate mt-0.5">
                              {entry.artist}
                            </p>
                            {matchedSnippet && (
                              <GoogleLyricSnippet snippet={matchedSnippet} query={searchQuery} />
                            )}
                          </div>

                          <div className="shrink-0">
                            {isLoading ? (
                              <Loader2 className="h-4 w-4 animate-spin text-emerald-600 dark:text-emerald-400" />
                            ) : cachedLocal ? (
                              <span
                                title="Sudah tersimpan offline"
                                aria-label="Sudah tersimpan offline"
                                className="inline-flex items-center text-emerald-600 dark:text-emerald-400"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </span>
                            ) : (
                              <span
                                title="Klik untuk memuat lirik"
                                className="inline-flex items-center gap-1 text-[10.5px] font-medium text-amber-600 dark:text-amber-400"
                              >
                                <CloudDownload className="h-3 w-3" />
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
                        className="w-full rounded-xl border border-slate-300 dark:border-neutral-700/80 bg-slate-100 dark:bg-neutral-900/90 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-slate-200 dark:hover:bg-neutral-800 transition cursor-pointer mt-2"
                      >
                        Tampilkan 100 Lagu Berikutnya (Tersisa {filteredCatalog.length - catalogLimit})
                      </button>
                    )}
                  </div>
                )}

                {/* LIVE KIDUNG FULL-TEXT & ONLINE SEARCH FALLBACK */}
                {categoryFilter !== 'saved' && searchQuery.trim().length >= 2 && (
                  <div className="pt-3 border-t border-slate-200 dark:border-neutral-800/70 space-y-2.5">
                    {kidungFragmentResults.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="inline-flex items-center gap-1.5 px-1 text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                          <BookOpen className="h-3 w-3" />
                          Dari Buku Kidung ({kidungFragmentResults.length})
                        </span>
                        {kidungFragmentResults.slice(0, 6).map((hit) => (
                          <button
                            key={hit.pageId}
                            type="button"
                            onClick={() => handleSelectKidungFragment(hit)}
                            className="w-full text-left rounded-xl border border-slate-200 dark:border-neutral-800/60 bg-slate-50/70 dark:bg-neutral-900/40 hover:border-emerald-400 dark:hover:border-emerald-500/40 p-2.5 transition cursor-pointer"
                          >
                            <div className="flex items-center gap-1.5">
                              <span className="shrink-0 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                                {hit.hymnCode || 'KIDUNG'}
                              </span>
                              <p className="text-xs font-semibold text-slate-900 dark:text-neutral-100 truncate">
                                {hit.title}
                              </p>
                            </div>
                            {hit.snippet && (
                              <GoogleLyricSnippet snippet={hit.snippet} query={searchQuery} />
                            )}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between px-1">
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                          <Globe className="h-3 w-3" />
                          Hasil Pencarian Online ({onlineResults.length})
                        </span>
                        {onlineLoading && (
                          <Loader2 className="h-3 w-3 animate-spin text-sky-500" />
                        )}
                      </div>

                      {onlineError ? (
                        <div className="rounded-xl border border-rose-300 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
                          {onlineError}
                        </div>
                      ) : onlineResults.length === 0 && hasSearchedOnline && !onlineLoading ? (
                        filteredCatalog.length > 0 ||
                        kidungFragmentResults.length > 0 ||
                        filteredLocalSongs.length > 0 ? (
                          <div className="rounded-xl border border-slate-200 dark:border-neutral-800/70 bg-slate-50/70 dark:bg-neutral-900/40 px-3 py-2 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-neutral-400">
                            <span>Belum ketemu yang dicari?</span>
                            <a
                              href={`https://www.google.com/search?q=${encodeURIComponent(
                                `"${searchQuery.trim()}" lirik lagu rohani`
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-sky-600 dark:text-sky-400 hover:underline shrink-0"
                            >
                              Cari di Google
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                        ) : (
                          <div className="rounded-xl border border-dashed border-slate-300 dark:border-neutral-800 p-4 text-center space-y-2.5">
                            <p className="text-xs text-slate-500 dark:text-neutral-400">
                              Lirik &ldquo;{searchQuery}&rdquo; belum ditemukan otomatis.
                            </p>
                            <div className="flex flex-wrap items-center justify-center gap-2">
                              <a
                                href={`https://www.google.com/search?q=${encodeURIComponent(
                                  `"${searchQuery.trim()}" lirik lagu rohani`
                                )}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-3 py-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:border-sky-400 transition"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                                Cari di Google
                              </a>
                              <button
                                type="button"
                                onClick={() => {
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
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-3 py-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400 hover:border-amber-400 transition cursor-pointer"
                              >
                                <Plus className="h-3.5 w-3.5" />
                                Tempel Lirik
                              </button>
                            </div>
                          </div>
                        )
                      ) : (
                        onlineResults.slice(0, 10).map((res) => {
                          const onlineSnippet = extractMatchingSnippet(res.rawLyrics, searchQuery, 104);
                          return (
                            <div
                              key={res.id}
                              onClick={() => handleSelectOnlineSong(res)}
                              className="rounded-xl border border-slate-200 dark:border-neutral-800/60 bg-slate-50/70 dark:bg-neutral-900/40 hover:border-sky-400 dark:hover:border-sky-500/40 p-2.5 transition cursor-pointer flex items-start justify-between gap-2"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="shrink-0 text-[10px] font-bold text-sky-600 dark:text-sky-400">
                                    ONLINE
                                  </span>
                                  <p className="text-xs font-semibold text-slate-900 dark:text-neutral-100 truncate">
                                    {res.title}
                                  </p>
                                </div>
                                <p className="text-[11px] text-slate-500 dark:text-neutral-400 truncate mt-0.5">
                                  {res.artist}
                                </p>
                                {onlineSnippet && (
                                  <GoogleLyricSnippet snippet={onlineSnippet} query={searchQuery} />
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSaveOnlineToLibrary(convertOnlineToSong(res));
                                }}
                                title="Simpan offline"
                                className="shrink-0 rounded-md p-1 text-slate-400 hover:text-amber-600 dark:hover:text-amber-300 cursor-pointer"
                              >
                                <BookmarkPlus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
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
          ) : (
            /* JADWAL IBADAH */
            <div className="flex-1 min-h-0 flex flex-col">
              <div className="p-3 border-b border-slate-200 dark:border-neutral-800/70 flex items-center justify-between bg-white dark:bg-[#090909]">
                <span className="text-xs text-slate-500 dark:text-neutral-400">
                  Urutan lagu untuk ibadah
                </span>
                {scheduleSongs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setScheduleIds([]);
                      saveScheduleIds([]);
                    }}
                    className="text-[11px] font-medium text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer"
                  >
                    Kosongkan
                  </button>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
                {scheduleSongs.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 dark:border-neutral-800 p-6 text-center text-xs text-slate-500 space-y-2">
                    <ListMusic className="h-7 w-7 mx-auto text-slate-400 dark:text-neutral-700" />
                    <p className="font-medium text-slate-700 dark:text-neutral-300">
                      Jadwal ibadah masih kosong
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Klik tombol <strong>+ Jadwal</strong> pada lagu untuk menyusun urutan ibadah.
                    </p>
                  </div>
                ) : (
                  scheduleSongs.map((song, idx) => {
                    const isSelected = selectedSong?.id === song.id;
                    const isLive = liveState.songId === song.id && liveState.mode === 'live';

                    return (
                      <div
                        key={song.id}
                        onClick={() => {
                          setCenterView('song');
                          setSelectedSong(song);
                        }}
                        className={`flex items-center gap-2 rounded-xl border p-2.5 transition cursor-pointer ${
                          isSelected
                            ? 'border-amber-400 dark:border-amber-500/60 bg-amber-50 dark:bg-amber-500/10'
                            : 'border-slate-200 dark:border-neutral-800/70 bg-slate-50/70 dark:bg-neutral-900/40 hover:bg-slate-100 dark:hover:bg-neutral-900/80'
                        }`}
                      >
                        <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-slate-200 dark:bg-neutral-800 text-[11px] font-bold text-slate-700 dark:text-neutral-300">
                          {idx + 1}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            {isLive && (
                              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                            )}
                            <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                              {song.title}
                            </p>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-neutral-400 truncate">
                            {song.artist}
                          </p>
                        </div>

                        <div
                          className="flex items-center gap-0.5 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => moveScheduleItem(idx, -1)}
                            disabled={idx === 0}
                            className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white disabled:opacity-25 cursor-pointer"
                          >
                            <ChevronUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveScheduleItem(idx, 1)}
                            disabled={idx === scheduleSongs.length - 1}
                            className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white disabled:opacity-25 cursor-pointer"
                          >
                            <ChevronDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleInSchedule(song)}
                            className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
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

        {/* ================= KOLOM 2 (TENGAH — UTAMA): MONITOR PROYEKTOR (PREVIEW + LIVE), BACKGROUND & TEKS ================= */}
        <section className="flex flex-col min-h-[460px] lg:min-h-0 lg:overflow-hidden bg-white dark:bg-[#060606]">
          {/* DUAL / SINGLE MONITOR — PINNED / FIXED AT TOP (NEVER SCROLLS AWAY) */}
          <div className="shrink-0 px-3 py-2 border-b border-slate-200 dark:border-neutral-800/80 bg-slate-50 dark:bg-[#0e0e0e]">
            <div className="w-full space-y-2">
              <div className="flex items-center justify-between gap-2 text-[11px] flex-wrap">
                <div className="flex items-center gap-2 min-w-0">
                  {/* 2 Layar (Preview + Live) vs 1 Layar Mode Toggle */}
                  <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleDualScreenMode(true)}
                      title="Mode 2 Layar ala EasyWorship: Preview (kiri) untuk persiapan, Live (kanan) tayang ke proyektor"
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10.5px] font-bold transition cursor-pointer ${
                        dualScreenMode
                          ? 'bg-sky-600 text-white'
                          : 'text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Columns2 className="h-3 w-3" />
                      2 Layar
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleDualScreenMode(false)}
                      title="Mode 1 Layar langsung: setiap klik slide langsung tampil di proyektor"
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10.5px] font-bold transition cursor-pointer ${
                        !dualScreenMode
                          ? 'bg-slate-800 dark:bg-neutral-700 text-white'
                          : 'text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      1 Layar
                    </button>
                  </div>

                  {!dualScreenMode && (
                    <span className="min-w-0 truncate font-semibold text-slate-700 dark:text-neutral-300">
                      {liveNowSummary}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {dualScreenMode && (
                    <button
                      type="button"
                      onClick={goLiveFromPreview}
                      title="Tayangkan isi Preview (kiri) ke Live Proyektor (kanan) — Shortcut: G"
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-[11px] font-bold transition cursor-pointer ${
                        hasPendingPreview
                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm shadow-emerald-600/30 ring-2 ring-emerald-400/40'
                          : 'border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20'
                      }`}
                    >
                      <Play className="h-3 w-3 fill-current" />
                      <span>Go Live</span>
                    </button>
                  )}

                  {liveState.contentType === 'media' && liveState.mediaType === 'video' && (
                    <button
                      type="button"
                      onClick={toggleLiveMediaMute}
                      title={
                        liveState.mediaMuted
                          ? 'Nyalakan suara video di proyektor'
                          : 'Bisukan suara video di proyektor'
                      }
                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-2 py-0.5 text-[10.5px] font-semibold text-slate-700 dark:text-neutral-200 hover:border-amber-500 transition cursor-pointer"
                    >
                      {liveState.mediaMuted ? (
                        <>
                          <VolumeX className="h-3 w-3 text-rose-500" />
                          Mute
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3 w-3 text-emerald-500" />
                          Suara
                        </>
                      )}
                    </button>
                  )}
                  {projectorConnected && (
                    <span
                      className={`inline-flex items-center gap-1.5 font-bold shrink-0 ${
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
                        className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                          liveState.mode === 'live'
                            ? 'bg-emerald-500 animate-pulse'
                            : 'bg-current'
                        }`}
                      />
                      {liveState.mode === 'live'
                        ? 'Tayang'
                        : projectorModeLabel}
                    </span>
                  )}
                </div>
              </div>

              {/* Dual-Monitor (Preview + Live) OR Single Full-Width Monitor */}
              {dualScreenMode ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {/* LEFT: PREVIEW OUTPUT (Persiapan Operator — belum tampil di proyektor) */}
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center justify-between gap-1.5 px-0.5 text-[10px]">
                      <span className="inline-flex items-center gap-1 font-extrabold uppercase tracking-wider text-sky-600 dark:text-sky-400 shrink-0">
                        <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                        Preview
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

                  {/* RIGHT: LIVE OUTPUT (Sedang Tayang di Proyektor Jemaat) */}
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center justify-between gap-1.5 px-0.5 text-[10px]">
                      <span className="inline-flex items-center gap-1 font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 shrink-0">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        Live Output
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
                </div>
              ) : (
                <div
                  className={`relative w-full aspect-video rounded-xl overflow-hidden border shadow-md transition ${
                    projectorConnected && liveState.mode === 'live'
                      ? 'border-emerald-500/70 ring-2 ring-emerald-500/25'
                      : 'border-slate-300 dark:border-neutral-700/80'
                  }`}
                >
                  <SlideCanvas state={liveState} isPreview className="h-full w-full" />
                </div>
              )}

              {/* Single-Row Pro Control Toolbar: Prev/Next | 4 Output Modes | Style Teks + Color */}
              <div className="flex flex-wrap items-center gap-1.5">
                {/* Prev / Next Slide */}
                <div className="inline-flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => stepLiveSlide(-1)}
                    title="Slide Sebelumnya (←)"
                    aria-label="Sebelumnya"
                    disabled={
                      liveState.contentType === 'ppt'
                        ? pptDecks.length === 0
                        : liveState.contentType === 'media'
                        ? mediaItems.length <= 1
                        : centerView === 'ppt'
                        ? !selectedPptDeck || selectedPptDeck.slides.length === 0
                        : centerView === 'bible'
                        ? bibleSlides.length === 0
                        : liveSlides.length === 0 && selectedSlides.length === 0
                    }
                    className="inline-flex items-center justify-center rounded-lg border border-slate-300 dark:border-neutral-700/80 bg-white dark:bg-neutral-900 px-2.5 h-8 text-xs font-semibold text-slate-800 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 disabled:opacity-40 transition cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepLiveSlide(1)}
                    title="Slide Berikutnya (→)"
                    aria-label="Berikutnya"
                    disabled={
                      liveState.contentType === 'ppt'
                        ? pptDecks.length === 0
                        : liveState.contentType === 'media'
                        ? mediaItems.length <= 1
                        : centerView === 'ppt'
                        ? !selectedPptDeck || selectedPptDeck.slides.length === 0
                        : centerView === 'bible'
                        ? bibleSlides.length === 0
                        : liveSlides.length === 0 && selectedSlides.length === 0
                    }
                    className="inline-flex items-center justify-center rounded-lg border border-slate-300 dark:border-neutral-700/80 bg-white dark:bg-neutral-900 px-2.5 h-8 text-xs font-semibold text-slate-800 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 disabled:opacity-40 transition cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                {/* 4 Output Mode Buttons */}
                <div className="inline-flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setProjectionMode('live')}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2.5 h-8 text-[11px] font-bold transition cursor-pointer ${
                      liveState.mode === 'live'
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/80 text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Radio className="h-3.5 w-3.5" />
                    Lirik
                  </button>
                  <button
                    type="button"
                    onClick={() => setProjectionMode('clear')}
                    title="Clear teks (background tetap jalan, klik slide lain tetap Clear sampai ubah ke Lirik) — Shortcut: C"
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2.5 h-8 text-[11px] font-bold transition cursor-pointer ${
                      liveState.mode === 'clear'
                        ? 'border-sky-500 bg-sky-50 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300'
                        : 'border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/80 text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <EyeOff className="h-3.5 w-3.5" />
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => setProjectionMode('logo')}
                    title="Tampilkan layar sambutan (tetap terkunci walau klik bagian lain sampai ubah ke Lirik) — Shortcut: L"
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2.5 h-8 text-[11px] font-bold transition cursor-pointer ${
                      liveState.mode === 'logo'
                        ? 'border-amber-500 bg-amber-50 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300'
                        : 'border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/80 text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Tv className="h-3.5 w-3.5" />
                    Sambutan
                  </button>
                  <button
                    type="button"
                    onClick={() => setProjectionMode('black')}
                    title="Layar gelap penuh (B)"
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2.5 h-8 text-[11px] font-bold transition cursor-pointer ${
                      liveState.mode === 'black'
                        ? 'border-rose-500 bg-rose-50 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300'
                        : 'border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/80 text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Square className="h-3 w-3 fill-current" />
                    Gelap
                  </button>
                </div>

                {/* Persistent Text Style (Font Shape) + Color Picker */}
                <div className="flex flex-1 min-w-[200px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/80 px-2 h-8">
                  <Sparkles className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400 shrink-0" />
                  <select
                    aria-label="Pilih Style Teks"
                    value={
                      FONT_PRESETS.some((f) => f.id === liveState.typography.fontFamily)
                        ? liveState.typography.fontFamily
                        : 'sans'
                    }
                    onChange={(e) => handleSelectFont(e.target.value as FontFamilyOption)}
                    className="flex-1 min-w-0 bg-transparent text-[11.5px] font-semibold text-slate-900 dark:text-white focus:outline-none cursor-pointer"
                  >
                    {FONT_PRESETS.map((f) => (
                      <option
                        key={f.id}
                        value={f.id}
                        className="bg-white dark:bg-neutral-900 text-slate-900 dark:text-white"
                      >
                        {f.label} ({f.familyName})
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center gap-1 shrink-0">
                    <label
                      title="Ubah warna teks"
                      className="relative flex h-5 w-5 items-center justify-center rounded-full border-2 border-slate-300 dark:border-white/60 shadow-sm cursor-pointer transition hover:scale-110"
                      style={{ backgroundColor: liveState.typography.textColor || '#ffffff' }}
                    >
                      <input
                        type="color"
                        aria-label="Pilih warna teks"
                        value={liveState.typography.textColor || '#ffffff'}
                        onChange={(e) => updateTypography({ textColor: e.target.value })}
                        className="sr-only"
                      />
                    </label>
                    {(liveState.typography.textColor || '#ffffff').toLowerCase() !== '#ffffff' && (
                      <button
                        type="button"
                        onClick={() =>
                          updateTypography(
                            { textColor: '#ffffff' },
                            'Warna teks dikembalikan ke default (Putih)'
                          )
                        }
                        title="Kembalikan ke warna default (Putih)"
                        aria-label="Reset warna teks ke default"
                        className="flex h-5 w-5 items-center justify-center rounded-full border border-slate-200 dark:border-neutral-700 bg-slate-100 dark:bg-neutral-800 text-slate-600 dark:text-neutral-300 hover:text-slate-950 dark:hover:text-white hover:border-amber-500 transition cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* BOTTOM DOCK: INLINE TABS + OPTIONAL "PERBESAR" POPUP BUTTON */}
          <div className="flex-1 min-h-0 flex flex-col">
            <div className="shrink-0 flex items-center gap-1.5 p-1.5 border-b border-slate-200 dark:border-neutral-800/80 bg-slate-50 dark:bg-[#090909]">
              <div className="grid grid-cols-4 gap-1 flex-1">
                <button
                  type="button"
                  onClick={() => setStudioTab('backgrounds')}
                  className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                    studioTab === 'backgrounds'
                      ? 'bg-white dark:bg-neutral-800 text-slate-900 dark:text-white shadow-xs border border-slate-200 dark:border-neutral-700'
                      : 'text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-neutral-200'
                  }`}
                >
                  <ImageIcon className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400 shrink-0" />
                  Background
                </button>
                <button
                  type="button"
                  onClick={() => setStudioTab('countdown')}
                  className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                    studioTab === 'countdown'
                      ? 'bg-white dark:bg-neutral-800 text-slate-900 dark:text-white shadow-xs border border-slate-200 dark:border-neutral-700'
                      : 'text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-neutral-200'
                  }`}
                >
                  <Timer className="h-3.5 w-3.5 text-sky-500 dark:text-sky-400 shrink-0" />
                  Countdown
                </button>
                <button
                  type="button"
                  onClick={() => setStudioTab('typography')}
                  className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                    studioTab === 'typography'
                      ? 'bg-white dark:bg-neutral-800 text-slate-900 dark:text-white shadow-xs border border-slate-200 dark:border-neutral-700'
                      : 'text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-neutral-200'
                  }`}
                >
                  <Tv className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400 shrink-0" />
                  Sambutan
                </button>
                <button
                  type="button"
                  onClick={() => setStudioTab('announcements')}
                  className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                    studioTab === 'announcements'
                      ? 'bg-white dark:bg-neutral-800 text-slate-900 dark:text-white shadow-xs border border-slate-200 dark:border-neutral-700'
                      : 'text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-neutral-200'
                  }`}
                >
                  <Megaphone className="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-400 shrink-0" />
                  Warta
                </button>
              </div>
              <button
                type="button"
                onClick={() => setStudioPopupOpen(true)}
                title="Buka popup besar untuk lihat & edit lebih detail"
                className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-neutral-700/90 bg-white dark:bg-neutral-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-neutral-200 hover:border-amber-500 hover:text-amber-600 dark:hover:text-amber-400 transition cursor-pointer"
              >
                <Maximize2 className="h-3 w-3" />
                <span>Perbesar</span>
              </button>
            </div>

            {renderStudioBody(false)}
          </div>
        </section>

        {/* ================= KOLOM 3 (KANAN): KLIK SLIDE / AYAT UNTUK TAMPIL KE PROYEKTOR ================= */}
        <section className="flex flex-col min-h-[420px] lg:min-h-0 bg-slate-100/80 dark:bg-[#000000]">
          {centerView === 'bible' ? (
            <>
              {/* Bible Chapter Header Bar — crisp 2-row layout, zero narrow wrapping */}
              <div className="shrink-0 border-b border-slate-200 dark:border-neutral-800/80 bg-white dark:bg-[#090909] px-4 py-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                        Alkitab — Klik Ayat untuk Ditayangkan
                      </span>
                      {projectorConnected && isBibleChapterOnAir ? (
                        <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-emerald-600 dark:text-emerald-400">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          Sedang Tayang
                        </span>
                      ) : projectorConnected && isBibleChapterPaused ? (
                        <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-sky-600 dark:text-sky-400">
                          <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                          Ditahan ({projectorModeLabel})
                        </span>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                      <h1 className="text-base font-bold text-slate-900 dark:text-white">
                        {bibleBook.name} {bibleChapter}
                      </h1>
                      <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                        {bibleTranslation}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-neutral-400">
                        • {bibleVerses.length} Ayat
                      </span>
                    </div>
                  </div>
                </div>

                {/* Chapter + Verse Navigation & Verses Per Slide */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="inline-flex items-center rounded-lg border border-slate-300 dark:border-neutral-700 bg-slate-50 dark:bg-neutral-900 overflow-hidden">
                      <button
                        type="button"
                        disabled={bibleChapter <= 1}
                        onClick={() => {
                          setBibleChapter((c) => Math.max(1, c - 1));
                          setHighlightedVerse(null);
                        }}
                        title="Pasal Sebelumnya"
                        className="px-2 py-1.5 text-slate-700 dark:text-neutral-200 hover:bg-slate-200 dark:hover:bg-neutral-800 disabled:opacity-35 cursor-pointer"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </button>
                      <select
                        aria-label="Pilih Pasal"
                        value={bibleChapter}
                        onChange={(e) => {
                          setBibleChapter(parseInt(e.target.value, 10));
                          setHighlightedVerse(null);
                        }}
                        className="bg-transparent px-2.5 py-1 text-xs font-bold text-slate-900 dark:text-white focus:outline-none cursor-pointer"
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
                        className="px-2 py-1.5 text-slate-700 dark:text-neutral-200 hover:bg-slate-200 dark:hover:bg-neutral-800 disabled:opacity-35 cursor-pointer"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {/* Quick Verse Selector right beside Pasal */}
                    <div className="inline-flex items-center rounded-lg border border-slate-300 dark:border-neutral-700 bg-slate-50 dark:bg-neutral-900 overflow-hidden">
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
                        className="bg-transparent px-2.5 py-1.5 text-xs font-bold text-slate-900 dark:text-white focus:outline-none cursor-pointer disabled:opacity-40"
                      >
                        <option
                          value=""
                          className="bg-white dark:bg-neutral-900 text-slate-500 dark:text-neutral-400"
                        >
                          Pilih Ayat ({bibleVerses.length})
                        </option>
                        {bibleVerses.map((v) => (
                          <option
                            key={v.verse}
                            value={v.verse}
                            className="bg-white dark:bg-neutral-900 text-slate-900 dark:text-white"
                          >
                            Ayat {v.verse}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="inline-flex items-center rounded-lg border border-slate-300 dark:border-neutral-700 bg-slate-50 dark:bg-neutral-900 p-0.5 text-[11px]">
                    {([1, 2, 3] as (1 | 2 | 3)[]).map((count) => (
                      <button
                        key={count}
                        type="button"
                        onClick={() => setVersesPerSlide(count)}
                        className={`rounded-md px-2.5 py-1 font-semibold transition cursor-pointer ${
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
              </div>

              {liveState.mode !== 'live' && (
                <div
                  className={`shrink-0 border-b px-4 py-2 flex items-center justify-between gap-2 text-xs ${
                    liveState.mode === 'logo'
                      ? 'border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-950/30'
                      : 'border-sky-200 dark:border-sky-500/30 bg-sky-50 dark:bg-sky-950/35'
                  }`}
                >
                  <span
                    className={`font-medium ${
                      liveState.mode === 'logo'
                        ? 'text-amber-800 dark:text-amber-200'
                        : 'text-sky-800 dark:text-sky-200'
                    }`}
                  >
                    {liveState.mode === 'logo'
                      ? 'Mode Sambutan sedang aktif — klik ayat / atur multimedia tetap menampilkan Sambutan sampai Anda ubah ke Lirik.'
                      : liveState.mode === 'clear'
                      ? 'Mode Clear sedang aktif — klik ayat lain tetap Clear sampai Anda ubah ke Lirik.'
                      : 'Mode Layar Gelap sedang aktif — klik ayat lain tetap Gelap sampai Anda ubah ke Lirik.'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setProjectionMode('live')}
                    className="shrink-0 rounded-md bg-emerald-600 dark:bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-white dark:text-neutral-950 hover:bg-emerald-500 transition cursor-pointer"
                  >
                    Tampilkan
                  </button>
                </div>
              )}

              <div className="flex-1 overflow-y-auto p-4">
                {bibleLoading ? (
                  <div className="flex items-center justify-center gap-2 py-16 text-xs text-slate-500 dark:text-neutral-400">
                    <Loader2 className="h-5 w-5 animate-spin text-indigo-500" />
                    Memuat {bibleBook.name} {bibleChapter} ({bibleTranslation})...
                  </div>
                ) : bibleError ? (
                  <div className="rounded-xl border border-rose-300 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 p-4 text-center text-xs text-rose-700 dark:text-rose-300">
                    {bibleError}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5">
                    {bibleSlides.map((slide, idx) => {
                      const activeKey = `bible:${bibleTranslation}:${bibleBook.id}:${bibleChapter}`;
                      const isSelected =
                        liveState.songId === activeKey && liveState.slideIndex === idx;
                      const isLive = isSelected && liveState.mode === 'live';
                      const isQueued = isSelected && liveState.mode !== 'live';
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
                          className={`text-left rounded-xl border border-l-4 border-l-indigo-500 dark:border-l-indigo-400 p-4 transition-all cursor-pointer flex flex-col justify-start ${
                            isLive
                              ? 'border-sky-500 dark:border-sky-400/90 bg-sky-50 dark:bg-[#141414] dark:bg-gradient-to-br dark:from-sky-500/15 dark:via-[#141414] dark:to-[#0e0e0e] shadow-md shadow-sky-500/15 ring-2 ring-sky-400/60'
                              : isQueued
                              ? 'border-sky-500 dark:border-sky-400/80 bg-sky-50/80 dark:bg-[#111111] ring-2 ring-sky-400/40'
                              : isHighlighted
                              ? 'border-indigo-400 dark:border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/35 ring-1 ring-indigo-400/50'
                              : 'border-slate-200 dark:border-neutral-800/90 bg-white dark:bg-[#0e0e0e] hover:border-sky-400 dark:hover:border-neutral-600 hover:shadow-sm dark:hover:bg-[#171717]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="text-[11px] font-bold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                              {bibleBook.name} {bibleChapter}:{slide.startVerse}
                              {slide.endVerse !== slide.startVerse ? `–${slide.endVerse}` : ''}
                            </span>
                            {isLive && (
                              <span
                                className={`inline-flex items-center gap-1 text-[10px] font-extrabold tracking-wider ${
                                  projectorConnected
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-sky-600 dark:text-sky-400'
                                }`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    projectorConnected
                                      ? 'bg-emerald-500 animate-pulse'
                                      : 'bg-sky-500'
                                  }`}
                                />
                                {projectorConnected ? 'SEDANG TAYANG' : 'DIPILIH'}
                              </span>
                            )}
                            {isQueued && (
                              <span className="text-[10px] font-extrabold text-sky-600 dark:text-sky-400 tracking-wider">
                                {liveState.mode === 'logo'
                                  ? 'SIAP TAYANG • SAMBUTAN'
                                  : liveState.mode === 'clear'
                                  ? 'SIAP TAYANG • CLEAR'
                                  : 'SIAP TAYANG • GELAP'}
                              </span>
                            )}
                          </div>
                          <div className="text-[13.5px] font-medium leading-relaxed text-slate-800 dark:text-neutral-100 space-y-1">
                            {slide.lines.map((line, i) => (
                              <p key={i}>{line}</p>
                            ))}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="shrink-0 border-t border-slate-200 dark:border-neutral-800/80 bg-white dark:bg-[#060606] px-4 py-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-neutral-400 flex-wrap gap-2">
                <span>Klik ayat mana saja untuk tampil di proyektor • Panah ← → untuk pindah ayat</span>
                <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                  66 Kitab Lengkap (Kejadian – Wahyu)
                </span>
              </div>
            </>
          ) : centerView === 'ppt' && selectedPptDeck ? (
            <>
              {/* PPT Deck Header Bar */}
              <div className="shrink-0 border-b border-slate-200 dark:border-neutral-800/80 bg-white dark:bg-[#090909] px-4 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap mb-0.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                      Presentasi PPT — Klik Slide untuk Ditayangkan
                    </span>
                    {projectorConnected &&
                    liveState.contentType === 'ppt' &&
                    liveState.songId === `ppt:${selectedPptDeck.id}` &&
                    liveState.mode === 'live' ? (
                      <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-emerald-600 dark:text-emerald-400">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        Sedang Tayang (Slide {liveState.slideIndex + 1}/{liveState.totalSlides})
                      </span>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="text-base font-bold text-slate-900 dark:text-white truncate">
                      {selectedPptDeck.name}
                    </h1>
                    <span className="text-xs text-slate-500 dark:text-neutral-400">
                      • {selectedPptDeck.slides.length} Slide
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => mediaUploadInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-neutral-200 hover:border-amber-500 transition cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5 text-amber-500" />
                    Upload PPT / Media
                  </button>
                </div>
              </div>

              {liveState.mode !== 'live' && (
                <div
                  className={`shrink-0 border-b px-4 py-2 flex items-center justify-between gap-2 text-xs ${
                    liveState.mode === 'logo'
                      ? 'border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-950/30'
                      : 'border-sky-200 dark:border-sky-500/30 bg-sky-50 dark:bg-sky-950/35'
                  }`}
                >
                  <span
                    className={`font-medium ${
                      liveState.mode === 'logo'
                        ? 'text-amber-800 dark:text-amber-200'
                        : 'text-sky-800 dark:text-sky-200'
                    }`}
                  >
                    {liveState.mode === 'logo'
                      ? 'Mode Sambutan sedang aktif — klik slide PPT / atur multimedia tetap menampilkan Sambutan sampai Anda ubah ke Lirik.'
                      : liveState.mode === 'clear'
                      ? 'Mode Clear sedang aktif — klik slide PPT lain tetap Clear sampai Anda ubah ke Lirik.'
                      : 'Mode Layar Gelap sedang aktif — klik slide PPT lain tetap Gelap sampai Anda ubah ke Lirik.'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setProjectionMode('live')}
                    className="shrink-0 rounded-md bg-emerald-600 dark:bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-white dark:text-neutral-950 hover:bg-emerald-500 transition cursor-pointer"
                  >
                    Tampilkan
                  </button>
                </div>
              )}

              <div className="flex-1 overflow-y-auto p-4">
                <div className="grid grid-cols-1 gap-2.5">
                  {selectedPptDeck.slides.map((slide, idx) => {
                    const isSelected =
                      liveState.contentType === 'ppt' &&
                      liveState.songId === `ppt:${selectedPptDeck.id}` &&
                      liveState.slideIndex === idx;
                    const isLive = isSelected && liveState.mode === 'live';
                    const isQueued = isSelected && liveState.mode !== 'live';

                    return (
                      <button
                        key={slide.id}
                        type="button"
                        onClick={() => projectPptSlide(selectedPptDeck, idx)}
                        className={`text-left rounded-xl border border-l-4 border-l-sky-500 p-3.5 transition-all cursor-pointer flex flex-col gap-2 min-h-[140px] ${
                          isLive
                            ? 'border-sky-500 dark:border-sky-400/90 bg-sky-50 dark:bg-[#141414] dark:bg-gradient-to-br dark:from-sky-500/15 dark:via-[#141414] dark:to-[#0e0e0e] shadow-md shadow-sky-500/15 ring-2 ring-sky-400/60'
                            : isQueued
                            ? 'border-sky-500 dark:border-sky-400/80 bg-sky-50/80 dark:bg-[#111111] ring-2 ring-sky-400/40'
                            : 'border-slate-200 dark:border-neutral-800/90 bg-white dark:bg-[#0e0e0e] hover:border-sky-400 dark:hover:border-neutral-600 hover:shadow-sm dark:hover:bg-[#171717]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 w-full">
                          <span className="text-[11px] font-bold uppercase tracking-wide text-sky-600 dark:text-sky-400">
                            Slide {idx + 1}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {isLive && (
                              <span
                                className={`inline-flex items-center gap-1 text-[10px] font-extrabold tracking-wider ${
                                  projectorConnected
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-sky-600 dark:text-sky-400'
                                }`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    projectorConnected
                                      ? 'bg-emerald-500 animate-pulse'
                                      : 'bg-sky-500'
                                  }`}
                                />
                                {projectorConnected ? 'SEDANG TAYANG' : 'DIPILIH'}
                              </span>
                            )}
                            {isQueued && (
                              <span className="text-[10px] font-extrabold text-sky-600 dark:text-sky-400 tracking-wider">
                                {liveState.mode === 'logo'
                                  ? 'SIAP TAYANG • SAMBUTAN'
                                  : liveState.mode === 'clear'
                                  ? 'SIAP TAYANG • CLEAR'
                                  : 'SIAP TAYANG • GELAP'}
                              </span>
                            )}
                            <span className="text-[11px] font-mono font-semibold text-slate-400 dark:text-neutral-500">
                              #{idx + 1}
                            </span>
                          </div>
                        </div>

                        {slide.imageUrl && (
                          <div className="w-full aspect-video rounded-lg overflow-hidden bg-black border border-slate-200 dark:border-neutral-800">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={slide.imageUrl}
                              alt={slide.title || `Slide ${idx + 1}`}
                              className="h-full w-full object-contain"
                            />
                          </div>
                        )}

                        {slide.title && (
                          <p className="text-[13.5px] font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
                            {slide.title}
                          </p>
                        )}

                        {slide.lines.length > 0 ? (
                          <div className="text-[12.5px] font-medium leading-relaxed text-slate-600 dark:text-neutral-300 line-clamp-4 whitespace-pre-line">
                            {slide.lines.join('\n')}
                          </div>
                        ) : !slide.title && !slide.imageUrl ? (
                          <p className="text-xs italic text-slate-400 dark:text-neutral-500 my-auto">
                            (Slide kosong)
                          </p>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="shrink-0 border-t border-slate-200 dark:border-neutral-800/80 bg-white dark:bg-[#060606] px-4 py-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-neutral-400 flex-wrap gap-2">
                <span>Klik slide PPT di atas atau gunakan tombol panah ← → untuk pindah slide</span>
                <span className="font-semibold text-amber-600 dark:text-amber-400">
                  Seret file .pptx / gambar / video kapan saja ke layar
                </span>
              </div>
            </>
          ) : centerView === 'youtube' && selectedYoutubeItem ? (
            <>
              {/* YouTube Preview & Projector Control Panel */}
              <div className="shrink-0 border-b border-slate-200 dark:border-neutral-800/80 bg-white dark:bg-[#090909] px-4 py-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-red-600 dark:text-red-400">
                      <Youtube className="h-3.5 w-3.5" />
                      YouTube — Cek &amp; Tayangkan
                    </span>
                    {liveState.contentType === 'youtube' &&
                      liveState.youtubeVideoId === selectedYoutubeItem.videoId &&
                      liveState.mode === 'live' && (
                        <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-emerald-600 dark:text-emerald-400">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          Sedang Tayang
                        </span>
                      )}
                  </div>
                  <a
                    href={`https://www.youtube.com/watch?v=${selectedYoutubeItem.videoId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-neutral-400 hover:text-sky-600 dark:hover:text-sky-400 shrink-0"
                  >
                    YouTube
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
                <h1 className="text-sm font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
                  {selectedYoutubeItem.title}
                </h1>
                <p className="text-[11px] text-slate-500 dark:text-neutral-400 truncate">
                  {selectedYoutubeItem.channel || 'YouTube'}
                </p>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {/* Interactive YouTube Preview Player — check & scrub BEFORE projecting! */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-slate-600 dark:text-neutral-300">
                      Preview Video (Cek di sini — belum tampil di proyektor)
                    </span>
                  </div>
                  <div className="w-full aspect-video rounded-xl overflow-hidden border border-slate-300 dark:border-neutral-800 bg-black shadow-lg">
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
                </div>

                {/* Projector Launch & Live Remote Controls */}
                {(() => {
                  const isThisYtLive =
                    liveState.contentType === 'youtube' &&
                    liveState.youtubeVideoId === selectedYoutubeItem.videoId &&
                    liveState.mode === 'live';
                  const isPlaying = liveState.youtubePlaying !== false;
                  const isMuted = Boolean(liveState.youtubeMuted);

                  return (
                    <div className="rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-[#0d0d0d] p-3.5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900 dark:text-white">
                          Kontrol Layar Proyektor
                        </span>
                        <div className="flex items-center gap-1.5">
                          <label className="text-[11px] text-slate-500 dark:text-neutral-400">
                            Mulai di:
                          </label>
                          <input
                            type="text"
                            value={youtubeStartInput}
                            onChange={(e) => setYoutubeStartInput(e.target.value)}
                            placeholder="0:00"
                            className="w-16 rounded-md border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 px-2 py-1 text-[11px] font-mono text-center text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
                          />
                        </div>
                      </div>

                      {!isThisYtLive ? (
                        <button
                          type="button"
                          onClick={() =>
                            projectYouTubeVideo(
                              selectedYoutubeItem,
                              parseStartSeconds(youtubeStartInput),
                              true
                            )
                          }
                          className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 py-2.5 px-4 text-xs font-bold text-white shadow-sm transition cursor-pointer"
                        >
                          <Play className="h-4 w-4 fill-current" />
                          Tayangkan Video Ini ke Proyektor
                        </button>
                      ) : (
                        <div className="space-y-2">
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => controlLiveYouTube('toggle-play')}
                              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 px-3 text-xs font-semibold transition cursor-pointer ${
                                isPlaying
                                  ? 'bg-slate-900 dark:bg-white text-white dark:text-neutral-950 hover:opacity-90'
                                  : 'bg-emerald-600 text-white hover:bg-emerald-500'
                              }`}
                            >
                              {isPlaying ? (
                                <>
                                  <Pause className="h-3.5 w-3.5 fill-current" />
                                  Jeda Proyektor
                                </>
                              ) : (
                                <>
                                  <Play className="h-3.5 w-3.5 fill-current" />
                                  Lanjut Putar
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => controlLiveYouTube('restart')}
                              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 py-2 px-3 text-xs font-semibold text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              Ulang 0:00
                            </button>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => controlLiveYouTube('toggle-mute')}
                              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 py-2 px-3 text-xs font-semibold text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                            >
                              {isMuted ? (
                                <>
                                  <VolumeX className="h-3.5 w-3.5 text-rose-500" />
                                  Suara: Bisu
                                </>
                              ) : (
                                <>
                                  <Volume2 className="h-3.5 w-3.5 text-emerald-500" />
                                  Suara: Nyala
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => controlLiveYouTube('stop')}
                              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 py-2 px-3 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/20 transition cursor-pointer"
                            >
                              <Square className="h-3.5 w-3.5 fill-current" />
                              Hentikan Video
                            </button>
                          </div>
                        </div>
                      )}

                      <p className="text-[11px] text-slate-500 dark:text-neutral-400 leading-relaxed">
                        Tips: Cek &amp; putar dulu di player preview atas. Saat Anda klik <strong>Tayangkan</strong>, pause preview di atas supaya suaranya hanya keluar dari proyektor (tidak dobel).
                      </p>
                    </div>
                  );
                })()}
              </div>
            </>
          ) : selectedSong ? (
            <>
              {/* Song Header Bar — crisp 2-row layout, never squishes title */}
              <div className="shrink-0 border-b border-slate-200 dark:border-neutral-800/80 bg-white dark:bg-[#090909] px-4 py-3 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap mb-0.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-neutral-500">
                        Klik Slide untuk Ditayangkan
                      </span>
                      {projectorConnected && isSelectedSongOnAir ? (
                        <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-emerald-600 dark:text-emerald-400">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          Sedang Tayang (Slide {liveState.slideIndex + 1}/{liveState.totalSlides})
                        </span>
                      ) : projectorConnected && isSelectedSongPaused ? (
                        <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-sky-600 dark:text-sky-400">
                          <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                          Ditahan ({projectorModeLabel})
                        </span>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h1 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                        {selectedSong.title}
                      </h1>
                      {selectedSong.musicalKey && (
                        <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
                          • Nada {selectedSong.musicalKey}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-neutral-400 truncate mt-0.5">
                      {selectedSong.artist} • {selectedSlides.length} Slide
                    </p>
                  </div>
                </div>

                {/* Clear Secondary Action Buttons */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  {altVersions.length > 1 && (
                    <button
                      type="button"
                      onClick={handleCycleAltVersion}
                      title="Coba versi lirik lain jika aransemen berbeda"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-2.5 py-1 text-xs font-semibold text-violet-700 dark:text-violet-300 hover:border-violet-400 transition cursor-pointer"
                    >
                      <Globe className="h-3.5 w-3.5" />
                      Versi {altVersionIdx + 1}/{altVersions.length}
                    </button>
                  )}

                  {!isSelectedSavedLocally && (
                    <button
                      type="button"
                      onClick={() => handleSaveOnlineToLibrary(selectedSong)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-2.5 py-1 text-xs font-semibold text-sky-700 dark:text-sky-300 hover:border-sky-400 transition cursor-pointer"
                    >
                      <BookmarkPlus className="h-3.5 w-3.5" />
                      Simpan
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => toggleInSchedule(selectedSong)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                      isSelectedInSchedule
                        ? 'border-sky-300 dark:border-sky-500/40 bg-white dark:bg-neutral-900 text-sky-700 dark:text-sky-300'
                        : 'border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-slate-700 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-800'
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
                    onClick={() => {
                      setEditingReferenceUrl(undefined);
                      setEditingSong(selectedSong);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-neutral-200 hover:border-amber-500 hover:text-amber-700 dark:hover:text-amber-300 transition cursor-pointer"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit Lirik
                  </button>

                  {isCloudAdmin && (
                    <button
                      type="button"
                      disabled={publishingCentral}
                      onClick={() => void handlePublishSelectedToCentral()}
                      title="Terbitkan lagu ini ke Katalog Pusat untuk semua pengguna Worshell"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-sky-300 dark:border-sky-500/40 bg-sky-50 dark:bg-sky-500/10 px-2.5 py-1 text-xs font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-500/20 transition cursor-pointer disabled:opacity-60"
                    >
                      {publishingCentral ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Cloud className="h-3.5 w-3.5" />
                      )}
                      Terbitkan ke Pusat
                    </button>
                  )}
                </div>
              </div>

              {/* Sambutan / Clear / Black Lock Banner so operator knows lyrics are hidden while preparing */}
              {liveState.mode !== 'live' && (
                <div
                  className={`shrink-0 border-b px-4 py-2 flex items-center justify-between gap-2 text-xs ${
                    liveState.mode === 'logo'
                      ? 'border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-950/30'
                      : 'border-sky-200 dark:border-sky-500/30 bg-sky-50 dark:bg-sky-950/35'
                  }`}
                >
                  <span
                    className={`font-medium ${
                      liveState.mode === 'logo'
                        ? 'text-amber-800 dark:text-amber-200'
                        : 'text-sky-800 dark:text-sky-200'
                    }`}
                  >
                    {liveState.mode === 'logo'
                      ? 'Mode Sambutan sedang aktif — klik slide / atur multimedia tetap menampilkan Sambutan sampai Anda ubah ke Lirik.'
                      : liveState.mode === 'clear'
                      ? 'Mode Clear sedang aktif — klik slide lain tetap Clear sampai Anda ubah ke Lirik.'
                      : 'Mode Layar Gelap sedang aktif — klik slide lain tetap Gelap sampai Anda ubah ke Lirik.'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setProjectionMode('live')}
                    className="shrink-0 rounded-md bg-emerald-600 dark:bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-white dark:text-neutral-950 hover:bg-emerald-500 transition cursor-pointer"
                  >
                    Ubah ke Lirik
                  </button>
                </div>
              )}

              {/* Slide Cards Grid */}
              <div className="flex-1 overflow-y-auto p-4">
                <div className="grid grid-cols-1 gap-2.5">
                  {selectedSlides.map((slide, idx) => {
                    const isThisSlideSelected =
                      liveState.songId === selectedSong.id && liveState.slideIndex === idx;
                    const isThisSlideLive = isThisSlideSelected && liveState.mode === 'live';
                    const isThisSlideQueued = isThisSlideSelected && liveState.mode !== 'live';
                    const isThisSlidePreview =
                      dualScreenMode &&
                      !isThisSlideLive &&
                      previewState?.songId === selectedSong.id &&
                      previewState?.slideIndex === idx;

                    return (
                      <button
                        key={slide.id}
                        type="button"
                        onClick={() => projectSlide(selectedSong, idx)}
                        onDoubleClick={() => projectSlide(selectedSong, idx, true)}
                        className={`group relative text-left rounded-xl border border-l-4 p-4 transition-all cursor-pointer flex flex-col justify-between min-h-[136px] ${
                          isThisSlideLive
                            ? 'border-emerald-500 dark:border-emerald-400/90 border-l-emerald-500 dark:border-l-emerald-400 bg-emerald-50/70 dark:bg-[#141414] dark:bg-gradient-to-br dark:from-emerald-500/15 dark:via-[#141414] dark:to-[#0e0e0e] shadow-md shadow-emerald-500/15 ring-2 ring-emerald-400/50'
                            : isThisSlidePreview
                            ? 'border-sky-500 dark:border-sky-400/90 border-l-sky-500 dark:border-l-sky-400 bg-sky-50 dark:bg-[#141414] dark:bg-gradient-to-br dark:from-sky-500/15 dark:via-[#141414] dark:to-[#0e0e0e] ring-2 ring-sky-400/45'
                            : isThisSlideQueued
                            ? 'border-sky-500 dark:border-sky-400/80 border-l-sky-500 dark:border-l-sky-400 bg-sky-50/80 dark:bg-[#111111] ring-2 ring-sky-400/40'
                            : `${getSectionAccentBorder(slide.type)} border-slate-200 dark:border-neutral-800/90 bg-white dark:bg-[#0e0e0e] hover:border-sky-400 dark:hover:border-neutral-600 hover:shadow-sm dark:hover:bg-[#171717]`
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-2.5">
                          <span
                            className={`text-[11px] font-bold uppercase tracking-wide ${getSectionBadgeClasses(
                              slide.type
                            )}`}
                          >
                            {slide.label}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {isThisSlideLive && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold tracking-wider text-emerald-600 dark:text-emerald-400">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                {projectorConnected ? 'SEDANG TAYANG' : 'LIVE'}
                              </span>
                            )}
                            {isThisSlidePreview && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold tracking-wider text-sky-600 dark:text-sky-400">
                                <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                                PREVIEW
                              </span>
                            )}
                            {isThisSlideQueued && (
                              <span className="text-[10px] font-extrabold text-sky-600 dark:text-sky-400 tracking-wider">
                                {liveState.mode === 'logo'
                                  ? 'SIAP TAYANG • SAMBUTAN'
                                  : liveState.mode === 'clear'
                                  ? 'SIAP TAYANG • CLEAR'
                                  : 'SIAP TAYANG • GELAP'}
                              </span>
                            )}
                            <span className="text-[11px] font-mono font-semibold text-slate-400 dark:text-neutral-500">
                              #{idx + 1}
                            </span>
                          </div>
                        </div>

                        <div className="text-[14px] font-medium leading-relaxed text-slate-800 dark:text-neutral-100 whitespace-pre-line my-auto">
                          {slide.lines.join('\n')}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Bottom Shortcut Helper */}
              <div className="shrink-0 border-t border-slate-200 dark:border-neutral-800/80 bg-white dark:bg-[#060606] px-4 py-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-neutral-400 flex-wrap gap-2">
                <span>Tips: Klik slide di atas atau gunakan tombol panah keyboard</span>
                <div className="hidden sm:flex items-center gap-3">
                  <span>
                    <kbd className="rounded bg-slate-100 dark:bg-neutral-800 border border-slate-300 dark:border-neutral-700 px-1.5 py-0.5 text-slate-700 dark:text-neutral-300">
                      ← →
                    </kbd>{' '}
                    Ganti Slide
                  </span>
                  <span>
                    <kbd className="rounded bg-slate-100 dark:bg-neutral-800 border border-slate-300 dark:border-neutral-700 px-1.5 py-0.5 text-slate-700 dark:text-neutral-300">
                      C
                    </kbd>{' '}
                    Clear
                  </span>
                  <span>
                    <kbd className="rounded bg-slate-100 dark:bg-neutral-800 border border-slate-300 dark:border-neutral-700 px-1.5 py-0.5 text-slate-700 dark:text-neutral-300">
                      B
                    </kbd>{' '}
                    Gelap
                  </span>
                  <span>
                    <kbd className="rounded bg-slate-100 dark:bg-neutral-800 border border-slate-300 dark:border-neutral-700 px-1.5 py-0.5 text-slate-700 dark:text-neutral-300">
                      L
                    </kbd>{' '}
                    Sambutan
                  </span>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-slate-500">
              <BookOpen className="h-10 w-10 mb-3 text-slate-400 dark:text-neutral-700" />
              <p className="text-sm font-semibold text-slate-700 dark:text-neutral-300">
                Pilih atau Cari Lagu di Sebelah Kiri
              </p>
              <p className="text-xs mt-1 max-w-sm">
                Setelah lagu dipilih, daftar slide liriknya akan muncul di sini dan siap ditampilkan ke proyektor.
              </p>
            </div>
          )}
        </section>
      </div>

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

      {/* DETAILED STUDIO POPUP (BACKGROUND, SAMBUTAN & PENGUMUMAN) */}
      {studioPopupOpen && (
        <div
          onClick={() => setStudioPopupOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[85vh] flex flex-col rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#0a0a0a] shadow-2xl overflow-hidden"
          >
            {/* Popup Header with Switchable Tabs */}
            <div className="shrink-0 flex items-center justify-between gap-3 border-b border-slate-200 dark:border-neutral-800 px-4 py-3 bg-slate-50 dark:bg-[#0e0e0e]">
              <div className="grid grid-cols-4 gap-1 flex-1 max-w-xl rounded-lg bg-slate-200/70 dark:bg-neutral-900 p-1 border border-slate-200/80 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => setStudioTab('backgrounds')}
                  className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 px-2.5 text-xs font-medium transition cursor-pointer ${
                    studioTab === 'backgrounds'
                      ? 'bg-white dark:bg-neutral-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-neutral-200'
                  }`}
                >
                  <ImageIcon className="h-3.5 w-3.5 opacity-80 shrink-0" />
                  Background
                </button>
                <button
                  type="button"
                  onClick={() => setStudioTab('countdown')}
                  className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 px-2.5 text-xs font-medium transition cursor-pointer ${
                    studioTab === 'countdown'
                      ? 'bg-white dark:bg-neutral-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-neutral-200'
                  }`}
                >
                  <Timer className="h-3.5 w-3.5 opacity-80 shrink-0" />
                  Countdown
                </button>
                <button
                  type="button"
                  onClick={() => setStudioTab('typography')}
                  className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 px-2.5 text-xs font-medium transition cursor-pointer ${
                    studioTab === 'typography'
                      ? 'bg-white dark:bg-neutral-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-neutral-200'
                  }`}
                >
                  <Tv className="h-3.5 w-3.5 opacity-80 shrink-0" />
                  Sambutan
                </button>
                <button
                  type="button"
                  onClick={() => setStudioTab('announcements')}
                  className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 px-2.5 text-xs font-medium transition cursor-pointer ${
                    studioTab === 'announcements'
                      ? 'bg-white dark:bg-neutral-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-neutral-200'
                  }`}
                >
                  <Megaphone className="h-3.5 w-3.5 opacity-80 shrink-0" />
                  Warta
                </button>
              </div>

              <button
                type="button"
                onClick={() => setStudioPopupOpen(false)}
                aria-label="Tutup"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-800 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                Tutup
              </button>
            </div>

            {/* Spacious Scrollable Studio Body */}
            <div className="flex-1 min-h-0 flex flex-col">
              {renderStudioBody(true)}
            </div>
          </div>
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
