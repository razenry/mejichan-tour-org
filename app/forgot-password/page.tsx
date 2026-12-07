"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Mail, Send } from "lucide-react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || "Permintaan gagal.");
        return;
      }
      setMessage(data.message || "Jika email terdaftar, tautan reset password telah dikirim.");
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#09080D] text-white px-4">
      <div className="w-full max-w-md rounded-2xl bg-[#12101A] border border-[#2A253D] p-7 space-y-5">
        <div>
          <h1 className="font-black font-display text-lg text-white">Lupa Password</h1>
          <p className="text-xs text-zinc-400 mt-1">
            Masukkan email akun Anda untuk menerima token reset password.
          </p>
        </div>

        {message && (
          <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-xs">
            {message}
          </div>
        )}
        {error && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <Mail className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="email@domain.com"
              className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#191624] border border-[#2A253D] focus:border-[#FACC15] focus:outline-none text-sm text-white"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl font-extrabold text-sm bg-[#FACC15] hover:bg-[#FDE047] text-[#09080D] flex items-center justify-center gap-2 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>{loading ? "Mengirim..." : "Kirim Tautan Reset"}</span>
          </button>
        </form>

        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-400 hover:text-white"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Login
        </Link>
      </div>
    </div>
  );
}
