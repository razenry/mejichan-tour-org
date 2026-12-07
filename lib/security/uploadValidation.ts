/**
 * Strict image URL & upload payload validator.
 * Rejects SVG data URLs (inline script XSS vector), javascript:/vbscript: schemes,
 * and oversized inline data URIs.
 */

const MAX_DATA_URL_LENGTH = 500_000; // ~375KB binary raster image max
const ALLOWED_DATA_PREFIXES = [
  "data:image/png;base64,",
  "data:image/jpeg;base64,",
  "data:image/jpg;base64,",
  "data:image/webp;base64,",
  "data:image/gif;base64,",
];

export function validateSafeImageUrl(
  raw: string | null | undefined,
): { ok: true; value: string | null } | { ok: false; error: string } {
  if (raw === null || raw === undefined) return { ok: true, value: null };
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: null };

  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith("javascript:") ||
    lower.startsWith("vbscript:") ||
    lower.startsWith("data:text/") ||
    lower.startsWith("data:image/svg")
  ) {
    return {
      ok: false,
      error: "Format gambar tidak diizinkan (SVG/script data URL ditolak demi keamanan).",
    };
  }

  if (lower.startsWith("data:")) {
    if (trimmed.length > MAX_DATA_URL_LENGTH) {
      return { ok: false, error: "Ukuran gambar data URL melebihi batas 500 KB." };
    }
    const validPrefix = ALLOWED_DATA_PREFIXES.some((p) => lower.startsWith(p));
    if (!validPrefix) {
      return { ok: false, error: "Hanya gambar PNG, JPG, WebP, atau GIF yang diizinkan." };
    }
    return { ok: true, value: trimmed };
  }

  if (trimmed.startsWith("/")) {
    if (trimmed.startsWith("//")) {
      return { ok: false, error: "URL relatif tidak valid." };
    }
    return { ok: true, value: trimmed };
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return { ok: false, error: "Protokol URL gambar harus HTTP atau HTTPS." };
    }
    return { ok: true, value: trimmed };
  } catch {
    return { ok: false, error: "Format URL gambar tidak valid." };
  }
}
