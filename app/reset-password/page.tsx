"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, KeyRound, Lock } from "lucide-react";

function ResetPasswordForm() {
  const params = useSearchParams();
  const [token, setToken] = useState(params.get("token") || "");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || "Reset password gagal.");
        return;
      }
      setDone(true);
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#09080D] text-white px-4">
      <div className="w-full max-w-md rounded-2xl bg-[#12101A] border border-[#2A253D] p-7 space-y-5">
        <h1 className="font-black font-display text-lg text-white">Reset Password</h1>

        {done ? (
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Password berhasil diperbarui dan seluruh sesi lama telah dicabut.</span>
            </div>
            <Link
              href="/login"
              className="block w-full text-center py-2.5 rounded-xl font-extrabold text-sm bg-[#FACC15] text-[#09080D]"
            >
              Masuk Sekarang
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs">
                {error}
              </div>
            )}
            <div className="space-y-1">
              <label className="text-xs font-bold text-zinc-300">Token Reset</label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Tempel token reset"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#191624] border border-[#2A253D] focus:border-[#FACC15] focus:outline-none text-sm font-mono text-white"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-zinc-300">Password Baru</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={10}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min. 10 karakter (A-Z, a-z, 0-9)"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#191624] border border-[#2A253D] focus:border-[#FACC15] focus:outline-none text-sm text-white"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl font-extrabold text-sm bg-[#FACC15] hover:bg-[#FDE047] text-[#09080D] cursor-pointer"
            >
              {loading ? "Menyimpan..." : "Simpan Password Baru"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#09080D]" />}>
      <ResetPasswordForm />
    </Suspense>
  );
}
