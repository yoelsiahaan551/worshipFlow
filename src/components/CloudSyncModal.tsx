'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Cloud,
  Download,
  Eye,
  EyeOff,
  FileUp,
  ListMusic,
  Loader2,
  Lock,
  LogOut,
  MailCheck,
  Megaphone,
  Monitor,
  Music,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Upload,
  WifiOff,
  Youtube,
} from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { getSupabaseClient } from '@/lib/supabaseCloud';
import { WorshellAnimatedMark, WorshellLogo } from '@/components/WorshellLogo';
import { AdminDashboardView } from '@/components/AdminDashboardView';
import { GuestEntryConfirmModal } from '@/components/GuestEntryConfirmModal';
import { AnnouncementSlide, Song, YouTubeMediaItem } from '@/types/worship';

interface CloudSyncModalProps {
  user: User | null;
  isAdmin: boolean;
  churchLabel: string;
  onChurchLabelChange: (label: string) => void;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  lastSyncedAt: number | null;
  centralSongCount: number;
  localStats: {
    customSongs: number;
    schedule: number;
    announcements: number;
    youtube: number;
  };
  customSongs: Song[];
  scheduleSongs: Song[];
  announcements: AnnouncementSlide[];
  youtubeItems: YouTubeMediaItem[];
  onOpenSongInStudio: (song: Song) => void;
  onOpenImportModal: () => void;
  onOpenNewSong: () => void;
  onOpenAnnouncementsInStudio: () => void;
  onOpenYouTubeInStudio: (item: YouTubeMediaItem) => void;
  onPushToCloud: () => Promise<void>;
  onPullFromCloud: () => Promise<void>;
  onRefreshCentral: () => Promise<void>;
  onSignedIn: (user: User) => Promise<void>;
  onSignedOut: () => void;
  onClose: () => void;
  onBack?: () => void;
  initialAuthMode?: 'login' | 'signup';
}

