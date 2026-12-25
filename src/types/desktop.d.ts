import { LiveProjectionState } from '@/types/worship';

export interface DesktopDisplayInfo {
  id: number;
  index: number;
  label: string;
  width: number;
  height: number;
  x: number;
  y: number;
  isPrimary: boolean;
}

export interface DesktopDisplaySnapshot {
  count: number;
  primaryId: number;
  hasExternal: boolean;
  externalId: number | null;
  displays: DesktopDisplayInfo[];
}

export interface DesktopOpenProjectorResult {
  opened: boolean;
  alreadyOpen?: boolean;
  external?: boolean;
  reason?: 'single-display';
  displayCount: number;
  displayLabel?: string;
}

export interface WorshellDesktopBridge {
  isDesktop: boolean;
  getDisplays: () => Promise<DesktopDisplaySnapshot>;
  openProjector: (options?: {
    forceWindowOnSingle?: boolean;
    displayId?: number | null;
  }) => Promise<DesktopOpenProjectorResult>;
  closeProjector: () => Promise<{ closed: boolean }>;
  getProjectorStatus: () => Promise<{ connected: boolean }>;
  sendStateToProjector: (state: LiveProjectionState) => void;
  sendMediaBlobToProjector: (payload: {
    mediaId: string;
    buffer: ArrayBuffer;
    mimeType: string;
  }) => void;
  onStateFromOperator: (cb: (state: LiveProjectionState) => void) => () => void;
  onMediaBlobFromOperator: (
    cb: (payload: { mediaId: string; buffer: ArrayBuffer; mimeType: string }) => void
  ) => () => void;
  onDisplaysChanged: (cb: (info: DesktopDisplaySnapshot) => void) => () => void;
  onProjectorStatusChanged: (
    cb: (status: { connected: boolean; displayLabel: string }) => void
  ) => () => void;
}

declare global {
  interface Window {
    worshellDesktop?: WorshellDesktopBridge;
  }
}
