import { createClient, SupabaseClient, User } from '@supabase/supabase-js';
import {
  AnnouncementSlide,
  Song,
  TypographySettings,
  YouTubeMediaItem,
} from '@/types/worship';

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://yqijpvkaltkrjgwjqsgm.supabase.co';
const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_ck6ohNoU5iPROvRpBSjLfA_tw4mk93b';

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  if (!cachedClient) {
    cachedClient = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return cachedClient;
}

export interface CloudWorkspacePayload {
  church_label: string;
  custom_songs: Song[];
  schedule_ids: string[];
  announcements: AnnouncementSlide[];
  youtube_items: YouTubeMediaItem[];
  typography: TypographySettings;
  updated_at?: string;
}

interface CentralSongRow {
  id: string;
  title: string;
  artist: string;
  language: 'ID' | 'EN';
  musical_key: string | null;
  category: string;
  raw_lyrics: string;
  updated_at: string;
}

export function mapCentralRowToSong(row: CentralSongRow): Song {
  return {
    id: row.id,
    title: row.title,
    artist: row.artist || 'Pujian Rohani',
    language: row.language === 'EN' ? 'EN' : 'ID',
    musicalKey: row.musical_key || undefined,
    category: row.category || 'Pujian',
    rawLyrics: row.raw_lyrics,
    source: 'builtin',
    updatedAt: row.updated_at ? new Date(row.updated_at).getTime() : Date.now(),
  };
}

/**
 * Fetch shared central songs published by Worshell Admin.
 * Works for all users (logged in or guest) with graceful offline fallback.
 */
export async function fetchCentralSongs(): Promise<Song[]> {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('central_songs')
      .select('id, title, artist, language, musical_key, category, raw_lyrics, updated_at')
      .order('updated_at', { ascending: false })
      .limit(500);
    if (error || !Array.isArray(data)) return [];
    return (data as CentralSongRow[]).map(mapCentralRowToSong);
  } catch {
    return [];
  }
}

/**
 * Check whether the currently logged-in user is in public.app_admins (RLS allows self-check only).
 */
export async function checkIsCloudAdmin(user: User | null): Promise<boolean> {
  if (!user?.email) return false;
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('app_admins')
      .select('email')
      .maybeSingle();
    if (error || !data) return false;
    return Boolean((data as { email?: string }).email);
  } catch {
    return false;
  }
}

/**
 * Publish or update a song in the shared central library (Admin only — enforced by Postgres RLS).
 */
export async function publishSongToCentral(
  song: Song,
  userId: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const supabase = getSupabaseClient();
    const centralId = song.id.startsWith('central-') ? song.id : `central-${song.id}`;
    const { error } = await supabase.from('central_songs').upsert(
      {
        id: centralId,
        title: song.title.trim(),
        artist: (song.artist || 'Pujian Rohani').trim(),
        language: song.language === 'EN' ? 'EN' : 'ID',
        musical_key: song.musicalKey?.trim() || null,
        category: song.category || 'Pujian',
        raw_lyrics: song.rawLyrics,
        created_by: userId,
      },
      { onConflict: 'id' }
    );
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Gagal terhubung ke server' };
  }
}

export async function deleteCentralSong(
  songId: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const supabase = getSupabaseClient();
    const { error } = await supabase.from('central_songs').delete().eq('id', songId);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Gagal menghapus' };
  }
}

/**
 * Pull the signed-in church's cloud workspace from public.user_workspaces.
 */
export async function fetchUserWorkspace(userId: string): Promise<CloudWorkspacePayload | null> {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('user_workspaces')
      .select(
        'church_label, custom_songs, schedule_ids, announcements, youtube_items, typography, updated_at'
      )
      .eq('user_id', userId)
      .maybeSingle();
    if (error || !data) return null;
    return data as CloudWorkspacePayload;
  } catch {
    return null;
  }
}

/**
 * Push/upsert the signed-in church's workspace to public.user_workspaces.
 */
