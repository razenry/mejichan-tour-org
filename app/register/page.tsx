"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { KeyRound, Lock, Mail, Sparkles, User, UserPlus } from "lucide-react";

export default function RegisterPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username,
          email,
          password,
          inviteCode: inviteCode.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || "Registrasi gagal.");
        return;
      }
      if (data.requiresVerification) {
        setSuccessMsg("Akun dibuat! Periksa email Anda untuk melakukan verifikasi sebelum login.");
        return;
      }
      router.push("/admin/race-control");
      router.refresh();
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#09080D] text-white px-4 py-10">
      <div className="w-full max-w-md rounded-2xl bg-[#12101A] border border-[#2A253D] shadow-2xl p-7 space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-[#FACC15] text-[#09080D]">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-black font-display text-lg text-white">Daftar Akun Baru</h1>
            <p className="text-xs text-zinc-400">
              Setiap akun memiliki workspace turnamen & konfigurasi terpisah
            </p>
          </div>
        </div>

        {successMsg && (
          <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-xs font-medium">
            {successMsg}
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1">
            <label className="text-xs font-bold text-zinc-300">Username</label>
            <div className="relative">
              <User className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                minLength={3}
                maxLength={32}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="nama_organizer"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#191624] border border-[#2A253D] focus:border-[#FACC15] focus:outline-none text-sm text-white"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-zinc-300">Email</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#191624] border border-[#2A253D] focus:border-[#FACC15] focus:outline-none text-sm text-white"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-zinc-300">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={10}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min. 10 karakter (A-Z, a-z, 0-9)"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#191624] border border-[#2A253D] focus:border-[#FACC15] focus:outline-none text-sm text-white"
              />
            </div>
            <p className="text-[10px] text-zinc-500">
              Minimal 10 karakter, mengandung huruf besar, huruf kecil, dan angka.
            </p>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-zinc-300">
              Kode Undangan <span className="text-zinc-500 font-normal">(opsional / jika mode Invite-Only)</span>
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                placeholder="UML-XXXXXXXX"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#191624] border border-[#2A253D] focus:border-[#FACC15] focus:outline-none text-sm font-mono text-white"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl font-extrabold text-sm bg-[#FACC15] hover:bg-[#FDE047] disabled:opacity-60 text-[#09080D] transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>{loading ? "Mendaftarkan..." : "Buat Workspace"}</span>
          </button>
        </form>

        <div className="pt-4 border-t border-[#2A253D] text-center text-xs text-zinc-400">
          Sudah memiliki akun?{" "}
          <Link href="/login" className="font-bold text-[#FACC15] hover:underline">
            Masuk di sini
          </Link>
        </div>
      </div>
    </div>
  );
}
