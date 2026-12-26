'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Cloud,
  Download,
  Eye,
  EyeOff,
  FileUp,
  Loader2,
  LogOut,
  MailCheck,
  RefreshCw,
  ShieldCheck,
  Upload,
  WifiOff,
} from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { getSupabaseClient } from '@/lib/supabaseCloud';
import { WorshellLogo } from '@/components/WorshellLogo';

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
  onPushToCloud: () => Promise<void>;
  onPullFromCloud: () => Promise<void>;
  onRefreshCentral: () => Promise<void>;
  onSignedIn: (user: User) => Promise<void>;
  onSignedOut: () => void;
  onClose: () => void;
}

export const CloudSyncModal: React.FC<CloudSyncModalProps> = ({
  user,
  isAdmin,
  churchLabel,
  onChurchLabelChange,
  syncStatus,
  lastSyncedAt,
  centralSongCount,
  localStats,
  onPushToCloud,
  onPullFromCloud,
  onRefreshCentral,
  onSignedIn,
  onSignedOut,
  onClose,
}) => {
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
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
  const [resendCooldown, setResendCooldown] = useState(0);
  const [unconfirmedLoginEmail, setUnconfirmedLoginEmail] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);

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
    setSubmitting(true);
    try {
      const supabase = getSupabaseClient();
      await supabase.auth.signOut();
      onSignedOut();
    } finally {
      setSubmitting(false);
    }
  };

  // Logged-in state: Clean Full-Page Account & Sync Settings (no login/marketing split sidebar)
  if (user) {
    const emailInitial = (user.email || 'W').charAt(0).toUpperCase();
    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-slate-50 dark:bg-black text-slate-900 dark:text-neutral-100 overflow-hidden">
        {/* Top Bar */}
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

          <button
            type="button"
            onClick={onClose}
            aria-label="Kembali ke Studio"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-900 transition cursor-pointer shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Kembali ke Studio</span>
          </button>
        </header>

        {/* Scrollable Account Settings Body */}
        <main className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-8 py-8">
          <div className="mx-auto w-full max-w-2xl space-y-6 text-xs">
            {/* Account Profile Header */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-sky-500/30 bg-sky-500/10 text-base font-bold text-sky-600 dark:text-sky-400">
                  {emailInitial}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-lg font-bold tracking-tight text-slate-950 dark:text-white truncate">
                      {churchLabel.trim() || 'Gereja Saya'}
                    </h1>
                    {isAdmin && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[10px] font-semibold text-sky-600 dark:text-sky-400 shrink-0">
                        <ShieldCheck className="h-3 w-3" />
                        Admin Pusat
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
                    <span className="truncate">{user.email}</span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      {syncStatus === 'syncing'
                        ? 'Menyinkronkan...'
                        : syncStatus === 'error'
                        ? 'Mode offline'
                        : lastSyncedAt
                        ? `Tersinkronisasi ${new Date(lastSyncedAt).toLocaleTimeString('id-ID', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}`
                        : 'Terhubung'}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleLogout()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 dark:border-rose-500/35 bg-rose-50 dark:bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/20 transition cursor-pointer shrink-0"
              >
                {submitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <LogOut className="h-3.5 w-3.5" />
                )}
                Keluar
              </button>
            </div>

            {/* Stats Overview */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Lagu Custom', value: localStats.customSongs },
                { label: 'Jadwal Ibadah', value: localStats.schedule },
                { label: 'Warta Jemaat', value: localStats.announcements },
                { label: 'Video YouTube', value: localStats.youtube },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl border border-slate-200 dark:border-neutral-800/90 bg-white dark:bg-[#0a0a0a] px-4 py-3.5"
                >
                  <p className="text-[11px] font-medium text-slate-500 dark:text-neutral-400">
                    {stat.label}
                  </p>
                  <p className="mt-1 text-2xl font-bold tracking-tight text-slate-950 dark:text-white font-mono">
                    {stat.value}
                  </p>
                </div>
              ))}
            </div>

            {/* Settings Card */}
            <div className="rounded-2xl border border-slate-200 dark:border-neutral-800/90 bg-white dark:bg-[#0a0a0a] divide-y divide-slate-200 dark:divide-neutral-800/90 overflow-hidden">
              {/* Row 1: Workspace Name */}
              <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5 max-w-xs">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    Nama Gereja / Workspace
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                    Ditampilkan di tombol Cloud pada komputer operator Anda.
                  </p>
                </div>
                <input
                  type="text"
                  value={churchLabel}
                  onChange={(e) => onChurchLabelChange(e.target.value)}
                  placeholder="Gereja Saya"
                  className="w-full sm:w-64 rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
                />
              </div>

              {/* Row 2: Manual Cloud Sync */}
              <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5 max-w-xs">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    Sinkronisasi Data Cloud
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                    Perubahan otomatis tersimpan dalam beberapa detik, atau sinkronkan manual di sini.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={syncStatus === 'syncing'}
                    onClick={() => void onPushToCloud()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 py-2 px-3.5 text-xs font-semibold text-white transition cursor-pointer disabled:opacity-60"
                  >
                    {syncStatus === 'syncing' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    Simpan ke Cloud
                  </button>
                  <button
                    type="button"
                    disabled={syncStatus === 'syncing'}
                    onClick={() => void onPullFromCloud()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 hover:bg-slate-100 dark:hover:bg-neutral-800 py-2 px-3.5 text-xs font-semibold text-slate-700 dark:text-neutral-200 transition cursor-pointer disabled:opacity-60"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Ambil dari Cloud
                  </button>
                </div>
              </div>

              {/* Row 3: Central Song Catalog */}
              <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5 max-w-sm">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    Katalog Lagu Pusat ({centralSongCount} lagu)
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                    {isAdmin
                      ? 'Sebagai Admin, Anda bisa klik "Terbitkan ke Pusat" di halaman lagu untuk membagikan lagu ke semua pengguna.'
                      : 'Lagu terbaru dari pusat otomatis masuk ke daftar lagu Anda.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void onRefreshCentral()}
                  className="inline-flex items-center gap-1.5 self-start sm:self-center shrink-0 rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Muat Ulang
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col lg:flex-row bg-slate-50 dark:bg-black text-slate-900 dark:text-neutral-100 overflow-hidden">
      {/* LEFT BRAND PANEL (Desktop Split-Screen) */}
      <aside className="relative hidden lg:flex lg:w-[46%] xl:w-[44%] shrink-0 flex-col justify-between border-r border-slate-200 dark:border-neutral-900 bg-white dark:bg-[#050505] p-10 xl:p-14 overflow-hidden">
        {/* Subtle refined top-left radial glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -left-28 h-96 w-96 rounded-full bg-sky-500/12 dark:bg-sky-500/10 blur-3xl"
        />

        {/* Top Brand Mark */}
        <div className="relative flex items-center gap-3">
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

        {/* Center Hero Copy & Capabilities */}
        <div className="relative space-y-8 my-auto py-8 max-w-md">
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

      {/* RIGHT CONTENT PANEL (Full-Page Form / Account Dashboard) */}
      <main className="flex-1 min-h-0 flex flex-col overflow-y-auto bg-slate-50 dark:bg-black">
        {/* Top Navigation Bar */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-5 sm:px-8 py-4 border-b border-slate-200/80 dark:border-neutral-900 lg:border-b-0">
          <div className="flex items-center gap-2.5 lg:invisible">
            <WorshellLogo className="h-8 w-8 rounded-lg shadow-sm shadow-sky-500/20" />
            <span className="text-sm font-bold text-slate-900 dark:text-white">
              Worshell{' '}
              <span className="text-[10px] font-extrabold tracking-wider text-sky-600 dark:text-sky-400">
                CLOUD
              </span>
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Kembali ke Studio"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-900 transition cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Kembali ke Studio</span>
          </button>
        </div>

        {/* Centered Main Form / Dashboard Container */}
        <div className="flex-1 flex items-center justify-center px-5 sm:px-8 py-6 sm:py-10">
          <div className="w-full max-w-md space-y-5 text-xs">
          {otpStep ? (
            <div className="space-y-5 rounded-2xl border border-slate-200 dark:border-neutral-800/90 bg-white dark:bg-[#0a0a0a] p-6 sm:p-7 shadow-xl">
              <div className="space-y-1.5">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-sky-500/25 bg-sky-500/10 text-sky-600 dark:text-sky-400 mb-1">
                  <MailCheck className="h-5 w-5" />
                </div>
                <h2 className="text-lg font-bold tracking-tight text-slate-950 dark:text-white">
                  Verifikasi Kode OTP Email
                </h2>
                <p className="text-xs text-slate-600 dark:text-neutral-400 leading-relaxed">
                  Masukkan kode OTP 6 digit yang dikirim ke{' '}
                  <strong className="text-slate-900 dark:text-neutral-200 break-all">
                    {pendingEmail}
                  </strong>{' '}
                  untuk menyelesaikan pembuatan akun.
                </p>
              </div>

              <form onSubmit={handleVerifyOtp} className="space-y-3.5">
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-neutral-400">
                    Kode OTP (6 Digit)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    maxLength={8}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 8))}
                    placeholder="000000"
                    className="w-full rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-neutral-950 px-3 py-3 text-center font-mono text-xl font-bold tracking-[0.45em] text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-neutral-700 focus:border-sky-500 focus:outline-none"
                  />
                </div>

                {errorMsg && (
                  <p className="rounded-lg border border-rose-300 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-[11px] text-rose-700 dark:text-rose-300">
                    {errorMsg}
                  </p>
                )}

                {infoMsg && (
                  <p className="rounded-lg border border-emerald-300 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 px-3 py-2 text-[11px] text-emerald-700 dark:text-emerald-300">
                    {infoMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting || otpCode.length < 6}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-sky-600 hover:bg-sky-500 py-2.5 px-4 text-xs font-semibold text-white transition cursor-pointer disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Verifikasi &amp; Buat Akun
                </button>
              </form>

              <div className="flex items-center justify-between gap-2 border-t border-slate-200 dark:border-neutral-800 pt-3.5 text-[11px]">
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
            <div className="space-y-5 rounded-2xl border border-slate-200 dark:border-neutral-800/90 bg-white dark:bg-[#0a0a0a] p-6 sm:p-7 shadow-xl">
              <div className="space-y-1">
                <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">
                  {authMode === 'signup' ? 'Buat Akun Gereja' : 'Masuk ke Worshell Cloud'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-neutral-400">
                  {authMode === 'signup'
                    ? 'Aktifkan sinkronisasi cloud gratis untuk tim multimedia gereja Anda.'
                    : 'Sinkronkan lagu, jadwal ibadah, warta, & YouTube di semua perangkat.'}
                </p>
              </div>

              {/* Google One-Click Sign-In (works for ANY Gmail — 0% Spam, no OTP needed) */}
              <button
                type="button"
                disabled={googleLoading || submitting}
                onClick={() => void handleGoogleLogin()}
                className="w-full inline-flex items-center justify-center gap-2.5 rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 hover:bg-slate-50 dark:hover:bg-neutral-800 py-2.5 px-4 text-xs font-semibold text-slate-800 dark:text-white transition cursor-pointer disabled:opacity-60 shadow-xs"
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

              <div className="relative flex items-center py-0.5">
                <div className="flex-grow border-t border-slate-200 dark:border-neutral-800" />
                <span className="mx-3 shrink-0 text-[10.5px] text-slate-400 dark:text-neutral-500">
                  atau dengan email
                </span>
                <div className="flex-grow border-t border-slate-200 dark:border-neutral-800" />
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
                  className={`rounded-md py-1.5 text-[11px] font-medium transition cursor-pointer ${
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
                  className={`rounded-md py-1.5 text-[11px] font-medium transition cursor-pointer ${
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
                    <label className="block text-[11px] font-medium text-slate-500 dark:text-neutral-400">
                      Nama Gereja / Tim Multimedia
                    </label>
                    <input
                      type="text"
                      value={signupChurch}
                      onChange={(e) => setSignupChurch(e.target.value)}
                      placeholder="Contoh: GPdI / GBI / HKBP Multimedia"
                      className="w-full rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-neutral-950 px-3 py-2.5 text-xs text-slate-900 dark:text-neutral-100 placeholder-slate-400 dark:placeholder-neutral-600 focus:border-sky-500 focus:outline-none"
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-neutral-400">
                    Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="multimedia@gereja.org"
                    className="w-full rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-neutral-950 px-3 py-2.5 text-xs text-slate-900 dark:text-neutral-100 placeholder-slate-400 dark:placeholder-neutral-600 focus:border-sky-500 focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-neutral-400">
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
                      className="w-full rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-neutral-950 pl-3 pr-9 py-2.5 text-xs text-slate-900 dark:text-neutral-100 placeholder-slate-400 dark:placeholder-neutral-600 focus:border-sky-500 focus:outline-none"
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
                    <label className="block text-[11px] font-medium text-slate-500 dark:text-neutral-400">
                      Ulangi Kata Sandi
                    </label>
                    <div className="relative">
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Ketik ulang kata sandi yang sama"
                        className={`w-full rounded-lg border bg-slate-50/70 dark:bg-neutral-950 pl-3 pr-9 py-2.5 text-xs text-slate-900 dark:text-neutral-100 placeholder-slate-400 dark:placeholder-neutral-600 focus:outline-none ${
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
                        className={`text-[10.5px] font-medium ${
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

                {errorMsg && (
                  <div className="rounded-lg border border-rose-300 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-[11px] text-rose-700 dark:text-rose-300 space-y-1.5">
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
                  <p className="rounded-lg border border-emerald-300 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 px-3 py-2 text-[11px] text-emerald-700 dark:text-emerald-300">
                    {infoMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-sky-600 hover:bg-sky-500 py-2.5 px-4 text-xs font-semibold text-white transition cursor-pointer disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {authMode === 'signup' ? 'Daftar & Aktifkan Cloud Sync' : 'Masuk ke Cloud'}
                </button>
              </form>

              <div className="border-t border-slate-200 dark:border-neutral-800 pt-3.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-neutral-400">
                <span>Katalog Lagu Pusat: {centralSongCount} lagu cloud</span>
                <button
                  type="button"
                  onClick={() => void onRefreshCentral()}
                  className="inline-flex items-center gap-1 font-medium text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" />
                  Muat Ulang
                </button>
              </div>
            </div>
          )}
          </div>
        </div>
      </main>
    </div>
  );
};
