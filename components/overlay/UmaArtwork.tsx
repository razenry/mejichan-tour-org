"use client";

import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";

interface UmaArtworkProps {
  /** Ordered list of candidate image URLs; advances automatically on load error */
  urls: Array<string | null | undefined>;
  alt: string;
  className?: string;
  style?: CSSProperties;
  fallback?: ReactNode;
  draggable?: boolean;
}

/**
 * Resilient Uma Musume artwork renderer for OBS overlays & operator dashboards.
 * Uses native <img> with automatic cascading fallback across standee -> portrait ->
 * default outfit -> DB image -> custom fallback icon, avoiding Next.js Image proxy
 * failures when a costume variant asset does not exist upstream.
 */
export function UmaArtwork({
  urls,
  alt,
  className = "",
  style,
  fallback = null,
  draggable = false,
}: UmaArtworkProps) {
  const cleanUrls = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const u of urls) {
      if (!u) continue;
      const trimmed = u.trim();
      if (!trimmed || seen.has(trimmed)) continue;
      seen.add(trimmed);
      out.push(trimmed);
    }
    return out;
  }, [urls]);

  const urlKey = cleanUrls.join("|");
  const [index, setIndex] = useState(0);

  useEffect(() => {
    setIndex(0);
  }, [urlKey]);

  const activeSrc = cleanUrls[index];

  if (!activeSrc) {
    return <>{fallback}</>;
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={activeSrc}
      alt={alt}
      className={className}
      style={style}
      draggable={draggable}
      loading="eager"
      decoding="async"
      onError={() => {
        setIndex((prev) => prev + 1);
      }}
    />
  );
}
