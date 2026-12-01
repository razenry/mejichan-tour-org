"use client";

import { memo, useEffect, useRef, useState } from "react";
import { getCanvasDimensions } from "@/lib/overlayLayout";
import { markOverlayPreviewChecked } from "@/components/admin/SetupChecklist";
import { PreviewSkeleton } from "@/components/ui/Skeleton";

interface OverlayPreviewFrameProps {
  src: string;
  canvasPreset?: "1080p" | "720p" | "vertical";
  badgeLabel?: string;
  matchId?: string | null;
  refreshKey?: string | number;
  title?: string;
}

interface PreviewIframeProps {
  src: string;
  width: number;
  height: number;
  scale: number;
  title: string;
}

/** Keyed by src/refreshKey by the parent, so `loaded` resets naturally on every reload. */
function PreviewIframe({ src, width, height, scale, title }: PreviewIframeProps) {
  const [loaded, setLoaded] = useState(false);
  return (
    <>
      <iframe
        src={src}
        loading="lazy"
        onLoad={() => setLoaded(true)}
        className="origin-top-left border-0 pointer-events-none block"
        style={{
          width: `${width}px`,
          height: `${height}px`,
          transform: `scale(${scale})`,
          opacity: loaded ? 1 : 0,
          transition: "opacity 150ms",
        }}
        title={title}
      />
      {!loaded && <PreviewSkeleton />}
    </>
  );
}

function OverlayPreviewFrameBase({
  src,
  canvasPreset = "1080p",
  badgeLabel,
  matchId,
  refreshKey,
  title = "OBS Live Preview",
}: OverlayPreviewFrameProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(0.28);

  const { width, height } = getCanvasDimensions(canvasPreset);

  useEffect(() => {
    if (matchId) {
      markOverlayPreviewChecked(matchId);
    }
  }, [matchId, src]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateScale = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) {
        setScale(rect.width / width);
      }
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(el);
    return () => observer.disconnect();
  }, [width]);

  return (
    <div
      ref={containerRef}
      className="relative w-full rounded-xl overflow-hidden obs-transparency-grid"
      style={{
        aspectRatio: `${width} / ${height}`,
        maxHeight: canvasPreset === "vertical" ? "520px" : undefined,
        border: "1.5px solid var(--theme-border)",
      }}
    >
      <PreviewIframe
        key={`${src}|${refreshKey ?? ""}|${canvasPreset}`}
        src={src}
        width={width}
        height={height}
        scale={scale}
        title={title}
      />

      <div className="absolute top-2 right-2 flex items-center gap-1.5">
        <span
          className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold shadow-xs"
          style={{
            backgroundColor: "var(--theme-surface)",
            color: "var(--theme-text)",
            border: "1px solid var(--theme-border)",
          }}
        >
          {width}×{height}
        </span>
        {badgeLabel && (
          <span
            className="px-2 py-0.5 rounded-md text-[10px] font-mono font-extrabold uppercase shadow-xs"
            style={{
              backgroundColor: "var(--theme-primary-deep)",
              color: "var(--theme-primary-fg)",
            }}
          >
            {badgeLabel}
          </span>
        )}
      </div>
    </div>
  );
}

export const OverlayPreviewFrame = memo(OverlayPreviewFrameBase);