export const CloudSyncModal: React.FC<CloudSyncModalProps> = ({
  user,
  isAdmin,
  churchLabel,
  onChurchLabelChange,
  syncStatus,
  centralSongCount,
  localStats,
  customSongs,
  scheduleSongs,
  announcements,
  youtubeItems,
  onOpenSongInStudio,
  onOpenImportModal,
  onOpenNewSong,
  onOpenAnnouncementsInStudio,
  onOpenYouTubeInStudio,
  onPushToCloud,
  onPullFromCloud,
  onRefreshCentral,
  onSignedIn,
  onSignedOut,
  onClose,
  onBack,
  initialAuthMode = 'login',
}) => {
  const [authMode, setAuthMode] = useState<'login' | 'signup'>(initialAuthMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [signupChurch, setSignupChurch] = useState(churchLabel || '');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockedUntil, setLockedUntil] = useState<number>(0);
  const [otpStep, setOtpStep] = useState(false);
  const [pendingEmail, setPendingEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [unconfirmedLoginEmail, setUnconfirmedLoginEmail] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);
  const [dashboardTab, setDashboardTab] = useState<'songs' | 'schedule' | 'announcements' | 'youtube'>('songs');
  const [dashboardSearch, setDashboardSearch] = useState('');
  const [splashMode, setSplashMode] = useState<'none' | 'logout'>('none');
  const [splashFading, setSplashFading] = useState(false);
  const [justLoggedOut, setJustLoggedOut] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [guestConfirmOpen, setGuestConfirmOpen] = useState(false);
  const [showCloudWorkspaceAsAdmin, setShowCloudWorkspaceAsAdmin] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || user) return;
    const params = new URLSearchParams(window.location.search);
    if (params.has('auth') && params.get('auth') !== authMode) {
      params.set('auth', authMode);
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}?${params.toString()}${window.location.hash}`
      );
    }
  }, [authMode, user]);

  useEffect(() => {
    if (!otpStep) return;
    const id = window.setTimeout(() => {
      otpInputRefs.current[0]?.focus();
    }, 80);
    return () => window.clearTimeout(id);
  }, [otpStep]);

  useEffect(() => {
    if (!logoutConfirmOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setLogoutConfirmOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [logoutConfirmOpen]);

  const filteredCustomSongs = useMemo(() => {
    const q = dashboardSearch.trim().toLowerCase();
    if (!q) return customSongs;
    return customSongs.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.artist.toLowerCase().includes(q) ||
        s.rawLyrics.toLowerCase().includes(q)
    );
  }, [customSongs, dashboardSearch]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = Date.now();
    if (lockedUntil > now) {
      const waitSec = Math.ceil((lockedUntil - now) / 1000);
      setErrorMsg(`Terlalu banyak percobaan gagal. Coba lagi dalam ${waitSec} detik.`);
      return;
    }
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) return;

    setSubmitting(true);
    setErrorMsg('');
    setInfoMsg('');
    setUnconfirmedLoginEmail('');

    try {
      const supabase = getSupabaseClient();
      if (authMode === 'signup') {
        if (password.length < 6) {
          setErrorMsg('Kata sandi minimal 6 karakter.');
          setSubmitting(false);
          return;
        }
        if (password !== confirmPassword) {
          setErrorMsg('Konfirmasi kata sandi belum sama. Periksa kembali kata sandi Anda.');
          setSubmitting(false);
          return;
        }
        const redirectOrigin =
          typeof window !== 'undefined' && window.location.origin.startsWith('https://')
            ? window.location.origin
            : 'https://worshell.vercel.app';
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: `${redirectOrigin}/`,
          },
        });
        if (error) {
          setErrorMsg(
            error.message.toLowerCase().includes('already registered')
              ? 'Email ini sudah terdaftar. Silakan masuk di tab Masuk.'
              : error.message
          );
        } else if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          setErrorMsg('Email ini sudah terdaftar. Silakan masuk di tab Masuk.');
        } else if (data.user && data.session) {
          setFailedAttempts(0);
          setLockedUntil(0);
          if (signupChurch.trim()) {
            onChurchLabelChange(signupChurch.trim());
          }
          await onSignedIn(data.user);
        } else {
          setFailedAttempts(0);
          setLockedUntil(0);
          setPendingEmail(cleanEmail);
          setOtpCode('');
          setOtpStep(true);
          setResendCooldown(60);
          setInfoMsg('Kode verifikasi sudah dikirim ke email Anda. Cek Kotak Masuk atau folder Spam.');
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) {
          if (error.message.toLowerCase().includes('email not confirmed')) {
            setUnconfirmedLoginEmail(cleanEmail);
            setErrorMsg('Akun ini belum diverifikasi. Masukkan kode OTP dari email Anda terlebih dahulu.');
          } else {
            const nextFails = failedAttempts + 1;
            setFailedAttempts(nextFails);
            if (nextFails >= 5) {
              setLockedUntil(Date.now() + 30000);
              setFailedAttempts(0);
              setErrorMsg('Terlalu banyak percobaan gagal. Coba lagi dalam 30 detik.');
            } else {
              setErrorMsg(
                error.message.includes('Invalid login')
                  ? 'Email atau kata sandi salah.'
                  : error.message
              );
            }
          }
        } else if (data.user) {
          setFailedAttempts(0);
          setLockedUntil(0);
          await onSignedIn(data.user);
        }
      }
    } catch {
      setErrorMsg('Gagal terhubung ke server Cloud. Periksa koneksi internet Anda.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanOtp = otpCode.replace(/\D/g, '').trim();
    if (cleanOtp.length < 6) {
      setErrorMsg('Masukkan kode OTP 6 digit dari email Anda.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    setInfoMsg('');

    try {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase.auth.verifyOtp({
        email: pendingEmail,
        token: cleanOtp,
        type: 'signup',
      });
      if (error) {
        setErrorMsg(
          error.message.toLowerCase().includes('expired') ||
            error.message.toLowerCase().includes('invalid')
            ? 'Kode OTP salah atau sudah kedaluwarsa. Coba lagi atau klik Kirim Ulang Kode.'
            : error.message
        );
      } else if (data.user) {
        if (signupChurch.trim()) {
          onChurchLabelChange(signupChurch.trim());
        }
        setOtpStep(false);
        setOtpCode('');
        await onSignedIn(data.user);
      } else {
        setInfoMsg('Email berhasil diverifikasi! Silakan masuk menggunakan email & kata sandi Anda.');
        setOtpStep(false);
        setAuthMode('login');
      }
    } catch {
      setErrorMsg('Gagal memverifikasi kode OTP. Periksa koneksi internet Anda.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async (targetEmail?: string) => {
    const emailToSend = (targetEmail || pendingEmail).trim();
    if (!emailToSend || resendCooldown > 0) return;

    setSubmitting(true);
    setErrorMsg('');
    setInfoMsg('');

    try {
      const supabase = getSupabaseClient();
      const redirectOrigin =
        typeof window !== 'undefined' && window.location.origin.startsWith('https://')
          ? window.location.origin
          : 'https://worshell.vercel.app';
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: emailToSend,
        options: {
          emailRedirectTo: `${redirectOrigin}/`,
        },
      });
      if (error) {
        setErrorMsg(error.message);
      } else {
        setPendingEmail(emailToSend);
        setOtpStep(true);
        setOtpCode('');
        setResendCooldown(60);
        setInfoMsg('Kode OTP baru telah dikirim. Cek Kotak Masuk atau folder Spam Gmail Anda.');
      }
    } catch {
      setErrorMsg('Gagal mengirim ulang kode OTP. Periksa koneksi internet Anda.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);
    setErrorMsg('');
    setInfoMsg('');
    try {
      const supabase = getSupabaseClient();
      const redirectOrigin =
        typeof window !== 'undefined' && window.location.origin.startsWith('https://')
          ? window.location.origin
          : 'https://worshell.vercel.app';
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${redirectOrigin}/`,
          queryParams: {
            prompt: 'select_account',
          },
        },
      });
      if (error) {
        setErrorMsg(
          error.message.toLowerCase().includes('provider')
            ? 'Login dengan Google sedang dalam pengaturan admin. Gunakan email & kata sandi terlebih dahulu.'
            : error.message
        );
        setGoogleLoading(false);
      }
    } catch {
      setErrorMsg('Gagal membuka halaman login Google. Periksa koneksi internet Anda.');
      setGoogleLoading(false);
    }
  };

  const handleLogout = async () => {
    setLogoutConfirmOpen(false);
    setSubmitting(true);
    setSplashMode('logout');
    setSplashFading(false);
    setJustLoggedOut(true);
    try {
      const supabase = getSupabaseClient();
      await Promise.all([
        supabase.auth.signOut(),
        new Promise<void>((resolve) => window.setTimeout(resolve, 980)),
      ]);
      onSignedOut();
      setSplashFading(true);
      window.setTimeout(() => {
        setSplashMode('none');
        setSplashFading(false);
      }, 320);
    } finally {
      setSubmitting(false);
    }
  };

  const renderSplashOverlay = () => {
    if (splashMode === 'none') return null;
    const isLogout = splashMode === 'logout';
    return (
      <div
        onClick={
          !isLogout
            ? () => {
                setSplashFading(true);
                window.setTimeout(() => {
                  setSplashMode('none');
                  setSplashFading(false);
                }, 180);
              }
            : undefined
        }
        className={`fixed inset-0 z-[70] flex flex-col items-center justify-center bg-[#03050a] px-6 text-center transition-all duration-300 ${
          splashFading ? 'opacity-0 scale-[1.03] pointer-events-none' : 'opacity-100 scale-100'
        } ${!isLogout ? 'cursor-pointer' : ''}`}
      >
        {/* Ambient radial cyan glow */}
        <div
          aria-hidden="true"
          className="worshell-aura-pulse pointer-events-none absolute h-72 w-72 rounded-full bg-sky-500/20 blur-3xl"
        />

        {/* Animated emblem stage */}
        <div className="relative flex items-center justify-center">
          <span
            aria-hidden="true"
            className="worshell-ring-1 pointer-events-none absolute h-36 w-36 rounded-full border border-sky-400/35"
          />
          <span
            aria-hidden="true"
            className="worshell-ring-2 pointer-events-none absolute h-36 w-36 rounded-full border border-cyan-300/25"
          />
          <WorshellAnimatedMark className="relative h-28 w-28 sm:h-32 sm:w-32" />
        </div>

        <div
          className="worshell-reveal-up mt-5 space-y-1.5"
          style={{ animationDelay: '180ms' }}
        >
          <div className="flex items-baseline justify-center gap-2">
            <span className="text-xl font-bold tracking-tight text-white">Worshell</span>
            <span className="text-xs font-extrabold tracking-[0.22em] text-sky-400">CLOUD</span>
          </div>
          <p className="text-xs text-neutral-400">
            {isLogout
              ? 'Keluar dari akun Cloud dengan aman...'
              : 'Menyiapkan ruang kerja Cloud gereja Anda...'}
          </p>
        </div>
      </div>
    );
  };

  // Logged-in state: Full-Width Admin Dashboard (for Admin) or Cloud Workspace Dashboard
  if (user) {
    const authProvider =
      (user.app_metadata?.provider as string | undefined) === 'google' ? 'Google' : 'Email';

    const logoutConfirmDialog = logoutConfirmOpen ? (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="logout-confirm-title"
        onClick={() => setLogoutConfirmOpen(false)}
        className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#0d0d0d] p-6 shadow-2xl space-y-5"
        >
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-400">
              <LogOut className="h-5 w-5" />
            </div>
            <div className="space-y-1.5 min-w-0">
              <h2
                id="logout-confirm-title"
                className="text-base font-bold tracking-tight text-slate-950 dark:text-white"
              >
                {isAdmin ? 'Keluar dari Akun Admin?' : 'Keluar dari Akun Cloud?'}
              </h2>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-neutral-400">
                Anda yakin ingin keluar dari akun{' '}
                <span className="font-semibold text-slate-900 dark:text-neutral-200 break-all">
                  {user.email}
                </span>
                ?
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setLogoutConfirmOpen(false)}
              className="rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 hover:bg-slate-100 dark:hover:bg-neutral-800 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-neutral-200 transition cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                setShowCloudWorkspaceAsAdmin(false);
                void handleLogout();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 px-4 py-2 text-xs font-semibold text-white transition cursor-pointer disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LogOut className="h-3.5 w-3.5" />
              )}
              <span>Ya, Keluar</span>
            </button>
          </div>
        </div>
      </div>
    ) : null;

    if (isAdmin && !showCloudWorkspaceAsAdmin) {
      return (
        <>
          <AdminDashboardView
            adminEmail={user.email || 'admin@worshell.com'}
            onSwitchToCloudWorkspace={() => setShowCloudWorkspaceAsAdmin(true)}
            onOpenStudio={onClose}
            onOpenNewSong={onOpenNewSong}
            onRefreshCentral={onRefreshCentral}
            onRequestLogout={() => setLogoutConfirmOpen(true)}
          />
          {logoutConfirmDialog}
        </>
      );
    }

    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-slate-50 dark:bg-[#050505] text-slate-900 dark:text-neutral-100 overflow-hidden">
        {renderSplashOverlay()}
        {/* Top Navigation Bar */}
        <header className="shrink-0 h-14 border-b border-slate-200 dark:border-neutral-900 bg-white/95 dark:bg-[#080808]/95 backdrop-blur-md px-5 sm:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <WorshellLogo className="h-8 w-8 rounded-lg shadow-sm shadow-sky-500/20 shrink-0" />
            <div className="flex items-baseline gap-1.5 min-w-0">
              <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                Worshell
              </span>
              <span className="text-[10px] font-extrabold tracking-widest text-sky-600 dark:text-sky-400">
                CLOUD
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowCloudWorkspaceAsAdmin(false)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/35 bg-sky-500/10 hover:bg-sky-500/20 px-3 py-1.5 text-xs font-semibold text-sky-600 dark:text-sky-300 transition cursor-pointer"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Panel Admin</span>
              </button>
            )}
            <button
              type="button"
              disabled={syncStatus === 'syncing'}
              onClick={() => void onPushToCloud()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white transition cursor-pointer disabled:opacity-60"
            >
              {syncStatus === 'syncing' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              <span>Simpan ke Cloud</span>
            </button>
          </div>
        </header>

        {/* Scrollable Full-Width Workspace Body */}
        <main className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-8 py-5 sm:py-6">
          <div className="mx-auto w-full max-w-6xl space-y-5 text-xs">
            {/* Borderless Back Link below navbar */}
            <div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Kembali ke Studio"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Kembali</span>
              </button>
            </div>

            {/* Hero Workspace Banner */}
            <section className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-neutral-800/90 bg-white dark:bg-[#0b0b0b] p-5 sm:p-6 shadow-sm">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-sky-500/10 blur-3xl"
              />
              <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="relative h-14 w-14 shrink-0">
                    <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full border border-slate-300 dark:border-neutral-700 bg-slate-200 dark:bg-neutral-800 text-slate-500 dark:text-neutral-400">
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
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-950 dark:text-white truncate">
                        {churchLabel.trim() || 'Gereja Saya'}
                      </h1>
                      <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-neutral-800 bg-slate-100 dark:bg-neutral-900 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:text-neutral-400">
                        Login {authProvider}
                      </span>
                      {isAdmin && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[10px] font-semibold text-sky-600 dark:text-sky-400">
                          <ShieldCheck className="h-3 w-3" />
                          Admin Pusat
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-neutral-400">
                      <span className="truncate">{user.email}</span>
                      {syncStatus === 'syncing' && (
                        <>
                          <span className="text-slate-300 dark:text-neutral-700">•</span>
                          <span className="inline-flex items-center gap-1.5 text-sky-600 dark:text-sky-400 font-medium">
                            <Loader2 className="h-3 w-3 animate-spin" />
                            Menyinkronkan...
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Quick Action Toolbar */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={onOpenNewSong}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 hover:bg-slate-100 dark:hover:bg-neutral-800 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-neutral-200 transition cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5 text-sky-500" />
                    Tambah Lagu
                  </button>
                  <button
                    type="button"
                    onClick={onOpenImportModal}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 hover:bg-slate-100 dark:hover:bg-neutral-800 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-neutral-200 transition cursor-pointer"
                  >
                    <FileUp className="h-3.5 w-3.5 text-sky-500" />
                    Import File
                  </button>
                  <button
                    type="button"
                    disabled={syncStatus === 'syncing'}
                    onClick={() => void onPullFromCloud()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 hover:bg-slate-100 dark:hover:bg-neutral-800 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-neutral-200 transition cursor-pointer disabled:opacity-60"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Ambil dari Cloud
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setLogoutConfirmOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 dark:border-rose-500/35 bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/20 transition cursor-pointer"
                  >
                    {submitting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <LogOut className="h-3.5 w-3.5" />
                    )}
                    Keluar
                  </button>
                </div>
              </div>
            </section>

            {/* 4 Interactive Metric Cards */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              {(
                [
                  {
                    id: 'songs' as const,
                    label: 'Lagu Custom',
                    desc: 'Lirik tersimpan di akun Anda',
                    value: localStats.customSongs,
                    icon: Music,
                  },
                  {
                    id: 'schedule' as const,
                    label: 'Jadwal Ibadah',
                    desc: 'Urutan pujian siap tayang',
                    value: localStats.schedule,
                    icon: ListMusic,
                  },
                  {
                    id: 'announcements' as const,
                    label: 'Warta Jemaat',
                    desc: 'Slide pengumuman gereja',
                    value: localStats.announcements,
                    icon: Megaphone,
                  },
                  {
                    id: 'youtube' as const,
                    label: 'Video YouTube',
                    desc: 'Daftar putar proyektor',
                    value: localStats.youtube,
                    icon: Youtube,
                  },
                ] as const
              ).map((card) => {
                const Icon = card.icon;
                const active = dashboardTab === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => setDashboardTab(card.id)}
                    className={`group text-left rounded-xl border p-4 transition cursor-pointer ${
                      active
                        ? 'border-sky-500/60 bg-sky-500/[0.06] dark:bg-sky-500/[0.08]'
                        : 'border-slate-200 dark:border-neutral-800/90 bg-white dark:bg-[#0b0b0b] hover:border-slate-300 dark:hover:border-neutral-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-neutral-300">
                        {card.label}
                      </span>
                      <div
                        className={`flex h-7 w-7 items-center justify-center rounded-lg border ${
                          active
                            ? 'border-sky-500/30 bg-sky-500/15 text-sky-600 dark:text-sky-400'
                            : 'border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-500 dark:text-neutral-400'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </div>
                    </div>
                    <p className="mt-2.5 text-2xl font-bold tracking-tight text-slate-950 dark:text-white font-mono">
                      {card.value}
                    </p>
                    <p className="mt-0.5 text-[10.5px] text-slate-500 dark:text-neutral-500 truncate">
                      {card.desc}
                    </p>
                  </button>
                );
              })}
            </section>

            {/* Main 2-Column Bento Content */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* LEFT 8 COLS: Live Cloud Data Explorer */}
              <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-neutral-800/90 bg-white dark:bg-[#0b0b0b] overflow-hidden flex flex-col">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-neutral-800/90 px-4 py-3 bg-slate-50/70 dark:bg-[#0f0f0f]">
                  <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 dark:bg-neutral-900 p-1">
                    {(
                      [
                        { id: 'songs' as const, label: `Lagu (${localStats.customSongs})` },
                        { id: 'schedule' as const, label: `Jadwal (${localStats.schedule})` },
                        { id: 'announcements' as const, label: `Warta (${localStats.announcements})` },
                        { id: 'youtube' as const, label: `YouTube (${localStats.youtube})` },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setDashboardTab(t.id)}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                          dashboardTab === t.id
                            ? 'bg-white dark:bg-neutral-800 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-neutral-200'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  {dashboardTab === 'songs' && (
                    <div className="relative w-full sm:w-56">
                      <Search className="h-3.5 w-3.5 text-slate-400 dark:text-neutral-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={dashboardSearch}
                        onChange={(e) => setDashboardSearch(e.target.value)}
                        placeholder="Cari lagu tersimpan..."
                        className="w-full rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 pl-8 pr-3 py-1.5 text-[11px] text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-neutral-600 focus:border-sky-500 focus:outline-none"
                      />
                    </div>
                  )}
                </div>

                {/* Explorer Body */}
                <div className="min-h-[320px] max-h-[420px] overflow-y-auto divide-y divide-slate-100 dark:divide-neutral-900">
                  {dashboardTab === 'songs' && (
                    filteredCustomSongs.length > 0 ? (
                      filteredCustomSongs.map((song) => (
                        <div
                          key={song.id}
                          className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-neutral-900/50 transition"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-sky-600 dark:text-sky-400">
                              <Music className="h-3.5 w-3.5" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                {song.title}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-neutral-400 truncate">
                                {song.artist || 'Pujian Rohani'} • {song.category || 'Pujian'}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onOpenSongInStudio(song)}
                            className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:border-sky-500 hover:text-sky-600 dark:hover:text-sky-400 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-neutral-300 transition cursor-pointer"
                          >
                            <span>Buka</span>
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                        </div>
                      ))
                    ) : (
                      <div className="flex flex-col items-center justify-center text-center py-14 px-6 space-y-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-slate-400">
                          <Music className="h-5 w-5" />
                        </div>
                        <div className="space-y-1">
                          <p className="text-xs font-semibold text-slate-900 dark:text-white">
                            {dashboardSearch
                              ? 'Tidak ada lagu yang cocok dengan pencarian'
                              : 'Belum ada lagu custom di akun ini'}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                            Tambah lagu baru atau impor dari file gereja Anda agar otomatis tersimpan di Cloud.
                          </p>
                        </div>
                        {!dashboardSearch && (
                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={onOpenNewSong}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white transition cursor-pointer"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              Tambah Lagu
                            </button>
                            <button
                              type="button"
                              onClick={onOpenImportModal}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-neutral-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                            >
                              <FileUp className="h-3.5 w-3.5" />
                              Import File
                            </button>
                          </div>
                        )}
                      </div>
                    )
                  )}

                  {dashboardTab === 'schedule' && (
                    scheduleSongs.length > 0 ? (
                      scheduleSongs.map((song, idx) => (
                        <div
                          key={`${song.id}-${idx}`}
                          className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-neutral-900/50 transition"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 font-mono text-[11px] font-bold text-sky-600 dark:text-sky-400">
                              {idx + 1}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                {song.title}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-neutral-400 truncate">
                                {song.artist}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onOpenSongInStudio(song)}
                            className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:border-sky-500 hover:text-sky-600 dark:hover:text-sky-400 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-neutral-300 transition cursor-pointer"
                          >
                            <span>Buka</span>
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                        </div>
                      ))
                    ) : (
                      <div className="flex flex-col items-center justify-center text-center py-14 px-6 space-y-2">
                        <ListMusic className="h-6 w-6 text-slate-400 dark:text-neutral-600" />
                        <p className="text-xs font-semibold text-slate-900 dark:text-white">
                          Jadwal ibadah masih kosong
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-neutral-400 max-w-xs">
                          Klik tombol <strong>+ Jadwal</strong> di halaman studio untuk menyusun urutan lagu ibadah Minggu — otomatis tersinkron ke Cloud.
                        </p>
                      </div>
                    )
                  )}

                  {dashboardTab === 'announcements' && (
                    announcements.length > 0 ? (
                      announcements.map((ann) => (
                        <div
                          key={ann.id}
                          className="flex items-start justify-between gap-3 px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-neutral-900/50 transition"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 text-sky-600 dark:text-sky-400">
                              <Megaphone className="h-3.5 w-3.5" />
                            </div>
                            <div className="min-w-0 space-y-0.5">
                              <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                {ann.title}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-neutral-400 line-clamp-2 leading-relaxed">
                                {ann.body}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={onOpenAnnouncementsInStudio}
                            className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:border-sky-500 hover:text-sky-600 dark:hover:text-sky-400 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-neutral-300 transition cursor-pointer"
                          >
                            <span>Edit</span>
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                        </div>
                      ))
                    ) : (
                      <div className="flex flex-col items-center justify-center text-center py-14 px-6 space-y-2">
                        <Megaphone className="h-6 w-6 text-slate-400 dark:text-neutral-600" />
                        <p className="text-xs font-semibold text-slate-900 dark:text-white">
                          Belum ada warta jemaat
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                          Buat pengumuman atau info persembahan di tab Pengumuman pada studio.
                        </p>
                      </div>
                    )
                  )}

                  {dashboardTab === 'youtube' && (
                    youtubeItems.length > 0 ? (
                      youtubeItems.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-neutral-900/50 transition"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={`https://i.ytimg.com/vi/${item.videoId}/mqdefault.jpg`}
                              alt={item.title}
                              className="h-10 w-16 rounded-md object-cover border border-slate-200 dark:border-neutral-800 shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                {item.title}
                              </p>
                              <p className="text-[10.5px] font-mono text-slate-500 dark:text-neutral-500 truncate">
                                youtube.com/watch?v={item.videoId}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onOpenYouTubeInStudio(item)}
                            className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:border-sky-500 hover:text-sky-600 dark:hover:text-sky-400 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-neutral-300 transition cursor-pointer"
                          >
                            <span>Putar</span>
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                        </div>
                      ))
                    ) : (
                      <div className="flex flex-col items-center justify-center text-center py-14 px-6 space-y-2">
                        <Youtube className="h-6 w-6 text-slate-400 dark:text-neutral-600" />
                        <p className="text-xs font-semibold text-slate-900 dark:text-white">
                          Belum ada video YouTube tersimpan
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                          Cari &amp; simpan video ibadah di tab Media → YouTube pada studio.
                        </p>
                      </div>
                    )
                  )}
                </div>
              </div>

              {/* RIGHT 4 COLS: Workspace Settings, Central Library & Desktop Info */}
              <div className="lg:col-span-4 space-y-4">
                {/* Workspace Name Card */}
                <div className="rounded-2xl border border-slate-200 dark:border-neutral-800/90 bg-white dark:bg-[#0b0b0b] p-4 space-y-3">
                  <div className="space-y-0.5">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      Identitas Workspace Gereja
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                      Nama ini tampil di tombol Cloud dan ikut tersinkron di semua komputer gereja.
                    </p>
                  </div>
                  <input
                    type="text"
                    value={churchLabel}
                    onChange={(e) => onChurchLabelChange(e.target.value)}
                    placeholder="Contoh: GPdI / GBI / HKBP Multimedia"
                    className="w-full rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
                  />
                </div>

                {/* Central Song Catalog Card */}
                <div className="rounded-2xl border border-slate-200 dark:border-neutral-800/90 bg-white dark:bg-[#0b0b0b] p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">
                        Katalog Lagu Pusat
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                        {centralSongCount} lagu cloud tersedia untuk semua gereja
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onRefreshCentral()}
                      className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Muat Ulang
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-neutral-400 leading-relaxed">
                    {isAdmin
                      ? 'Sebagai Admin Pusat, klik tombol "Terbitkan ke Pusat" di halaman lirik lagu untuk membagikan lagu ke seluruh pengguna Worshell.'
                      : 'Lagu baru yang diterbitkan ke Katalog Pusat otomatis muncul di perpustakaan lagu Anda.'}
                  </p>
                </div>

                {/* Security & Desktop Companion Card */}
                <div className="rounded-2xl border border-slate-200 dark:border-neutral-800/90 bg-white dark:bg-[#0b0b0b] p-4 space-y-3">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    Keamanan &amp; Perangkat
                  </p>
                  <div className="space-y-2 text-[11px] text-slate-600 dark:text-neutral-400">
                    <div className="flex items-center gap-2">
                      <Lock className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                      <span>Data terisolasi per akun (tidak terlihat akun lain)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <WifiOff className="h-3.5 w-3.5 text-sky-500 shrink-0" />
                      <span>Mode Offline-First aktif — aman saat internet mati</span>
                    </div>
                  </div>
                  <a
                    href="https://github.com/yoelsiahaan551/worshipFlow/releases/latest/download/Worshell-Setup-1.0.0.exe"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900 hover:border-sky-500 hover:text-sky-600 dark:hover:text-sky-400 py-2 px-3 text-[11.5px] font-semibold text-slate-800 dark:text-neutral-200 transition"
                  >
                    <Monitor className="h-3.5 w-3.5 text-sky-500" />
                    <span>Unduh Worshell Desktop (.exe)</span>
                  </a>
                </div>
              </div>
            </section>
          </div>
        </main>

        {/* Logout Confirmation Dialog */}
        {logoutConfirmDialog}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col lg:flex-row bg-slate-50 dark:bg-black text-slate-900 dark:text-neutral-100 overflow-hidden">
      {renderSplashOverlay()}

      {/* LEFT BRAND PANEL (Desktop Split-Screen) */}
      <aside className="relative hidden lg:flex lg:w-[50%] xl:w-[52%] shrink-0 flex-col justify-between border-r border-slate-200 dark:border-neutral-900 bg-white dark:bg-[#050505] p-10 xl:p-14 overflow-hidden">
        {/* Subtle static ambient cyan/blue glows */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -left-28 h-96 w-96 rounded-full bg-sky-500/14 dark:bg-sky-500/12 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -right-24 h-80 w-80 rounded-full bg-blue-600/10 dark:bg-cyan-500/8 blur-3xl"
        />

        {/* Top-Left Back Link (Borderless) & Brand Mark */}
        <div className="relative space-y-6">
          <button
            type="button"
            onClick={onBack ?? onClose}
            aria-label={onBack ? 'Kembali ke Halaman Depan' : 'Kembali ke Studio'}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Kembali</span>
          </button>

          <div className="flex items-center gap-3">
            <WorshellLogo className="h-10 w-10 rounded-xl shadow-md shadow-sky-500/20" />
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                Worshell
              </span>
              <span className="text-[11px] font-extrabold tracking-widest text-sky-600 dark:text-sky-400">
                MULTIMEDIA
              </span>
            </div>
          </div>
        </div>

        {/* Center Hero Copy & Capabilities */}
        <div className="relative space-y-8 my-auto py-8 max-w-lg">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/25 bg-sky-500/10 px-3 py-1 text-[11px] font-semibold text-sky-700 dark:text-sky-300">
              <Cloud className="h-3.5 w-3.5" />
              <span>Worshell Cloud</span>
            </div>
            <h1 className="text-3xl xl:text-[34px] font-bold tracking-tight leading-tight text-slate-950 dark:text-white">
              Satu Akun untuk Seluruh Tim Multimedia Gereja.
            </h1>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-neutral-400">
              Siapkan lirik lagu, susun jadwal ibadah, dan atur warta dari rumah — semua langsung
              siap tayang saat komputer gereja dinyalakan.
            </p>
          </div>

          <div className="space-y-4 border-t border-slate-200/80 dark:border-neutral-900 pt-6">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900/80 text-sky-600 dark:text-sky-400">
                <Cloud className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                  Sinkron Otomatis Antar Perangkat
                </p>
                <p className="text-[11.5px] text-slate-500 dark:text-neutral-400 mt-0.5 leading-relaxed">
                  Lagu custom, jadwal ibadah, pengumuman, daftar YouTube, dan pengaturan font ikut
                  tersimpan di akun gereja Anda.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900/80 text-sky-600 dark:text-sky-400">
                <WifiOff className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                  100% Tetap Jalan Saat Offline
                </p>
                <p className="text-[11.5px] text-slate-500 dark:text-neutral-400 mt-0.5 leading-relaxed">
                  Ibadah tidak pernah terganggu jika internet gereja putus — data otomatis sinkron
                  kembali saat terhubung.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900/80 text-sky-600 dark:text-sky-400">
                <FileUp className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                  Pindah Mudah &amp; Privasi Terjaga
                </p>
                <p className="text-[11.5px] text-slate-500 dark:text-neutral-400 mt-0.5 leading-relaxed">
                  Impor ratusan lagu dari EasyWorship, OpenLyrics, atau teks biasa — setiap akun
                  gereja terpisah &amp; aman.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Credit */}
        <div className="relative flex items-center justify-between text-[11px] text-slate-400 dark:text-neutral-500">
          <span>Worshell Multimedia v1.0.0</span>
          <span>Dibuat oleh Yoel Siahaan</span>
        </div>
      </aside>

      {/* RIGHT CONTENT PANEL (Full-Page Form) */}
      <main className="flex-1 min-h-0 flex flex-col overflow-y-auto bg-slate-50 dark:bg-black">
        {/* Mobile Top Navigation Bar (Borderless Back on Left, Brand on Right) */}
        <div className="shrink-0 flex lg:hidden items-center justify-between gap-3 px-5 sm:px-8 py-4 border-b border-slate-200/80 dark:border-neutral-900">
          <button
            type="button"
            onClick={onBack ?? onClose}
            aria-label={onBack ? 'Kembali ke Halaman Depan' : 'Kembali ke Studio'}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Kembali</span>
          </button>

          <div className="flex items-center gap-2">
            <WorshellLogo className="h-7 w-7 rounded-lg shadow-sm shadow-sky-500/20" />
            <span className="text-sm font-bold text-slate-900 dark:text-white">
              Worshell{' '}
              <span className="text-[10px] font-extrabold tracking-wider text-sky-600 dark:text-sky-400">
                CLOUD
              </span>
            </span>
          </div>
        </div>

        {/* Centered Main Form Container (Fits cleanly in 1 viewport without scrolling on desktop) */}
        <div className="flex-1 flex items-center justify-center px-6 sm:px-10 lg:px-12 xl:px-16 py-4 sm:py-6">
          <div className="w-full max-w-[520px] space-y-4 text-xs">
          {otpStep ? (
            <div key="otp" className="space-y-6">
              <div className="space-y-2">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-sky-500/25 bg-sky-500/10 text-sky-600 dark:text-sky-400 mb-1">
                  <MailCheck className="h-5 w-5" />
                </div>
                <h2 className="text-2xl sm:text-[26px] font-bold tracking-tight text-slate-950 dark:text-white">
                  Verifikasi Kode OTP Email
                </h2>
                <p className="text-[13px] text-slate-600 dark:text-neutral-400 leading-relaxed">
                  Masukkan kode OTP 6 digit yang dikirim ke{' '}
                  <strong className="text-slate-900 dark:text-neutral-200 break-all">
                    {pendingEmail}
                  </strong>{' '}
                  untuk menyelesaikan pembuatan akun.
                </p>
              </div>

              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-slate-500 dark:text-neutral-400">
                    Kode OTP (6 Digit)
                  </label>
                  <div
                    role="group"
                    aria-label="Kode OTP 6 Digit"
                    className="grid grid-cols-6 gap-2 sm:gap-2.5"
                  >
                    {Array.from({ length: 6 }, (_, idx) => {
                      const digit = otpCode[idx] || '';
                      return (
                        <input
                          key={idx}
                          ref={(el) => {
                            otpInputRefs.current[idx] = el;
                          }}
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                          aria-label={`Digit OTP ${idx + 1}`}
                          maxLength={6}
                          value={digit}
                          onFocus={(e) => e.currentTarget.select()}
                          onChange={(e) => {
                            const raw = e.target.value.replace(/\D/g, '');
                            if (!raw) {
                              const chars = Array.from({ length: 6 }, (__, i) => otpCode[i] || '');
                              chars[idx] = '';
                              setOtpCode(chars.join('').slice(0, 6));
                              return;
                            }
                            if (raw.length > 1) {
                              const chars = Array.from({ length: 6 }, (__, i) => otpCode[i] || '');
                              for (let k = 0; k < raw.length && idx + k < 6; k++) {
                                chars[idx + k] = raw[k];
                              }
                              const nextCode = chars.join('').slice(0, 6);
                              setOtpCode(nextCode);
                              const focusIdx = Math.min(5, idx + raw.length);
                              otpInputRefs.current[focusIdx]?.focus();
                              return;
                            }
                            const chars = Array.from({ length: 6 }, (__, i) => otpCode[i] || '');
                            chars[idx] = raw;
                            setOtpCode(chars.join('').slice(0, 6));
                            if (idx < 5) {
                              otpInputRefs.current[idx + 1]?.focus();
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Backspace') {
                              if (digit) {
                                e.preventDefault();
                                const chars = Array.from({ length: 6 }, (__, i) => otpCode[i] || '');
                                chars[idx] = '';
                                setOtpCode(chars.join('').slice(0, 6));
                              } else if (idx > 0) {
                                e.preventDefault();
                                const chars = Array.from({ length: 6 }, (__, i) => otpCode[i] || '');
                                chars[idx - 1] = '';
                                setOtpCode(chars.join('').slice(0, 6));
                                otpInputRefs.current[idx - 1]?.focus();
                              }
                            } else if (e.key === 'ArrowLeft' && idx > 0) {
                              e.preventDefault();
                              otpInputRefs.current[idx - 1]?.focus();
                            } else if (e.key === 'ArrowRight' && idx < 5) {
                              e.preventDefault();
                              otpInputRefs.current[idx + 1]?.focus();
                            }
                          }}
                          onPaste={(e) => {
                            e.preventDefault();
                            const pasted = e.clipboardData
                              .getData('text')
                              .replace(/\D/g, '')
                              .slice(0, 6);
                            if (!pasted) return;
                            setOtpCode(pasted);
                            otpInputRefs.current[Math.min(5, pasted.length - 1)]?.focus();
                          }}
                          placeholder="·"
                          className={`h-13 sm:h-14 w-full rounded-xl border bg-white dark:bg-[#0d0d0d] text-center font-mono text-xl sm:text-2xl font-bold text-slate-900 dark:text-white placeholder-slate-300 dark:placeholder-neutral-700 transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/25 focus:outline-none ${
                            digit
                              ? 'border-sky-500/70 dark:border-sky-500/60'
                              : 'border-slate-200 dark:border-neutral-800'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>

                {errorMsg && (
                  <p className="rounded-lg border border-rose-300 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
                    {errorMsg}
                  </p>
                )}

                {infoMsg && (
                  <p className="rounded-lg border border-emerald-300 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
                    {infoMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting || otpCode.length < 6}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-sky-600 hover:bg-sky-500 py-3 px-4 text-[13px] font-semibold text-white transition cursor-pointer disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  Verifikasi &amp; Buat Akun
                </button>
              </form>

              <div className="flex items-center justify-between gap-2 border-t border-slate-200 dark:border-neutral-800/80 pt-4 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setOtpStep(false);
                    setOtpCode('');
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  className="inline-flex items-center gap-1 font-medium text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Ganti Email
                </button>
                <button
                  type="button"
                  disabled={submitting || resendCooldown > 0}
                  onClick={() => void handleResendOtp()}
                  className="font-semibold text-sky-600 dark:text-sky-400 hover:underline disabled:opacity-50 disabled:no-underline cursor-pointer"
                >
                  {resendCooldown > 0 ? `Kirim Ulang (${resendCooldown}d)` : 'Kirim Ulang Kode'}
                </button>
              </div>
            </div>
          ) : (
            <div key={authMode} className="space-y-4">
              {justLoggedOut && (
                <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-2.5 text-xs text-sky-900 dark:text-sky-200 space-y-0.5">
                  <p className="font-semibold text-sky-800 dark:text-sky-300">
                    Anda telah keluar dari akun Cloud.
                  </p>
                  <p className="text-[11.5px] text-sky-700/90 dark:text-sky-200/80 leading-relaxed">
                    Masuk ke akun lain, atau pilih{' '}
                    <strong className="font-semibold">Tetap Gunakan Tanpa Akun</strong> di bawah
                    — semua data lokal Anda tetap aman.
                  </p>
                </div>
              )}

              <div className="space-y-1">
                <h2 className="text-2xl sm:text-[25px] font-bold tracking-tight text-slate-950 dark:text-white">
                  {authMode === 'signup' ? 'Buat Akun Gereja' : 'Masuk ke Worshell Cloud'}
                </h2>
                <p className="text-[12.5px] text-slate-500 dark:text-neutral-400 leading-relaxed">
                  {authMode === 'signup'
                    ? 'Aktifkan sinkronisasi cloud gratis untuk tim multimedia gereja Anda.'
                    : 'Sinkronkan lagu, jadwal ibadah, warta, & YouTube di semua perangkat.'}
                </p>
              </div>

              {/* Auth Mode Switcher */}
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 dark:bg-neutral-900 p-1 border border-slate-200/80 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setConfirmPassword('');
                    setShowPassword(false);
                    setShowConfirmPassword(false);
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  className={`rounded-md py-1.5 text-xs font-semibold transition cursor-pointer ${
                    authMode === 'login'
                      ? 'bg-white dark:bg-neutral-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-neutral-200'
                  }`}
                >
                  Masuk
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signup');
                    setConfirmPassword('');
                    setShowPassword(false);
                    setShowConfirmPassword(false);
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  className={`rounded-md py-1.5 text-xs font-semibold transition cursor-pointer ${
                    authMode === 'signup'
                      ? 'bg-white dark:bg-neutral-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-neutral-200'
                  }`}
                >
                  Daftar Akun Gereja
                </button>
              </div>

              <form onSubmit={handleAuthSubmit} className="space-y-3">
                {authMode === 'signup' && (
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-slate-500 dark:text-neutral-400">
                      Nama Gereja / Tim Multimedia
                    </label>
                    <input
                      type="text"
                      value={signupChurch}
                      onChange={(e) => setSignupChurch(e.target.value)}
                      placeholder="Contoh: GPdI / GBI / HKBP Multimedia"
                      className="w-full rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#0d0d0d] px-3.5 py-2.5 text-[13px] text-slate-900 dark:text-neutral-100 placeholder-slate-400 dark:placeholder-neutral-600 focus:border-sky-500 focus:outline-none"
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-500 dark:text-neutral-400">
                    Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="multimedia@gereja.org"
                    className="w-full rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#0d0d0d] px-3.5 py-2.5 text-[13px] text-slate-900 dark:text-neutral-100 placeholder-slate-400 dark:placeholder-neutral-600 focus:border-sky-500 focus:outline-none"
                  />
                </div>

                <div
                  className={
                    authMode === 'signup'
                      ? 'grid grid-cols-1 sm:grid-cols-2 gap-3'
                      : 'space-y-1'
                  }
                >
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-slate-500 dark:text-neutral-400">
                      Kata Sandi
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="w-full rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#0d0d0d] pl-3.5 pr-9 py-2.5 text-[13px] text-slate-900 dark:text-neutral-100 placeholder-slate-400 dark:placeholder-neutral-600 focus:border-sky-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                        title={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-neutral-400 hover:text-slate-700 dark:hover:text-white transition cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {authMode === 'signup' && (
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-slate-500 dark:text-neutral-400">
                        Ulangi Kata Sandi
                      </label>
                      <div className="relative">
                        <input
                          type={showConfirmPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Ketik ulang kata sandi"
                          className={`w-full rounded-lg border bg-white dark:bg-[#0d0d0d] pl-3.5 pr-9 py-2.5 text-[13px] text-slate-900 dark:text-neutral-100 placeholder-slate-400 dark:placeholder-neutral-600 focus:outline-none ${
                            confirmPassword.length > 0 && confirmPassword !== password
                              ? 'border-rose-500 focus:border-rose-500'
                              : confirmPassword.length > 0 && confirmPassword === password
                              ? 'border-emerald-500/70 focus:border-emerald-500'
                              : 'border-slate-200 dark:border-neutral-800 focus:border-sky-500'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword((prev) => !prev)}
                          aria-label={
                            showConfirmPassword
                              ? 'Sembunyikan konfirmasi kata sandi'
                              : 'Lihat konfirmasi kata sandi'
                          }
                          title={
                            showConfirmPassword
                              ? 'Sembunyikan konfirmasi kata sandi'
                              : 'Lihat konfirmasi kata sandi'
                          }
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-neutral-400 hover:text-slate-700 dark:hover:text-white transition cursor-pointer"
                        >
                          {showConfirmPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                      {confirmPassword.length > 0 && (
                        <p
                          className={`text-[11px] font-medium ${
                            confirmPassword === password
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {confirmPassword === password
                            ? 'Kata sandi cocok'
                            : 'Kata sandi belum sama'}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {errorMsg && (
                  <div className="rounded-lg border border-rose-300 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-3.5 py-2 text-xs text-rose-700 dark:text-rose-300 space-y-1">
                    <p>{errorMsg}</p>
                    {unconfirmedLoginEmail && (
                      <button
                        type="button"
                        onClick={() => {
                          setPendingEmail(unconfirmedLoginEmail);
                          setOtpStep(true);
                          setOtpCode('');
                          setErrorMsg('');
                          setInfoMsg(
                            'Masukkan kode OTP dari email Anda, atau klik Kirim Ulang Kode.'
                          );
                        }}
                        className="inline-flex items-center gap-1 font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                      >
                        Masukkan Kode OTP Verifikasi
                      </button>
                    )}
                  </div>
                )}

                {infoMsg && (
                  <p className="rounded-lg border border-emerald-300 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-700 dark:text-emerald-300">
                    {infoMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-sky-600 hover:bg-sky-500 py-2.5 px-4 text-[13px] font-semibold text-white transition cursor-pointer disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {authMode === 'signup' ? 'Daftar & Aktifkan Cloud Sync' : 'Masuk ke Cloud'}
                </button>
              </form>

              <div className="relative flex items-center">
                <div className="flex-grow border-t border-slate-200 dark:border-neutral-800" />
                <span className="mx-3 shrink-0 text-[11px] text-slate-400 dark:text-neutral-500">
                  atau lanjutkan dengan
                </span>
                <div className="flex-grow border-t border-slate-200 dark:border-neutral-800" />
              </div>

              {/* Google One-Click Sign-In & Continue Without Account */}
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={googleLoading || submitting}
                  onClick={() => void handleGoogleLogin()}
                  className="w-full inline-flex items-center justify-center gap-2.5 rounded-lg border border-slate-300 dark:border-neutral-800 bg-white dark:bg-[#0d0d0d] hover:bg-slate-50 dark:hover:bg-neutral-900 py-2.5 px-4 text-[13px] font-semibold text-slate-800 dark:text-white transition cursor-pointer disabled:opacity-60"
                >
                  {googleLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin text-sky-500" />
                  ) : (
                    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                      />
                    </svg>
                  )}
                  <span>Lanjutkan dengan Google</span>
                </button>

                {/* Continue Without Account — only shown when arriving from Landing Page, not when already inside Studio */}
                {Boolean(onBack) && (
                  <button
                    type="button"
                    onClick={() => setGuestConfirmOpen(true)}
                    className={`w-full inline-flex items-center justify-center gap-2 rounded-lg border py-2.5 px-4 text-xs font-semibold transition cursor-pointer ${
                      justLoggedOut
                        ? 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300 hover:bg-sky-500/15'
                        : 'border-slate-200 dark:border-neutral-800/80 bg-transparent text-slate-600 dark:text-neutral-400 hover:bg-slate-100 dark:hover:bg-neutral-900 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Monitor className="h-3.5 w-3.5" />
                    <span>
                      {justLoggedOut
                        ? 'Tetap Gunakan Tanpa Akun'
                        : 'Masuk Tanpa Akun (Tanpa Cloud)'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          )}
          </div>
        </div>
      </main>

      {guestConfirmOpen && (
        <GuestEntryConfirmModal
          lang="id"
          onClose={() => setGuestConfirmOpen(false)}
          onConfirm={() => {
            setGuestConfirmOpen(false);
            onClose();
          }}
        />
      )}
    </div>
  );
};
