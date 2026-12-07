"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import type { UserConfigPayload } from "@/lib/security/userConfigDefaults";
import {
  Check,
  Copy,
  Download,
  KeyRound,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";

interface BridgeTokenItem {
  id: string;
  label: string;
  tokenPrefix: string;
  lastUsedAt: string | null;
  createdAt: string;
}

interface TournamentOption {
  id: string;
  name: string;
  status: string;
}

interface SessionItem {
  id: string;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  lastSeenAt: string;
  isCurrent: boolean;
}

interface InstallerManifest {
  installerName: string;
  executableName: string;
  version: string;
  releasedAt: string;
  downloadUrl: string;
  supportedPlatforms: string[];
  components: Array<{ id: string; name: string; version: string; sha256: string }>;
  dependencies: Array<{ id: string; name: string; officialUrl: string }>;
}

export default function WorkspaceSettingsPage() {
  const router = useRouter();
  const [config, setConfig] = useState<UserConfigPayload | null>(null);
  const [tokens, setTokens] = useState<BridgeTokenItem[]>([]);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [manifest, setManifest] = useState<InstallerManifest | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [newTokenLabel, setNewTokenLabel] = useState("");
  const [createdPlainToken, setCreatedPlainToken] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);
  const [copiedBridgeUrl, setCopiedBridgeUrl] = useState(false);
  const [tournaments, setTournaments] = useState<TournamentOption[]>([]);
  const [selectedTournamentId, setSelectedTournamentId] = useState<string>("AUTO");
  const [appOrigin, setAppOrigin] = useState<string>("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/user/config", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/user/bridge-tokens", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/auth/sessions", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/installer/manifest", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/tournaments", { cache: "no-store" }).then((r) => r.json()),
    ])
      .then(([cfgJson, tokJson, sessJson, manJson, tourJson]) => {
        if (!active) return;
        setAppOrigin(window.location.origin);
        if (cfgJson?.success) setConfig(cfgJson.data as UserConfigPayload);
        if (tokJson?.success) setTokens(tokJson.data as BridgeTokenItem[]);
        if (sessJson?.success) setSessions(sessJson.data as SessionItem[]);
        if (manJson?.success) setManifest(manJson.manifest as InstallerManifest);
        if (tourJson?.success && Array.isArray(tourJson.data)) {
          setTournaments(tourJson.data as TournamentOption[]);
        }
      })
      .catch(() => {
        if (active) setErrorMsg("Gagal memuat konfigurasi workspace.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const flash = (msg: string, isErr = false) => {
    if (isErr) {
      setErrorMsg(msg);
      setStatusMsg(null);
    } else {
      setStatusMsg(msg);
      setErrorMsg(null);
    }
  };

  const handleSaveConfig = async () => {
    if (!config) return;
    setSaving(true);
    try {
      const res = await fetch("/api/user/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        flash(json.error || "Gagal menyimpan konfigurasi.", true);
        return;
      }
      setConfig(json.data);
      flash("Konfigurasi pribadi Anda berhasil disimpan.");
    } finally {
      setSaving(false);
    }
  };

  const handleResetConfig = async () => {
    const res = await fetch("/api/user/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reset" }),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      setConfig(json.data);
      flash("Konfigurasi dikembalikan ke default.");
    }
  };

  const handleExportConfig = async () => {
    const res = await fetch("/api/user/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "export" }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) return;
    const blob = new Blob([JSON.stringify(json.config, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "umamusume-workspace-config.json";
    a.click();
    URL.revokeObjectURL(url);
    flash("Konfigurasi berhasil diekspor ke JSON.");
  };

  const handleImportConfig = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await fetch("/api/user/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "import", config: parsed }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        flash(json.error || "Import konfigurasi gagal.", true);
        return;
      }
      setConfig(json.data);
      flash("Konfigurasi berhasil diimpor.");
    } catch {
      flash("File JSON konfigurasi tidak valid.", true);
    }
  };

  const handleCreateBridgeToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTokenLabel.trim()) return;
    const res = await fetch("/api/user/bridge-tokens", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ label: newTokenLabel.trim() }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      flash(json.error || "Gagal membuat Bridge Token.", true);
      return;
    }
    setCreatedPlainToken(json.token);
    setNewTokenLabel("");
    setTokens((prev) => [json.data, ...prev]);
    flash("Bridge Token baru dibuat. Salin token sekarang — hanya tampil sekali.");
  };

  const handleRevokeBridgeToken = async (tokenId: string) => {
    const res = await fetch("/api/user/bridge-tokens", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tokenId }),
    });
    if (res.ok) {
      setTokens((prev) => prev.filter((t) => t.id !== tokenId));
      flash("Bridge Token dicabut.");
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/auth/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      flash(json.error || "Gagal mengubah password.", true);
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    flash("Password diperbarui dan sesi perangkat lain dicabut.");
  };

  const handleRevokeSession = async (sessionId: string) => {
    const res = await fetch("/api/auth/sessions", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId }),
    });
    if (res.ok) {
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      flash("Sesi perangkat dicabut.");
    }
  };

  const handleLogoutAll = async () => {
    await fetch("/api/auth/logout-all", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  return (
    <AdminShell loading={loading}>
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-black font-display text-white">
              Workspace Configuration & Security
            </h1>
            <p className="text-xs text-zinc-400 mt-0.5">
              Seluruh pengaturan di halaman ini terisolasi khusus untuk akun Anda dan tidak memengaruhi pengguna lain.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportConfig}
              className="px-3 py-2 rounded-lg text-xs font-bold bg-[#191624] hover:bg-white/10 border border-[#2A253D] text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export JSON
            </button>
            <label className="px-3 py-2 rounded-lg text-xs font-bold bg-[#191624] hover:bg-white/10 border border-[#2A253D] text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> Import JSON
              <input type="file" accept="application/json" onChange={handleImportConfig} className="hidden" />
            </label>
            <button
              type="button"
              onClick={handleResetConfig}
              className="px-3 py-2 rounded-lg text-xs font-bold bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Default
            </button>
          </div>
        </div>

        {statusMsg && (
          <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-xs font-semibold">
            {statusMsg}
          </div>
        )}
        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs font-semibold">
            {errorMsg}
          </div>
        )}

        {/* Per-User Config Grid */}
        {config && (
          <div className="rounded-2xl bg-[#12101A] border border-[#2A253D] p-5 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black uppercase tracking-wider text-amber-300">
                Konfigurasi Pribadi (Overlay, OBS, Tournament & Hachimi)
              </h2>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveConfig}
                className="px-4 py-2 rounded-lg text-xs font-extrabold bg-[#FACC15] hover:bg-[#FDE047] text-[#09080D] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" /> {saving ? "Menyimpan..." : "Simpan Konfigurasi"}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {/* Overlay Theme & Layout */}
              <div className="p-4 rounded-xl bg-[#191624] border border-[#2A253D] space-y-3">
                <h3 className="font-extrabold text-white">Overlay Theme & Layout</h3>
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="space-y-1">
                    <span className="text-zinc-400">Theme Preset</span>
                    <select
                      value={config.overlayTheme.preset}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          overlayTheme: {
                            ...config.overlayTheme,
                            preset: e.target.value as UserConfigPayload["overlayTheme"]["preset"],
                          },
                        })
                      }
                      className="w-full px-2.5 py-2 rounded-lg bg-[#12101A] border border-[#2A253D] text-white"
                    >
                      <option value="broadcast-dark">Broadcast Dark</option>
                      <option value="fresh-green">Fresh Green</option>
                      <option value="forest">Forest</option>
                      <option value="ocean">Ocean</option>
                      <option value="sunset">Sunset</option>
                      <option value="dark">Dark</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-zinc-400">Canvas Resolution</span>
                    <select
                      value={config.overlayLayout.canvasPreset}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          overlayLayout: {
                            ...config.overlayLayout,
                            canvasPreset: e.target.value as UserConfigPayload["overlayLayout"]["canvasPreset"],
                          },
                        })
                      }
                      className="w-full px-2.5 py-2 rounded-lg bg-[#12101A] border border-[#2A253D] text-white"
                    >
                      <option value="1080p">1080p (1920×1080)</option>
                      <option value="720p">720p (1280×720)</option>
                      <option value="vertical">Vertical (1080×1920)</option>
                    </select>
                  </label>
                </div>
                <label className="flex items-center gap-2 text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.overlayLayout.reducedMotion}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        overlayLayout: { ...config.overlayLayout, reducedMotion: e.target.checked },
                      })
                    }
                  />
                  <span>Aktifkan Reduced Motion (animasi minimal untuk OBS ringan)</span>
                </label>
              </div>

              {/* OBS & Tournament Defaults */}
              <div className="p-4 rounded-xl bg-[#191624] border border-[#2A253D] space-y-3">
                <h3 className="font-extrabold text-white">OBS & Tournament Defaults</h3>
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="space-y-1">
                    <span className="text-zinc-400">Target FPS OBS</span>
                    <input
                      type="number"
                      min={24}
                      max={120}
                      value={config.obsSettings.fpsTarget}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          obsSettings: { ...config.obsSettings, fpsTarget: Number(e.target.value) || 60 },
                        })
                      }
                      className="w-full px-2.5 py-2 rounded-lg bg-[#12101A] border border-[#2A253D] text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-zinc-400">Default Track</span>
                    <input
                      type="text"
                      value={config.tournamentSettings.defaultTrackName}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          tournamentSettings: {
                            ...config.tournamentSettings,
                            defaultTrackName: e.target.value,
                          },
                        })
                      }
                      className="w-full px-2.5 py-2 rounded-lg bg-[#12101A] border border-[#2A253D] text-white"
                    />
                  </label>
                </div>
                <label className="flex items-center gap-2 text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.racePreferences.showAccelerationFx}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        racePreferences: { ...config.racePreferences, showAccelerationFx: e.target.checked },
                      })
                    }
                  />
                  <span>Tampilkan efek akselerasi & indikator status realtime</span>
                </label>
              </div>

              {/* Hachimi / Bridge Preferences */}
              <div className="p-4 rounded-xl bg-[#191624] border border-[#2A253D] space-y-3">
                <h3 className="font-extrabold text-white">Hachimi / Local Bridge</h3>
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="space-y-1">
                    <span className="text-zinc-400">Bridge Port</span>
                    <input
                      type="number"
                      min={1024}
                      max={65535}
                      value={config.hachimiConfig.bridgePort}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          hachimiConfig: {
                            ...config.hachimiConfig,
                            bridgePort: Number(e.target.value) || 47821,
                          },
                        })
                      }
                      className="w-full px-2.5 py-2 rounded-lg bg-[#12101A] border border-[#2A253D] text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-zinc-400">Stale Timeout (ms)</span>
                    <input
                      type="number"
                      min={1000}
                      max={30000}
                      value={config.hachimiConfig.staleThresholdMs}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          hachimiConfig: {
                            ...config.hachimiConfig,
                            staleThresholdMs: Number(e.target.value) || 5000,
                          },
                        })
                      }
                      className="w-full px-2.5 py-2 rounded-lg bg-[#12101A] border border-[#2A253D] text-white"
                    />
                  </label>
                </div>
              </div>

              {/* Result PDF Preferences */}
              <div className="p-4 rounded-xl bg-[#191624] border border-[#2A253D] space-y-3">
                <h3 className="font-extrabold text-white">Result & PDF Preferences</h3>
                <label className="space-y-1 block">
                  <span className="text-zinc-400">Label / Tanda Tangan Panitia Default (PDF)</span>
                  <input
                    type="text"
                    value={config.resultPreferences.defaultOrganizerSignature}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        resultPreferences: {
                          ...config.resultPreferences,
                          defaultOrganizerSignature: e.target.value,
                        },
                      })
                    }
                    placeholder="Contoh: Panitia OJOL CUP 2026"
                    className="w-full px-2.5 py-2 rounded-lg bg-[#12101A] border border-[#2A253D] text-white"
                  />
                </label>
              </div>
            </div>
          </div>
        )}

        {/* Direct Mejichan Connection & Per-User Bridge Tokens */}
        <div className="rounded-2xl bg-[#12101A] border border-[#2A253D] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#FACC15]" />
            <h2 className="text-sm font-black uppercase tracking-wider text-amber-300">
              Koneksi Langsung Mejichan (URL + Token)
            </h2>
          </div>
          <p className="text-xs text-zinc-400">
            Hubungkan game Umamusume langsung ke server ini cukup dengan menempelkan <strong className="text-white">Bridge URL</strong> dan <strong className="text-white">Bridge Token</strong> di menu Mejichan dalam game — tanpa perlu menjalankan Local Bridge atau PowerShell.
          </p>

          {/* Direct Bridge URL box */}
          <div className="p-3.5 rounded-xl bg-[#191624] border border-[#2A253D] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-300">
                1. Bridge URL (Tempel ke menu Mejichan)
              </span>
              <select
                value={selectedTournamentId}
                onChange={(e) => setSelectedTournamentId(e.target.value)}
                className="px-2.5 py-1 rounded-lg bg-[#12101A] border border-[#2A253D] text-[11px] text-zinc-200"
              >
                <option value="AUTO">Otomatis (Turnamen Aktif Terbaru)</option>
                {tournaments.map((tr) => (
                  <option key={tr.id} value={tr.id}>
                    {tr.name} ({tr.status})
                  </option>
                ))}
              </select>
            </div>
            {(() => {
              const baseUrl = `${appOrigin || "https://<domain-anda>"}/api/telemetry/ingest`;
              const directUrl =
                selectedTournamentId === "AUTO"
                  ? baseUrl
                  : `${baseUrl}?tournamentId=${encodeURIComponent(selectedTournamentId)}`;
              return (
                <div className="flex items-center gap-2">
                  <code className="flex-1 px-2.5 py-1.5 rounded bg-black/50 font-mono text-xs text-emerald-300 break-all">
                    {directUrl}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(directUrl);
                      setCopiedBridgeUrl(true);
                      setTimeout(() => setCopiedBridgeUrl(false), 2000);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-[#09080D] text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    {copiedBridgeUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedBridgeUrl ? "Disalin" : "Salin URL"}
                  </button>
                </div>
              );
            })()}
            <p className="text-[11px] text-zinc-400">
              Mode <strong className="text-zinc-200">Otomatis</strong> akan langsung mengirim telemetry ke turnamen aktif terbaru milik akun Anda. Anda juga dapat memilih turnamen spesifik jika menjalankan lebih dari satu turnamen sekaligus.
            </p>
          </div>

          <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-300 pt-1">
            2. Personal Bridge Token (Tempel ke kolom Bridge Token di Mejichan)
          </div>

          <form onSubmit={handleCreateBridgeToken} className="flex gap-2">
            <input
              type="text"
              required
              value={newTokenLabel}
              onChange={(e) => setNewTokenLabel(e.target.value)}
              placeholder="Label perangkat (mis. PC Operator Utama)"
              className="flex-1 px-3 py-2 rounded-lg bg-[#191624] border border-[#2A253D] text-xs text-white"
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-lg text-xs font-extrabold bg-[#FACC15] text-[#09080D] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Buat Token
            </button>
          </form>

          {createdPlainToken && (
            <div className="p-3 rounded-xl bg-amber-400/15 border border-amber-400/45 space-y-1.5">
              <div className="text-[11px] font-bold text-amber-200">
                Salin token ini sekarang — demi keamanan tidak dapat dilihat lagi setelah halaman ditutup:
              </div>
              <div className="flex items-center gap-2">
                <code className="flex-1 px-2.5 py-1.5 rounded bg-black/50 font-mono text-xs text-amber-300 break-all">
                  {createdPlainToken}
                </code>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(createdPlainToken);
                    setCopiedToken(true);
                    setTimeout(() => setCopiedToken(false), 2000);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-[#FACC15] text-[#09080D] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedToken ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedToken ? "Disalin" : "Salin"}
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            {tokens.length === 0 ? (
              <p className="text-xs text-zinc-500">Belum ada personal Bridge Token aktif.</p>
            ) : (
              tokens.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#191624] border border-[#2A253D] text-xs"
                >
                  <div>
                    <div className="font-bold text-white">{t.label}</div>
                    <div className="font-mono text-[10px] text-zinc-400">
                      {t.tokenPrefix}… · Terakhir dipakai:{" "}
                      {t.lastUsedAt ? new Date(t.lastUsedAt).toLocaleString("id-ID") : "Belum pernah"}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRevokeBridgeToken(t.id)}
                    className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 cursor-pointer"
                    title="Cabut token"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Windows Integration Installer Card */}
        {manifest && (
          <div className="rounded-2xl bg-[#12101A] border border-[#2A253D] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <h2 className="text-sm font-black uppercase tracking-wider text-emerald-300">
                    {manifest.installerName} (v{manifest.version})
                  </h2>
                </div>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Aplikasi Windows mandiri untuk mendeteksi folder game, memeriksa Visual C++ Redistributable, membackup file lama, dan memasang DLL integrasi terverifikasi SHA-256 secara aman.
                </p>
              </div>
              <a
                href={manifest.downloadUrl}
                download={manifest.executableName}
                className="px-4 py-2 rounded-lg text-xs font-extrabold bg-emerald-400 hover:bg-emerald-300 text-[#09080D] inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> Unduh {manifest.executableName}
              </a>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
              {manifest.components.map((c) => (
                <div key={c.id} className="p-3 rounded-xl bg-[#191624] border border-[#2A253D] space-y-1">
                  <div className="font-bold text-white">{c.name} ({c.version})</div>
                  <div className="font-mono text-[10px] text-zinc-400 break-all">
                    SHA-256: {c.sha256}
                  </div>
                </div>
              ))}
              {manifest.dependencies.map((d) => (
                <div key={d.id} className="p-3 rounded-xl bg-[#191624] border border-[#2A253D] space-y-1">
                  <div className="font-bold text-white">Dependency: {d.name}</div>
                  <a
                    href={d.officialUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-amber-300 hover:underline font-mono text-[10px]"
                  >
                    Sumber Resmi Microsoft ↗
                  </a>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Password & Active Sessions */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <form
            onSubmit={handleChangePassword}
            className="rounded-2xl bg-[#12101A] border border-[#2A253D] p-5 space-y-3"
          >
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#FACC15]" />
              <h2 className="text-sm font-black uppercase tracking-wider text-amber-300">
                Ubah Password
              </h2>
            </div>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Password saat ini"
              className="w-full px-3 py-2 rounded-lg bg-[#191624] border border-[#2A253D] text-xs text-white"
            />
            <input
              type="password"
              required
              minLength={10}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Password baru (min. 10 karakter, A-Z, a-z, 0-9)"
              className="w-full px-3 py-2 rounded-lg bg-[#191624] border border-[#2A253D] text-xs text-white"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-xs font-extrabold bg-[#FACC15] text-[#09080D] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Perbarui Password
            </button>
          </form>

          <div className="rounded-2xl bg-[#12101A] border border-[#2A253D] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black uppercase tracking-wider text-amber-300">
                Sesi Aktif ({sessions.length})
              </h2>
              <button
                type="button"
                onClick={handleLogoutAll}
                className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-200 inline-flex items-center gap-1 cursor-pointer"
              >
                <LogOut className="w-3 h-3" /> Keluar Semua Perangkat
              </button>
            </div>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#191624] border border-[#2A253D] text-[11px]"
                >
                  <div className="min-w-0 pr-2">
                    <div className="font-bold text-white truncate">
                      {s.isCurrent ? "Perangkat Ini" : "Perangkat Lain"} · {s.ipAddress || "Unknown IP"}
                    </div>
                    <div className="text-[10px] text-zinc-400 truncate">
                      {s.userAgent || "Browser"}
                    </div>
                  </div>
                  {!s.isCurrent && (
                    <button
                      type="button"
                      onClick={() => handleRevokeSession(s.id)}
                      className="text-rose-300 hover:text-rose-200 font-bold text-[10px] shrink-0 cursor-pointer"
                    >
                      Cabut
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
