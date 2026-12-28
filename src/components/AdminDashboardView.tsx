'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Cloud,
  Download,
  Loader2,
  LogOut,
  Monitor,
  Music,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { WorshellLogo } from '@/components/WorshellLogo';
import {
  AdminDashboardData,
  deleteCentralSong,
  fetchAdminDashboardData,
} from '@/lib/supabaseCloud';

interface AdminDashboardViewProps {
  adminEmail: string;
  onSwitchToCloudWorkspace: () => void;
  onOpenStudio: () => void;
  onOpenNewSong: () => void;
  onRefreshCentral: () => Promise<void>;
  onRequestLogout: () => void;
}

type AdminTab = 'users' | 'downloads' | 'central';

function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    return d.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  adminEmail,
  onSwitchToCloudWorkspace,
  onOpenStudio,
  onOpenNewSong,
  onRefreshCentral,
  onRequestLogout,
}) => {
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>('users');
  const [search, setSearch] = useState('');
  const [deletingSongId, setDeletingSongId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState('');

  const loadData = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await fetchAdminDashboardData();
      if (res) setData(res);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  const filteredUsers = useMemo(() => {
    const list = data?.users ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (u) =>
        u.email.toLowerCase().includes(q) ||
        (u.church_label || '').toLowerCase().includes(q) ||
        u.provider.toLowerCase().includes(q)
    );
  }, [data, search]);

  const filteredCentralSongs = useMemo(() => {
    const list = data?.centralSongs ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.artist.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
    );
  }, [data, search]);

  const handleDeleteCentral = async (songId: string, title: string) => {
    if (deletingSongId) return;
    setDeletingSongId(songId);
    setStatusMessage('');
    try {
      const res = await deleteCentralSong(songId);
      if (res.ok) {
        setStatusMessage(`"${title}" dihapus dari Katalog Lagu Pusat.`);
        await Promise.all([loadData(true), onRefreshCentral()]);
      } else {
        setStatusMessage(res.error || 'Gagal menghapus lagu.');
      }
    } finally {
      setDeletingSongId(null);
    }
  };

  const metrics = data?.metrics;
  const totalDownloads = Math.max(metrics?.dbDownloads ?? 0, metrics?.githubDownloads ?? 0);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#07090f] text-neutral-100 overflow-hidden">
      {/* Top Admin Header */}
      <header className="shrink-0 border-b border-white/[0.08] bg-[#0b0f19]/95 backdrop-blur-md px-4 sm:px-8 h-14 sm:h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <WorshellLogo className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg shadow-sm shadow-sky-500/20 shrink-0" />
          <div className="flex items-baseline gap-1.5 min-w-0">
            <span className="text-sm sm:text-[15px] font-bold tracking-tight text-white">
              Worshell
            </span>
            <span className="text-[10px] font-extrabold tracking-widest text-sky-400">
              ADMIN
            </span>
          </div>
          <span className="hidden md:inline-flex items-center gap-1 rounded-full border border-sky-400/25 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-medium text-sky-300 ml-2 truncate">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{adminEmail}</span>
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadData(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.12] hover:border-white/30 bg-white/[0.03] hover:bg-white/[0.07] px-3 py-1.5 text-[12px] font-medium text-neutral-200 transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-sky-400 ${refreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Segarkan</span>
          </button>

          <button
            type="button"
            onClick={onSwitchToCloudWorkspace}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-white/[0.12] hover:border-white/30 bg-white/[0.03] hover:bg-white/[0.07] px-3.5 py-1.5 text-[12px] font-medium text-neutral-200 transition cursor-pointer"
          >
            <Cloud className="h-3.5 w-3.5 text-sky-400" />
            <span>Akun Cloud</span>
          </button>

          <button
            type="button"
            onClick={onOpenStudio}
            className="inline-flex items-center gap-1.5 rounded-full bg-sky-500 hover:bg-sky-400 px-3.5 py-1.5 text-[12px] font-semibold text-slate-950 transition cursor-pointer"
          >
            <Monitor className="h-3.5 w-3.5" />
            <span>Buka Studio</span>
          </button>

          <button
            type="button"
            onClick={onRequestLogout}
            title="Keluar Akun Admin"
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-red-500/25 hover:border-red-400/50 bg-red-500/10 hover:bg-red-500/20 px-3 py-1.5 text-[12px] font-medium text-red-300 transition cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </div>
      </header>

      {/* Main Scrollable Admin Body */}
      <main className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-8 py-6">
        <div className="mx-auto max-w-6xl space-y-6">
          {/* Page Title */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-sky-400">
                PANEL KONTROL PUSAT · DATA LIVE SUPABASE
              </p>
              <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Dashboard Admin Worshell
              </h1>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenNewSong}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.14] hover:border-white/30 bg-white/[0.04] hover:bg-white/[0.08] px-4 py-2 text-[12.5px] font-medium text-white transition cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 text-sky-400" />
                <span>Tambah Lagu di Studio</span>
              </button>
            </div>
          </div>

          {statusMessage && (
            <div className="rounded-xl border border-sky-400/30 bg-sky-500/10 px-4 py-2.5 text-[12.5px] text-sky-200">
              {statusMessage}
            </div>
          )}

          {/* 4 Live KPI Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
            <div className="rounded-2xl border border-white/[0.09] bg-[#0d121f] p-4 sm:p-5">
              <div className="flex items-center justify-between text-neutral-400">
                <span className="text-[11.5px] font-medium">Pengguna Terdaftar</span>
                <Users className="h-4 w-4 text-sky-400" />
              </div>
              <div className="mt-3 text-3xl font-bold tracking-tight tabular-nums text-white">
                {loading ? '—' : metrics?.registeredUsers ?? 0}
              </div>
              <p className="mt-1.5 text-[11.5px] text-emerald-400/90">
                {loading ? 'Memuat...' : `${metrics?.verifiedUsers ?? 0} email terverifikasi`}
              </p>
            </div>

            <div className="rounded-2xl border border-white/[0.09] bg-[#0d121f] p-4 sm:p-5">
              <div className="flex items-center justify-between text-neutral-400">
                <span className="text-[11.5px] font-medium">Unduhan Windows (.exe)</span>
                <Download className="h-4 w-4 text-emerald-400" />
              </div>
              <div className="mt-3 text-3xl font-bold tracking-tight tabular-nums text-white">
                {loading ? '—' : totalDownloads}
              </div>
              <p className="mt-1.5 text-[11.5px] text-neutral-400 tabular-nums">
                {loading
                  ? 'Memuat...'
                  : `DB: ${metrics?.dbDownloads ?? 0} · GitHub: ${metrics?.githubDownloads ?? 0}`}
              </p>
            </div>

            <div className="rounded-2xl border border-white/[0.09] bg-[#0d121f] p-4 sm:p-5">
              <div className="flex items-center justify-between text-neutral-400">
                <span className="text-[11.5px] font-medium">Workspace Cloud</span>
                <Cloud className="h-4 w-4 text-sky-400" />
              </div>
              <div className="mt-3 text-3xl font-bold tracking-tight tabular-nums text-white">
                {loading ? '—' : metrics?.workspacesCount ?? 0}
              </div>
              <p className="mt-1.5 text-[11.5px] text-neutral-400">
                {loading ? 'Memuat...' : `${metrics?.totalCustomSongs ?? 0} lagu custom tersimpan`}
              </p>
            </div>

            <div className="rounded-2xl border border-white/[0.09] bg-[#0d121f] p-4 sm:p-5">
              <div className="flex items-center justify-between text-neutral-400">
                <span className="text-[11.5px] font-medium">Lagu Katalog Pusat</span>
                <Music className="h-4 w-4 text-sky-400" />
              </div>
              <div className="mt-3 text-3xl font-bold tracking-tight tabular-nums text-white">
                {loading ? '—' : metrics?.centralSongsCount ?? 0}
              </div>
              <p className="mt-1.5 text-[11.5px] text-neutral-400">
                Dibagikan ke semua pengguna
              </p>
            </div>
          </div>

          {/* Tabs + Search Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
            <div className="inline-flex items-center rounded-full border border-white/[0.1] bg-[#0c111d] p-1 self-start">
              {(
                [
                  { id: 'users', label: `Pengguna (${metrics?.registeredUsers ?? 0})` },
                  { id: 'downloads', label: `Unduhan .exe (${metrics?.dbDownloads ?? 0})` },
                  { id: 'central', label: `Lagu Pusat (${metrics?.centralSongsCount ?? 0})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setSearch('');
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-[12px] font-medium transition cursor-pointer ${
                    activeTab === tab.id
                      ? 'bg-sky-500 text-slate-950 font-semibold'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeTab !== 'downloads' && (
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-neutral-500" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={
                    activeTab === 'users'
                      ? 'Cari email atau nama gereja...'
                      : 'Cari judul atau artis lagu pusat...'
                  }
                  className="w-full rounded-full border border-white/[0.1] bg-[#0c111d] pl-9 pr-4 py-1.5 text-[12.5px] text-white placeholder:text-neutral-500 focus:border-sky-400/50 focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* Data Panel */}
          <div className="rounded-2xl border border-white/[0.09] bg-[#0b101b] overflow-hidden">
            {loading ? (
              <div className="py-16 flex flex-col items-center justify-center gap-2.5 text-neutral-400">
                <Loader2 className="h-5 w-5 animate-spin text-sky-400" />
                <span className="text-xs">Mengambil data live dari Supabase...</span>
              </div>
            ) : activeTab === 'users' ? (
              filteredUsers.length === 0 ? (
                <div className="py-14 text-center text-xs text-neutral-500">
                  Tidak ada akun yang cocok dengan pencarian.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[12.5px]">
                    <thead>
                      <tr className="border-b border-white/[0.07] font-mono text-[10px] uppercase tracking-wider text-neutral-500">
                        <th className="px-5 py-3.5">Email &amp; Gereja</th>
                        <th className="px-4 py-3.5">Login</th>
                        <th className="px-4 py-3.5">Status</th>
                        <th className="px-4 py-3.5">Lagu / Jadwal</th>
                        <th className="px-5 py-3.5 text-right">Terdaftar</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {filteredUsers.map((u) => (
                        <tr key={u.user_id} className="hover:bg-white/[0.025] transition-colors">
                          <td className="px-5 py-3.5">
                            <div className="font-medium text-white">{u.email}</div>
                            {u.church_label && (
                              <div className="text-[11px] text-neutral-400 mt-0.5">
                                {u.church_label}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <span className="inline-flex rounded-full border border-white/[0.1] bg-white/[0.04] px-2.5 py-0.5 text-[11px] capitalize text-neutral-300">
                              {u.provider}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            {u.email_confirmed ? (
                              <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-emerald-400">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Terverifikasi
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-amber-400">
                                <Clock className="h-3.5 w-3.5" />
                                Menunggu OTP
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 font-mono text-[11.5px] text-neutral-300 tabular-nums">
                            {u.custom_songs_count ?? 0} lagu · {u.schedule_count ?? 0} jadwal
                          </td>
                          <td className="px-5 py-3.5 text-right text-[11.5px] text-neutral-400 whitespace-nowrap">
                            {formatDateTime(u.created_at)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : activeTab === 'downloads' ? (
              (data?.downloads ?? []).length === 0 ? (
                <div className="py-14 px-6 text-center space-y-2">
                  <Download className="h-6 w-6 text-neutral-600 mx-auto" />
                  <p className="text-sm font-medium text-neutral-300">
                    Belum ada riwayat unduhan tercatat di database
                  </p>
                  <p className="text-xs text-neutral-500 max-w-md mx-auto">
                    Setiap kali pengunjung mengklik &ldquo;Ya, Unduh Sekarang&rdquo; pada installer
                    Worshell (.exe), waktu dan sumber unduhan otomatis masuk ke tabel ini.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[12.5px]">
                    <thead>
                      <tr className="border-b border-white/[0.07] font-mono text-[10px] uppercase tracking-wider text-neutral-500">
                        <th className="px-5 py-3.5">ID</th>
                        <th className="px-4 py-3.5">Installer</th>
                        <th className="px-4 py-3.5">Sumber Klik</th>
                        <th className="px-5 py-3.5 text-right">Waktu Unduh</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {(data?.downloads ?? []).map((ev) => (
                        <tr key={ev.id} className="hover:bg-white/[0.025] transition-colors">
                          <td className="px-5 py-3.5 font-mono text-[11.5px] text-neutral-500">
                            #{ev.id}
                          </td>
                          <td className="px-4 py-3.5 text-white font-medium">
                            Worshell-Setup-{ev.version}.exe
                          </td>
                          <td className="px-4 py-3.5">
                            <span className="inline-flex rounded-full border border-sky-400/25 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-medium text-sky-300">
                              {ev.source === 'landing'
                                ? 'Halaman Depan'
                                : ev.source === 'studio'
                                  ? 'Pengaturan Studio'
                                  : 'Web'}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-right text-[11.5px] text-neutral-400 whitespace-nowrap">
                            {formatDateTime(ev.created_at)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : filteredCentralSongs.length === 0 ? (
              <div className="py-14 px-6 text-center space-y-2">
                <Music className="h-6 w-6 text-neutral-600 mx-auto" />
                <p className="text-sm font-medium text-neutral-300">
                  Belum ada lagu di Katalog Pusat
                </p>
                <p className="text-xs text-neutral-500 max-w-md mx-auto">
                  Buka Studio dengan akun Admin untuk menerbitkan lagu baru agar langsung muncul di
                  semua pengguna Worshell.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[12.5px]">
                  <thead>
                    <tr className="border-b border-white/[0.07] font-mono text-[10px] uppercase tracking-wider text-neutral-500">
                      <th className="px-5 py-3.5">Judul &amp; Artis</th>
                      <th className="px-4 py-3.5">Kategori</th>
                      <th className="px-4 py-3.5">Bahasa</th>
                      <th className="px-5 py-3.5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {filteredCentralSongs.map((song) => (
                      <tr key={song.id} className="hover:bg-white/[0.025] transition-colors">
                        <td className="px-5 py-3.5">
                          <div className="font-medium text-white">{song.title}</div>
                          <div className="text-[11px] text-neutral-400 mt-0.5">{song.artist}</div>
                        </td>
                        <td className="px-4 py-3.5 text-neutral-300">{song.category}</td>
                        <td className="px-4 py-3.5 font-mono text-[11px] text-neutral-400">
                          {song.language}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            type="button"
                            disabled={deletingSongId === song.id}
                            onClick={() => void handleDeleteCentral(song.id, song.title)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-500/25 bg-red-500/10 hover:bg-red-500/20 px-2.5 py-1 text-[11px] font-medium text-red-300 transition cursor-pointer disabled:opacity-50"
                          >
                            {deletingSongId === song.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Trash2 className="h-3 w-3" />
                            )}
                            <span>Hapus</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
