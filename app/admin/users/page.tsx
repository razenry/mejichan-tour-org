"use client";

import { useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import {
  KeyRound,
  Shield,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
} from "lucide-react";

interface AdminUserRow {
  id: string;
  username: string;
  email: string;
  role: "SUPER_ADMIN" | "USER";
  status: "ACTIVE" | "SUSPENDED" | "PENDING_VERIFICATION";
  lastLoginAt: string | null;
  createdAt: string;
  _count: { tournaments: number; sessions: number; bridgeTokens: number };
}

interface SystemData {
  settings: {
    registrationMode: "OPEN" | "INVITE_ONLY" | "ADMIN_ONLY";
    requireEmailVerification: boolean;
    installerLatestVersion: string;
  };
  stats: {
    userCount: number;
    activeUsers: number;
    tournamentCount: number;
    archiveCount: number;
    activeSessions: number;
  };
  invites: Array<{
    id: string;
    code: string;
    maxUses: number;
    usedCount: number;
    expiresAt: string | null;
  }>;
}

interface AuditLogRow {
  id: string;
  actorLabel: string;
  action: string;
  ipAddress: string | null;
  success: boolean;
  detail: string | null;
  createdAt: string;
}

export default function SuperAdminUsersPage() {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [sys, setSys] = useState<SystemData | null>(null);
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [newUsername, setNewUsername] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<"USER" | "SUPER_ADMIN">("USER");

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/admin/users", { cache: "no-store" }),
      fetch("/api/admin/settings", { cache: "no-store" }),
      fetch("/api/admin/audit-logs?limit=40", { cache: "no-store" }),
    ])
      .then(async ([uRes, sRes, lRes]) => {
        if (!active) return;
        if (uRes.status === 403) {
          setError("Akses ditolak. Halaman ini hanya untuk Super Admin.");
          return;
        }
        const [uJson, sJson, lJson] = await Promise.all([uRes.json(), sRes.json(), lRes.json()]);
        if (uJson?.success) setUsers(uJson.data);
        if (sJson?.success) setSys(sJson.data);
        if (lJson?.success) setLogs(lJson.data);
      })
      .catch(() => {
        if (active) setError("Gagal memuat data administrasi.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: newUsername,
        email: newEmail,
        password: newPassword,
        role: newRole,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error || "Gagal membuat akun.");
      return;
    }
    setNewUsername("");
    setNewEmail("");
    setNewPassword("");
    setNotice(`Akun ${json.data.username} berhasil dibuat.`);
    const refreshed = await fetch("/api/admin/users", { cache: "no-store" }).then((r) => r.json());
    if (refreshed?.success) setUsers(refreshed.data);
  };

  const handlePatchUser = async (
    id: string,
    patch: { role?: "USER" | "SUPER_ADMIN"; status?: "ACTIVE" | "SUSPENDED" },
  ) => {
    const res = await fetch(`/api/admin/users/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error || "Gagal mengubah akun.");
      return;
    }
    setUsers((prev) =>
      prev.map((u) => (u.id === id ? { ...u, role: json.data.role, status: json.data.status } : u)),
    );
    setNotice(`Akun ${json.data.username} diperbarui.`);
  };

  const handleDeleteUser = async (id: string, username: string) => {
    if (!confirm(`Hapus akun ${username}?`)) return;
    const res = await fetch(`/api/admin/users/${id}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error || "Gagal menghapus akun.");
      return;
    }
    setUsers((prev) => prev.filter((u) => u.id !== id));
    setNotice(`Akun ${username} dihapus.`);
  };

  const handleUpdateSystem = async (patch: Partial<SystemData["settings"]>) => {
    const res = await fetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const json = await res.json();
    if (res.ok && json.success && sys) {
      setSys({ ...sys, settings: json.data });
      setNotice("Pengaturan sistem global diperbarui.");
    }
  };

  const handleCreateInvite = async () => {
    const res = await fetch("/api/admin/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ maxUses: 5, expiresInDays: 30 }),
    });
    const json = await res.json();
    if (res.ok && json.success && sys) {
      setSys({ ...sys, invites: [json.data, ...sys.invites] });
      setNotice(`Kode undangan baru: ${json.data.code}`);
    }
  };

  return (
    <AdminShell loading={loading}>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center gap-2.5">
          <Shield className="w-6 h-6 text-[#FACC15]" />
          <div>
            <h1 className="text-xl font-black font-display text-white">Super Admin Console</h1>
            <p className="text-xs text-zinc-400">
              Kelola akun pengguna, kebijakan registrasi, kode undangan, statistik penggunaan, dan log audit keamanan.
            </p>
          </div>
        </div>

        {notice && (
          <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-xs font-semibold">
            {notice}
          </div>
        )}
        {error && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs font-semibold flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {sys && (
          <>
            {/* Usage Stats */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              {[
                { label: "Total Akun", val: sys.stats.userCount },
                { label: "Akun Aktif", val: sys.stats.activeUsers },
                { label: "Total Turnamen", val: sys.stats.tournamentCount },
                { label: "Arsip Hasil", val: sys.stats.archiveCount },
                { label: "Sesi Login Aktif", val: sys.stats.activeSessions },
              ].map((st) => (
                <div key={st.label} className="p-4 rounded-xl bg-[#12101A] border border-[#2A253D]">
                  <div className="text-[11px] text-zinc-400 font-bold uppercase">{st.label}</div>
                  <div className="text-2xl font-black font-mono text-[#FACC15] mt-1">{st.val}</div>
                </div>
              ))}
            </div>

            {/* Global Registration & Invite Controls */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-5 rounded-2xl bg-[#12101A] border border-[#2A253D] space-y-3 text-xs">
                <h2 className="text-sm font-black uppercase tracking-wider text-amber-300">
                  Kebijakan Registrasi & Deployment
                </h2>
                <label className="block space-y-1">
                  <span className="text-zinc-400">Mode Registrasi Akun</span>
                  <select
                    value={sys.settings.registrationMode}
                    onChange={(e) =>
                      handleUpdateSystem({
                        registrationMode: e.target.value as SystemData["settings"]["registrationMode"],
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#191624] border border-[#2A253D] text-white"
                  >
                    <option value="OPEN">OPEN — Pengguna bisa daftar mandiri</option>
                    <option value="INVITE_ONLY">INVITE_ONLY — Wajib kode undangan</option>
                    <option value="ADMIN_ONLY">ADMIN_ONLY — Hanya dibuat Super Admin</option>
                  </select>
                </label>
                <label className="flex items-center gap-2 text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sys.settings.requireEmailVerification}
                    onChange={(e) =>
                      handleUpdateSystem({ requireEmailVerification: e.target.checked })
                    }
                  />
                  <span>Wajib verifikasi email sebelum akun baru dapat login</span>
                </label>
              </div>

              <div className="p-5 rounded-2xl bg-[#12101A] border border-[#2A253D] space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4" /> Kode Undangan
                  </h2>
                  <button
                    type="button"
                    onClick={handleCreateInvite}
                    className="px-3 py-1.5 rounded-lg bg-[#FACC15] text-[#09080D] font-extrabold text-[11px] cursor-pointer"
                  >
                    + Buat Kode
                  </button>
                </div>
                <div className="space-y-1.5 max-h-32 overflow-y-auto">
                  {sys.invites.length === 0 ? (
                    <p className="text-zinc-500">Belum ada kode undangan.</p>
                  ) : (
                    sys.invites.map((inv) => (
                      <div
                        key={inv.id}
                        className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#191624] border border-[#2A253D]"
                      >
                        <code className="font-mono font-bold text-amber-300">{inv.code}</code>
                        <span className="text-[10px] text-zinc-400">
                          Terpakai {inv.usedCount}/{inv.maxUses}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </>
        )}

        {/* Create User Form */}
        <form
          onSubmit={handleCreateUser}
          className="p-5 rounded-2xl bg-[#12101A] border border-[#2A253D] space-y-3"
        >
          <h2 className="text-sm font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
            <UserPlus className="w-4 h-4" /> Tambah Akun Manual
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5 text-xs">
            <input
              type="text"
              required
              placeholder="Username"
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#191624] border border-[#2A253D] text-white"
            />
            <input
              type="email"
              required
              placeholder="Email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#191624] border border-[#2A253D] text-white"
            />
            <input
              type="password"
              required
              minLength={10}
              placeholder="Password (min 10, A-z0-9)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#191624] border border-[#2A253D] text-white"
            />
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as "USER" | "SUPER_ADMIN")}
              className="px-3 py-2 rounded-lg bg-[#191624] border border-[#2A253D] text-white"
            >
              <option value="USER">USER (Client)</option>
              <option value="SUPER_ADMIN">SUPER_ADMIN</option>
            </select>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg font-extrabold bg-[#FACC15] text-[#09080D] cursor-pointer"
            >
              Buat Akun
            </button>
          </div>
        </form>

        {/* User Directory */}
        <div className="rounded-2xl bg-[#12101A] border border-[#2A253D] overflow-hidden">
          <div className="px-5 py-3 border-b border-[#2A253D] text-sm font-black uppercase tracking-wider text-amber-300">
            Daftar Pengguna ({users.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#191624] text-zinc-400 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-2.5">User</th>
                  <th className="px-4 py-2.5">Role</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Turnamen / Sesi</th>
                  <th className="px-4 py-2.5">Login Terakhir</th>
                  <th className="px-4 py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2A253D]">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-3">
                      <div className="font-bold text-white">{u.username}</div>
                      <div className="text-[11px] text-zinc-400">{u.email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                          u.role === "SUPER_ADMIN"
                            ? "bg-amber-400/20 text-amber-300"
                            : "bg-sky-400/15 text-sky-300"
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                          u.status === "ACTIVE"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-rose-500/20 text-rose-300"
                        }`}
                      >
                        {u.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-zinc-300">
                      {u._count.tournaments} turnamen · {u._count.sessions} sesi
                    </td>
                    <td className="px-4 py-3 text-zinc-400">
                      {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString("id-ID") : "—"}
                    </td>
                    <td className="px-4 py-3 text-right space-x-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          handlePatchUser(u.id, {
                            status: u.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE",
                          })
                        }
                        className="px-2 py-1 rounded bg-[#191624] hover:bg-white/10 border border-[#2A253D] text-zinc-200 inline-flex items-center gap-1 cursor-pointer"
                      >
                        {u.status === "ACTIVE" ? (
                          <>
                            <UserX className="w-3 h-3 text-rose-300" /> Nonaktifkan
                          </>
                        ) : (
                          <>
                            <UserCheck className="w-3 h-3 text-emerald-300" /> Aktifkan
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteUser(u.id, u.username)}
                        className="p-1.5 rounded bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 inline-flex items-center cursor-pointer"
                        title="Hapus akun"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Security Audit Logs */}
        <div className="rounded-2xl bg-[#12101A] border border-[#2A253D] overflow-hidden">
          <div className="px-5 py-3 border-b border-[#2A253D] text-sm font-black uppercase tracking-wider text-amber-300">
            Security & Login Audit Log
          </div>
          <div className="max-h-72 overflow-y-auto divide-y divide-[#2A253D] text-xs">
            {logs.map((l) => (
              <div key={l.id} className="px-4 py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span
                    className={`inline-block w-2 h-2 rounded-full mr-2 ${
                      l.success ? "bg-emerald-400" : "bg-rose-400"
                    }`}
                  />
                  <span className="font-mono font-bold text-amber-200">{l.action}</span>
                  <span className="text-zinc-400"> · {l.actorLabel}</span>
                  {l.detail && <span className="text-zinc-500"> — {l.detail}</span>}
                </div>
                <div className="text-[10px] font-mono text-zinc-500 shrink-0">
                  {l.ipAddress || "-"} · {new Date(l.createdAt).toLocaleString("id-ID")}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