export async function saveUserWorkspace(
  userId: string,
  payload: CloudWorkspacePayload
): Promise<{ ok: boolean; error?: string }> {
  try {
    const supabase = getSupabaseClient();
    const { error } = await supabase.from('user_workspaces').upsert(
      {
        user_id: userId,
        church_label: payload.church_label || 'Gereja Saya',
        custom_songs: payload.custom_songs,
        schedule_ids: payload.schedule_ids,
        announcements: payload.announcements,
        youtube_items: payload.youtube_items,
        typography: payload.typography,
      },
      { onConflict: 'user_id' }
    );
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Gagal sinkronisasi' };
  }
}

export interface PublicUsageStats {
  registeredUsers: number;
  exeDownloads: number;
  totalUsers: number;
}

const PUBLIC_STATS_CACHE_KEY = 'worshell-public-stats-v1';

export function loadCachedPublicUsageStats(): PublicUsageStats {
  if (typeof window === 'undefined') {
    return { registeredUsers: 0, exeDownloads: 0, totalUsers: 0 };
  }
  try {
    const raw = localStorage.getItem(PUBLIC_STATS_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PublicUsageStats>;
      const reg = typeof parsed.registeredUsers === 'number' ? parsed.registeredUsers : 0;
      const dl = typeof parsed.exeDownloads === 'number' ? parsed.exeDownloads : 0;
      return { registeredUsers: reg, exeDownloads: dl, totalUsers: reg + dl };
    }
  } catch {
    // Ignore storage errors
  }
  return { registeredUsers: 0, exeDownloads: 0, totalUsers: 0 };
}

/**
 * Fetches live aggregate usage statistics directly from Supabase (registered accounts
 * synced via Postgres trigger into public.app_metrics) + GitHub Releases (.exe downloads).
 */
export async function fetchPublicUsageStats(): Promise<PublicUsageStats | null> {
  try {
    const supabase = getSupabaseClient();
    const [metricsRes, ghRes] = await Promise.all([
      supabase.from('app_metrics').select('key, count').in('key', ['registered_users', 'exe_downloads']),
      fetch('https://api.github.com/repos/yoelsiahaan551/worshipFlow/releases/latest', {
        headers: { Accept: 'application/vnd.github+json' },
      }).catch(() => null),
    ]);

    let registeredUsers = 0;
    let dbDownloads = 0;
    if (!metricsRes.error && Array.isArray(metricsRes.data)) {
      for (const row of metricsRes.data as Array<{ key: string; count: number }>) {
        if (row.key === 'registered_users') registeredUsers = Number(row.count) || 0;
        if (row.key === 'exe_downloads') dbDownloads = Number(row.count) || 0;
      }
    }

    let ghDownloads = 0;
    if (ghRes && ghRes.ok) {
      try {
        const rel = (await ghRes.json()) as {
          assets?: Array<{ name?: string; download_count?: number }>;
        };
        if (Array.isArray(rel.assets)) {
          ghDownloads = rel.assets.reduce(
            (sum, asset) => sum + (typeof asset.download_count === 'number' ? asset.download_count : 0),
            0
          );
        }
      } catch {
        // Ignore GitHub parse errors
      }
    }

    const exeDownloads = Math.max(dbDownloads, ghDownloads);
    const stats: PublicUsageStats = {
      registeredUsers,
      exeDownloads,
      totalUsers: registeredUsers + exeDownloads,
    };

    if (typeof window !== 'undefined' && stats.totalUsers > 0) {
      try {
        localStorage.setItem(PUBLIC_STATS_CACHE_KEY, JSON.stringify(stats));
      } catch {
        // Ignore storage errors
      }
    }

    return stats;
  } catch {
    return null;
  }
}

/**
 * Records a Windows (.exe) installer download event into Supabase `public.download_events`.
 * A private database trigger automatically updates `public.app_metrics (key='exe_downloads')`.
 */
export async function recordExeDownload(
  source: 'landing' | 'studio' | 'web' = 'web',
  version = '1.0.0'
): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;

  try {
    await client.from('download_events').insert({
      platform: 'windows_exe',
      version,
      source,
    });
  } catch {
    // Never block or interrupt the installer download on tracking errors
  }
}
