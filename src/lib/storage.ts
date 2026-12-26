import { STARTER_SONGS } from '@/data/starterSongs';
import {
  AnnouncementSlide,
  DEFAULT_TYPOGRAPHY,
  Song,
  TypographySettings,
  YouTubeMediaItem,
} from '@/types/worship';

const SONGS_STORAGE_KEY = 'worshipflow-songs-v1';
const ONLINE_CACHE_STORAGE_KEY = 'worshell-online-cache-v1';
const SCHEDULE_STORAGE_KEY = 'worshipflow-schedule-v1';
const TYPOGRAPHY_STORAGE_KEY = 'worshipflow-typography-v1';
const ANNOUNCEMENTS_STORAGE_KEY = 'worshell-announcements-v1';
const YOUTUBE_LIST_STORAGE_KEY = 'worshell-youtube-list-v1';

export const DEFAULT_ANNOUNCEMENTS: AnnouncementSlide[] = [
  {
    id: 'ann-warta-jemaat',
    title: 'Warta Jemaat',
    body: 'Ibadah Raya Minggu: 08.00 & 10.30 WIB\nIbadah Pemuda & Remaja: Sabtu, 17.00 WIB\nPersekutuan Doa: Rabu, 19.00 WIB',
    footer: 'Mari bertumbuh bersama di dalam Tuhan',
  },
  {
    id: 'ann-persembahan',
    title: 'Persembahan & Persepuluhan',
    body: 'Persembahan dapat diberikan melalui kantong persembahan\natau transfer ke rekening gereja:\nBank BCA: 000-000-0000 a.n. Gereja',
    footer: '2 Korintus 9:7 — Allah mengasihi orang yang memberi dengan sukacita',
  },
  {
    id: 'ann-ulang-tahun',
    title: 'Selamat Ulang Tahun',
    body: 'Selamat ulang tahun bagi jemaat yang berulang tahun minggu ini.\nKiranya Tuhan melimpahkan kesehatan, sukacita, dan berkat-Nya.',
    footer: 'Tuhan Yesus Memberkati',
  },
];

// IndexedDB secondary persistent mirror so saved/edited songs NEVER vanish even if localStorage is tight
const IDB_NAME = 'WorshipFlowBackupDB';
const IDB_STORE = 'kv';
const IDB_SONGS_KEY = 'songs_v1';

function openBackupDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function mirrorSongsToIdb(songs: Song[]): Promise<void> {
  const db = await openBackupDb();
  if (!db) return;
  try {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(songs, IDB_SONGS_KEY);
  } catch {
    // Best-effort mirror
  }
}

export async function recoverSongsFromIdb(): Promise<Song[] | null> {
  const db = await openBackupDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_SONGS_KEY);
      req.onsuccess = () => {
        const res = req.result;
        resolve(Array.isArray(res) && res.length > 0 ? (res as Song[]) : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function loadSongs(): Song[] {
  if (typeof window === 'undefined') return STARTER_SONGS;
  try {
    const raw = localStorage.getItem(SONGS_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(SONGS_STORAGE_KEY, JSON.stringify(STARTER_SONGS));
      void mirrorSongsToIdb(STARTER_SONGS);
      return STARTER_SONGS;
    }
    const parsed = JSON.parse(raw) as Song[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return STARTER_SONGS;
    }
    // Remove deprecated Katolik built-in songs & automatically merge newly added Protestant builtin songs
    const cleaned = parsed.filter(
      (s) => !(s.source === 'builtin' && s.category === 'Lagu Katolik') && !s.id.startsWith('cat-kat-')
    );
    const existingIds = new Set(cleaned.map((s) => s.id));
    const missingBuiltins = STARTER_SONGS.filter((s) => !existingIds.has(s.id));
    if (missingBuiltins.length > 0 || cleaned.length !== parsed.length) {
      const merged = [...cleaned, ...missingBuiltins];
      saveSongs(merged);
      return merged;
    }
    return cleaned;
  } catch {
    return STARTER_SONGS;
  }
}

export function saveSongs(songs: Song[]): boolean {
  if (typeof window === 'undefined') return true;
  // Always mirror to IndexedDB (much higher storage limit — tens/hundreds of MB!)
  void mirrorSongsToIdb(songs);
  try {
    localStorage.setItem(SONGS_STORAGE_KEY, JSON.stringify(songs));
    return true;
  } catch {
    return false;
  }
}

export function loadScheduleIds(): string[] {
  if (typeof window === 'undefined') return STARTER_SONGS.slice(0, 4).map((s) => s.id);
  try {
    const raw = localStorage.getItem(SCHEDULE_STORAGE_KEY);
    if (!raw) {
      const defaults = STARTER_SONGS.slice(0, 4).map((s) => s.id);
      localStorage.setItem(SCHEDULE_STORAGE_KEY, JSON.stringify(defaults));
      return defaults;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveScheduleIds(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SCHEDULE_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore
  }
}

export function loadTypographySettings(): TypographySettings {
  if (typeof window === 'undefined') return DEFAULT_TYPOGRAPHY;
  try {
    const raw = localStorage.getItem(TYPOGRAPHY_STORAGE_KEY);
    if (!raw) return DEFAULT_TYPOGRAPHY;
    return { ...DEFAULT_TYPOGRAPHY, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_TYPOGRAPHY;
  }
}

export function saveTypographySettings(settings: TypographySettings): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(TYPOGRAPHY_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore
  }
}

export function loadOnlineLyricsCache(): Song[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(ONLINE_CACHE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Song[]) : [];
  } catch {
    return [];
  }
}

export function rememberOnlineSongInCache(song: Song): Song[] {
  if (typeof window === 'undefined') return [];
  const current = loadOnlineLyricsCache();
  const deduped = [song, ...current.filter((s) => s.id !== song.id)].slice(0, 120);
  try {
    localStorage.setItem(ONLINE_CACHE_STORAGE_KEY, JSON.stringify(deduped));
  } catch {
    // Keep smaller slice if tight
    try {
      localStorage.setItem(ONLINE_CACHE_STORAGE_KEY, JSON.stringify(deduped.slice(0, 40)));
    } catch {
      // Ignore
    }
  }
  return deduped;
}

export function loadAnnouncements(): AnnouncementSlide[] {
  if (typeof window === 'undefined') return DEFAULT_ANNOUNCEMENTS;
  try {
    const raw = localStorage.getItem(ANNOUNCEMENTS_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(ANNOUNCEMENTS_STORAGE_KEY, JSON.stringify(DEFAULT_ANNOUNCEMENTS));
      return DEFAULT_ANNOUNCEMENTS;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AnnouncementSlide[]) : DEFAULT_ANNOUNCEMENTS;
  } catch {
    return DEFAULT_ANNOUNCEMENTS;
  }
}

export function saveAnnouncements(items: AnnouncementSlide[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(ANNOUNCEMENTS_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadYouTubeList(): YouTubeMediaItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(YOUTUBE_LIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as YouTubeMediaItem[]) : [];
  } catch {
    return [];
  }
}

export function saveYouTubeList(items: YouTubeMediaItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(YOUTUBE_LIST_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}
