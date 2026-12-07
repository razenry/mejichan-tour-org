"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, Lock, LogIn, ShieldCheck, Sparkles, User } from "lucide-react";

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/admin/race-control";
  const verifyToken = searchParams.get("verifyToken");

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    if (!verifyToken) return;
    let active = true;
    void fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: verifyToken }),
    })
      .then((r) => r.json())
      .then((res) => {
        if (!active) return;
        if (res.success) {
          setInfo("Email berhasil diverifikasi! Silakan login dengan akun Anda.");
        } else {
          setError(res.error || "Token verifikasi tidak valid.");
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [verifyToken]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || "Login gagal. Periksa kembali kredensial Anda.");
        return;
      }
      const safeNext = nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/admin/race-control";
      router.push(safeNext);
      router.refresh();
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#09080D] text-white px-4 py-10">
      <div className="w-full max-w-md rounded-2xl bg-[#12101A] border border-[#2A253D] shadow-2xl shadow-black/60 p-7 space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-[#FACC15] text-[#09080D] shadow-lg shadow-amber-400/20">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-black font-display text-lg tracking-tight text-white">
              Uma Musume League
            </h1>
            <p className="text-xs text-zinc-400">
              Masuk ke workspace turnamen & kontrol OBS Anda
            </p>
          </div>
        </div>

        {info && (
          <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-xs font-medium flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>{info}</span>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-zinc-300">Username atau Email</label>
            <div className="relative">
              <User className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="username atau email@domain.com"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#191624] border border-[#2A253D] focus:border-[#FACC15] focus:outline-none text-sm text-white placeholder:text-zinc-500"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-zinc-300">Password</label>
              <Link
                href="/forgot-password"
                className="text-[11px] font-semibold text-amber-300 hover:text-amber-200"
              >
                Lupa password?
              </Link>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type={showPw ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••"
                className="w-full pl-9 pr-10 py-2.5 rounded-xl bg-[#191624] border border-[#2A253D] focus:border-[#FACC15] focus:outline-none text-sm text-white placeholder:text-zinc-500"
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white cursor-pointer"
                aria-label="Tampilkan password"
              >
                {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl font-extrabold text-sm bg-[#FACC15] hover:bg-[#FDE047] disabled:opacity-60 text-[#09080D] transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>{loading ? "Memverifikasi..." : "Masuk"}</span>
          </button>
        </form>

        <div className="pt-4 border-t border-[#2A253D] text-center text-xs text-zinc-400">
          Belum punya akun?{" "}
          <Link href="/register" className="font-bold text-[#FACC15] hover:underline">
            Daftar Akun Baru
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#09080D]" />}>
      <LoginFormContent />
    </Suspense>
  );
}
