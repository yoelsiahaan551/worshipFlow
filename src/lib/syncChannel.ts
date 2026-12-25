import { DEFAULT_PROJECTION_STATE, LiveProjectionState } from '@/types/worship';
import { loadTypographySettings } from '@/lib/storage';

export const PROJECTION_CHANNEL_NAME = 'worshipflow-projection-v1';
export const PROJECTION_STORAGE_KEY = 'worshipflow-live-state-v1';

export type SyncMessage =
  | { type: 'STATE_UPDATE'; payload: LiveProjectionState }
  | { type: 'MEDIA_BLOB'; mediaId: string; blob: Blob }
  | { type: 'REQUEST_STATE' }
  | { type: 'PING_PROJECTOR' }
  | { type: 'PROJECTOR_ALIVE'; timestamp: number }
  | { type: 'PROJECTOR_CLOSING' };

export function saveLiveStateToStorage(state: LiveProjectionState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PROJECTION_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors (e.g. very large custom data URL)
  }
}

export function loadLiveStateFromStorage(): LiveProjectionState {
  if (typeof window === 'undefined') return DEFAULT_PROJECTION_STATE;
  const savedTypography = loadTypographySettings();
  try {
    const raw = localStorage.getItem(PROJECTION_STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_PROJECTION_STATE,
        typography: savedTypography,
      };
    }
    const parsed = JSON.parse(raw) as Partial<LiveProjectionState>;
    return {
      ...DEFAULT_PROJECTION_STATE,
      ...parsed,
      typography: {
        ...DEFAULT_PROJECTION_STATE.typography,
        ...(parsed.typography || {}),
        ...savedTypography,
      },
    };
  } catch {
    return {
      ...DEFAULT_PROJECTION_STATE,
      typography: savedTypography,
    };
  }
}

export function createSyncChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
    return null;
  }
  return new BroadcastChannel(PROJECTION_CHANNEL_NAME);
}
