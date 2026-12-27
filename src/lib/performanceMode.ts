export type PerformancePreference = 'auto' | 'full' | 'lite';
export type ResolvedPerformanceTier = 'full' | 'lite';

export const PERF_STORAGE_KEY = 'worshell-perf-mode-v1';

const LEGACY_GPU_PATTERN =
  /(swiftshader|llvmpipe|softpipe|microsoft basic render|intel\(r\)\s*hd\s*graphics\s*(?:2000|2500|3000|4000|4200|4400|4600|500|510|515|520|530)?\b|intel\(r\)\s*gma|radeon\s*hd\s*[2-6]\d{3}|geforce\s*(?:8|9|210|310|610|710)\b)/i;

let cachedHardwareLite: boolean | null = null;

function detectLegacyGpu(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl') as WebGLRenderingContext | null) ||
      (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);
    if (!gl) return true; // No WebGL hardware acceleration -> treat as low-spec
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      const renderer = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
      if (LEGACY_GPU_PATTERN.test(renderer)) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Inspects CPU cores, device RAM, reduced-motion OS preference, and GPU tier
 * to automatically switch old/low-spec church PCs into EasyWorship-style Lite mode.
 */
export function isLowSpecHardware(): boolean {
  if (typeof window === 'undefined') return false;
  if (cachedHardwareLite !== null) return cachedHardwareLite;

  try {
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reducedMotion) {
      cachedHardwareLite = true;
      return true;
    }

    const nav = navigator as Navigator & { deviceMemory?: number };
    const cores = typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : 8;
    const memGb = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : 8;

    // Classic old church laptops: <= 4GB RAM OR <= 4 logical cores (Celeron, Pentium, old i3)
    if (memGb <= 4 || cores <= 4) {
      cachedHardwareLite = true;
      return true;
    }

    if (detectLegacyGpu()) {
      cachedHardwareLite = true;
      return true;
    }

    cachedHardwareLite = false;
    return false;
  } catch {
    cachedHardwareLite = false;
    return false;
  }
}

export function loadPerformancePreference(): PerformancePreference {
  if (typeof window === 'undefined') return 'auto';
  try {
    const saved = localStorage.getItem(PERF_STORAGE_KEY);
    if (saved === 'auto' || saved === 'full' || saved === 'lite') {
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'auto';
}

export function savePerformancePreference(pref: PerformancePreference): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PERF_STORAGE_KEY, pref);
  } catch {
    // Ignore storage access errors
  }
}

export function resolvePerformanceTier(pref: PerformancePreference): ResolvedPerformanceTier {
  if (pref === 'lite') return 'lite';
  if (pref === 'full') return 'full';
  return isLowSpecHardware() ? 'lite' : 'full';
}

export function applyPerformanceClassToDocument(tier: ResolvedPerformanceTier): void {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('worshell-lite', tier === 'lite');
}
