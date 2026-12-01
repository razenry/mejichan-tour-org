import { AlertTriangle, RefreshCw } from "lucide-react";

/** Base shimmer block. Uses theme tokens so it works in every theme (incl. Dark). */
export function Skeleton({
  className = "",
  style,
}: {
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-lg ${className}`}
      style={{ backgroundColor: "var(--theme-border)", opacity: 0.7, ...style }}
    />
  );
}

/** Wrapper that announces loading to screen readers AND shows a visible label. */
export function LoadingRegion({
  label = "Memuat data…",
  children,
}: {
  label?: string;
  children: React.ReactNode;
}) {
  return (
    <div role="status" aria-busy="true" aria-live="polite" className="space-y-4">
      <div
        className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-bold"
        style={{
          backgroundColor: "var(--theme-secondary)",
          color: "var(--theme-primary-deep)",
          border: "1px solid var(--theme-border)",
        }}
      >
        <RefreshCw className="w-3 h-3 animate-spin" />
        <span>{label}</span>
      </div>
      {children}
    </div>
  );
}

function Panel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-xl p-5 space-y-3 ${className}`}
      style={{
        backgroundColor: "var(--theme-surface)",
        border: "1px solid var(--theme-border)",
      }}
    >
      {children}
    </div>
  );
}

export function PanelSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <Panel>
      <Skeleton className="h-4 w-1/3" />
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-10 w-full" />
      ))}
    </Panel>
  );
}

export function PreviewSkeleton({ label = "Memuat preview overlay…" }: { label?: string }) {
  return (
    <div
      className="absolute inset-0 flex flex-col items-center justify-center gap-2"
      style={{ backgroundColor: "var(--theme-surface-muted)" }}
      role="status"
      aria-busy="true"
    >
      <RefreshCw className="w-5 h-5 animate-spin" style={{ color: "var(--theme-primary-deep)" }} />
      <span className="text-[11px] font-bold" style={{ color: "var(--theme-text-muted)" }}>
        {label}
      </span>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <LoadingRegion label="Memuat dashboard…">
      <Panel>
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-7 w-2/3" />
        <Skeleton className="h-3 w-1/2" />
      </Panel>
      <Panel>
        <Skeleton className="h-4 w-48" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {Array.from({ length: 9 }).map((_, i) => (
            <Skeleton key={i} className="h-12" />
          ))}
        </div>
      </Panel>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-6">
          <PanelSkeleton rows={3} />
          <PanelSkeleton rows={2} />
        </div>
        <div className="lg:col-span-5">
          <Panel>
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="w-full" style={{ aspectRatio: "16 / 9" }} />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
          </Panel>
        </div>
      </div>
    </LoadingRegion>
  );
}

export function TournamentsSkeleton() {
  return (
    <LoadingRegion label="Memuat turnamen, grup, dan tim…">
      <Panel>
        <Skeleton className="h-6 w-1/3" />
        <Skeleton className="h-3 w-1/2" />
      </Panel>
      <div className="flex gap-2">
        <Skeleton className="h-9 w-44" />
        <Skeleton className="h-9 w-44" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <PanelSkeleton rows={3} />
        <PanelSkeleton rows={4} />
      </div>
    </LoadingRegion>
  );
}

export function MatchesSkeleton() {
  return (
    <LoadingRegion label="Memuat data pertandingan…">
      <Panel>
        <div className="flex gap-3 flex-wrap">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-8 w-56" />
        </div>
      </Panel>
      <div className="flex gap-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-32" />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-4">
          <PanelSkeleton rows={2} />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Panel key={i}>
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-8" />
                <Skeleton className="h-8" />
              </Panel>
            ))}
          </div>
        </div>
        <div className="lg:col-span-4">
          <PanelSkeleton rows={2} />
        </div>
      </div>
    </LoadingRegion>
  );
}

export function OverlaySettingsSkeleton() {
  return (
    <LoadingRegion label="Memuat pengaturan overlay…">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-5">
          <PanelSkeleton rows={3} />
          <PanelSkeleton rows={2} />
          <PanelSkeleton rows={3} />
        </div>
        <div className="lg:col-span-5">
          <Panel>
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="w-full" style={{ aspectRatio: "16 / 9" }} />
            <Skeleton className="h-9 w-full" />
          </Panel>
        </div>
      </div>
    </LoadingRegion>
  );
}

/** Full-page skeleton (sidebar + header + content) for route-level loading.tsx. */
export function AdminShellSkeleton({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="min-h-screen flex"
      style={{ backgroundColor: "var(--theme-bg)", color: "var(--theme-text)" }}
    >
      <aside
        className="w-60 fixed inset-y-0 left-0 p-3 space-y-3"
        style={{
          backgroundColor: "var(--theme-surface)",
          borderRight: "1px solid var(--theme-border)",
        }}
      >
        <Skeleton className="h-10 w-full" />
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-full" />
        ))}
      </aside>
      <div className="flex-1 pl-60 min-w-0">
        <header
          className="h-14 px-6 flex items-center"
          style={{
            backgroundColor: "var(--theme-surface)",
            borderBottom: "1px solid var(--theme-border)",
          }}
        >
          <Skeleton className="h-4 w-64" />
        </header>
        <div className="p-6 max-w-7xl mx-auto">{children}</div>
      </div>
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-2xl p-8 text-center space-y-3"
      style={{
        backgroundColor: "var(--theme-surface)",
        border: "1.5px solid var(--theme-coral)",
      }}
    >
      <AlertTriangle className="w-8 h-8 mx-auto" style={{ color: "var(--theme-coral)" }} />
      <h2 className="text-sm font-black font-display">Gagal memuat data</h2>
      <p className="text-xs" style={{ color: "var(--theme-text-muted)" }}>
        {message}. Ini bukan berarti data kosong — coba muat ulang.
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer"
        style={{
          backgroundColor: "var(--theme-primary-deep)",
          color: "var(--theme-primary-fg)",
        }}
      >
        <RefreshCw className="w-3.5 h-3.5" />
        <span>Coba Lagi</span>
      </button>
    </div>
  );
}
