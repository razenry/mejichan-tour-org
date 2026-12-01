"use client";

import { useRef, useState } from "react";
import { Upload, Trash2, ImageIcon } from "lucide-react";

interface TeamLogoUploadProps {
  value: string | null;
  onChange: (nextLogoDataUrl: string | null) => void;
  label?: string;
}

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5MB raw input limit
const MAX_DIMENSION = 160; // crisp & lightweight for overlay badges

async function compressImageToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("File harus berupa gambar (PNG, JPG, WebP, atau GIF).");
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error("Ukuran file maksimal 5MB.");
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.readAsDataURL(file);
  });

  // SVGs stay crisp as-is if small
  if (file.type === "image/svg+xml" && rawDataUrl.length < 120_000) {
    return rawDataUrl;
  }

  return new Promise<string>((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => {
      const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width || 1, img.height || 1));
      const targetW = Math.max(1, Math.round(img.width * scale));
      const targetH = Math.max(1, Math.round(img.height * scale));

      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }
      ctx.clearRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);

      // Prefer WebP (keeps transparency & tiny size), fallback to PNG
      const webp = canvas.toDataURL("image/webp", 0.9);
      if (webp.startsWith("data:image/webp")) {
        resolve(webp);
      } else {
        resolve(canvas.toDataURL("image/png"));
      }
    };
    img.onerror = () => reject(new Error("Gambar tidak valid atau rusak."));
    img.src = rawDataUrl;
  });
}

export function TeamLogoUpload({
  value,
  onChange,
  label = "Logo Tim (File Gambar)",
}: TeamLogoUploadProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setProcessing(true);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      onChange(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memproses gambar.");
    } finally {
      setProcessing(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-1.5">
      <label className="block text-[11px] font-bold uppercase tracking-wider">
        {label}
      </label>

      <div
        className="flex items-center gap-3 p-2.5 rounded-xl"
        style={{
          backgroundColor: "var(--theme-surface)",
          border: "1px solid var(--theme-border)",
        }}
      >
        {/* Preview box */}
        <div
          className="w-11 h-11 rounded-lg overflow-hidden shrink-0 flex items-center justify-center"
          style={{
            backgroundColor: "var(--theme-surface-muted)",
            border: "1px solid var(--theme-border)",
          }}
        >
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={value}
              alt="Team Logo Preview"
              className="w-full h-full object-contain p-0.5"
            />
          ) : (
            <ImageIcon className="w-5 h-5" style={{ color: "var(--theme-text-muted)" }} />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={processing}
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: "var(--theme-secondary)",
                color: "var(--theme-primary-deep)",
                border: "1px solid var(--theme-primary)",
              }}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{processing ? "Memproses…" : value ? "Ganti Logo" : "Pilih File Logo"}</span>
            </button>

            {value && (
              <button
                type="button"
                onClick={() => onChange(null)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                style={{
                  backgroundColor: "var(--theme-surface-muted)",
                  color: "var(--theme-coral)",
                  border: "1px solid var(--theme-border)",
                }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Hapus</span>
              </button>
            )}
          </div>
          <p className="text-[10px] mt-1" style={{ color: "var(--theme-text-muted)" }}>
            PNG, JPG, WebP, atau SVG (otomatis dikompresi agar ringan di OBS).
          </p>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
          onChange={handleFileChange}
          className="hidden"
        />
      </div>

      {error && (
        <p className="text-[11px] font-semibold" style={{ color: "var(--theme-coral)" }}>
          {error}
        </p>
      )}
    </div>
  );
}
