"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeCustomizerModal } from "@/components/admin/ThemeCustomizerModal";
import { OnboardingModal } from "@/components/admin/OnboardingModal";
import { Skeleton } from "@/components/ui/Skeleton";
import {
  LayoutDashboard,
  Trophy,
  Swords,
  Radio,
  ExternalLink,
  Sparkles,
  CheckCircle2,
  RefreshCw,
  Eye,
  Palette,
  BookOpen,
  Activity,
} from "lucide-react";

interface AdminShellProps {
  children: React.ReactNode;
  tournament?: {
    id: string;
    name: string;
    day?: string | null;
    stage?: string | null;
    status: string;
  } | null;
  currentGroup?: {
    id: string;
    name: string;
  } | null;
  currentMatch?: {
    id: string;
    matchNumber: number;
    title?: string | null;
    status: string;
    raceType: string;
    trackName: string;
    distance: number;
  } | null;
  overlayMode?: string;
  isMatchPublished?: boolean;
  onPublishMatch?: () => void;
  publishing?: boolean;
  loading?: boolean;
}

export function AdminShell({
  children,
  tournament,
  currentGroup,
  currentMatch,
  overlayMode,
  isMatchPublished,
  onPublishMatch,
  publishing,
  loading = false,
}: AdminShellProps) {
  const pathname = usePathname();
  const [themeModalOpen, setThemeModalOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const navItems = [
    {
      label: "Dashboard",
      href: "/admin/dashboard",
      icon: LayoutDashboard,
      active: pathname === "/admin/dashboard",
    },
    {
      label: "Tournaments",
      href: "/admin/tournaments",
      icon: Trophy,
      active: pathname.startsWith("/admin/tournaments"),
    },
    {
      label: "Match Control",
      href: "/admin/matches",
      icon: Swords,
      active: pathname.startsWith("/admin/matches"),
    },
    {
      label: "Race Control",
      href: "/admin/race-control",
      icon: Activity,
      active: pathname.startsWith("/admin/race-control"),
    },
    {
      label: "Profiles & Spotlight",
      href: "/admin/spotlight",
      icon: Sparkles,
      active: pathname.startsWith("/admin/spotlight"),
    },
    {
      label: "Overlay Control",
      href: "/admin/overlay",
      icon: Radio,
      active: pathname.startsWith("/admin/overlay"),
    },
  ];

  return (
    <div
      className="min-h-screen flex transition-colors"
      style={{
        backgroundColor: "var(--theme-bg)",
        color: "var(--theme-text)",
      }}
    >
      {/* Persistent Left Sidebar */}
      <aside
        className="w-60 flex flex-col flex-shrink-0 fixed inset-y-0 left-0 z-30"
        style={{
          backgroundColor: "var(--theme-surface)",
          borderRight: "1px solid var(--theme-border)",
        }}
      >
        {/* Brand */}
        <div
          className="h-14 px-4 flex items-center gap-2.5"
          style={{ borderBottom: "1px solid var(--theme-border)" }}
        >
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
            style={{
              backgroundColor: "var(--theme-primary-deep)",
              color: "var(--theme-primary-fg)",
            }}
          >
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <span className="font-black text-sm tracking-tight font-display block leading-none">
              UMA CONTROL
            </span>
            <span
              className="text-[10px] tracking-wider uppercase font-semibold block mt-0.5"
              style={{ color: "var(--theme-text-muted)" }}
            >
              Tournament Studio
            </span>
          </div>
        </div>

        {/* Sidebar Nav */}
        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-bold transition-colors"
                style={
                  item.active
                    ? {
                        backgroundColor: "var(--theme-secondary)",
                        color: "var(--theme-primary-deep)",
                        border: "1px solid var(--theme-primary)",
                      }
                    : {
                        color: "var(--theme-text-muted)",
                        border: "1px solid transparent",
                      }
                }
              >
                <Icon className="w-4 h-4 flex-shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Bottom OBS Status / Links Widget */}
        <div
          className="p-3 space-y-2"
          style={{
            borderTop: "1px solid var(--theme-border)",
            backgroundColor: "var(--theme-surface-muted)",
          }}
        >
          <div className="flex items-center justify-between text-[11px]">
            <span
              className="font-bold uppercase tracking-wider"
              style={{ color: "var(--theme-text-muted)" }}
            >
              Live Broadcast
            </span>
            <div className="flex items-center gap-1.5">
              {loading ? (
                <Skeleton className="h-3.5 w-14" />
              ) : (
                <>
                  <span
                    className="w-2 h-2 rounded-full animate-pulse"
                    style={{ backgroundColor: "var(--theme-primary-deep)" }}
                  />
                  <span
                    className="text-[10px] font-mono font-extrabold uppercase"
                    style={{ color: "var(--theme-primary-deep)" }}
                  >
                    {overlayMode || "LOBBY"}
                  </span>
                </>
              )}
            </div>
          </div>

          {loading ? (
            <div className="space-y-1.5">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-7 w-full" />
            </div>
          ) : tournament ? (
            <div className="space-y-1.5">
              <Link
                href="/admin/overlay"
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-bold transition-colors"
                style={{
                  backgroundColor: "var(--theme-surface)",
                  border: "1px solid var(--theme-border)",
                  color: "var(--theme-primary-deep)",
                }}
              >
                <span className="flex items-center gap-1.5">
                  <Radio className="w-3.5 h-3.5" />
                  <span>Overlay Hub</span>
                </span>
                <span className="text-[10px]" style={{ color: "var(--theme-text-muted)" }}>
                  8 Sources
                </span>
              </Link>

              <a
                href={`/overlay/${tournament.id}`}
                target="_blank"
                rel="noreferrer"
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors"
                style={{
                  backgroundColor: "var(--theme-surface)",
                  border: "1px solid var(--theme-border)",
                  color: "var(--theme-text)",
                }}
              >
                <span>Open OBS Overlay</span>
                <ExternalLink className="w-3 h-3" style={{ color: "var(--theme-text-muted)" }} />
              </a>
            </div>
          ) : null}
        </div>
      </aside>

      {/* Main Wrapper */}
      <div className="flex-1 flex flex-col pl-60 min-w-0">
        {/* Persistent Top Header */}
        <header
          className="h-14 sticky top-0 z-20 px-6 flex items-center justify-between gap-4"
          style={{
            backgroundColor: "var(--theme-surface)",
            borderBottom: "1px solid var(--theme-border)",
          }}
        >
          {/* Left: Tournament / Group / Match Status */}
          <div className="flex items-center gap-2 min-w-0">
            {loading ? (
              <div className="flex items-center gap-2" role="status" aria-busy="true">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-4 w-32" />
              </div>
            ) : tournament ? (
              <div className="flex items-center gap-2 text-xs min-w-0">
                <span className="font-extrabold font-display truncate">{tournament.name}</span>

                <span style={{ color: "var(--theme-border)" }}>•</span>
                <span
                  className="font-semibold truncate"
                  style={{ color: "var(--theme-text-muted)" }}
                >
                  {currentGroup?.name || "Group A"}
                </span>

                {currentMatch && (
                  <>
                    <span style={{ color: "var(--theme-border)" }}>•</span>
                    <span
                      className="font-mono font-bold truncate"
                      style={{ color: "var(--theme-primary-deep)" }}
                    >
                      Match {currentMatch.matchNumber} ({currentMatch.raceType}{" "}
                      {currentMatch.distance}m)
                    </span>
                    <span
                      className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0"
                      style={
                        currentMatch.status === "Live"
                          ? {
                              backgroundColor: "var(--theme-coral)",
                              color: "#FFFFFF",
                            }
                          : {
                              backgroundColor: "var(--theme-surface-muted)",
                              color: "var(--theme-text-muted)",
                              border: "1px solid var(--theme-border)",
                            }
                      }
                    >
                      {currentMatch.status}
                    </span>
                  </>
                )}
              </div>
            ) : (
              <span className="text-xs" style={{ color: "var(--theme-text-muted)" }}>
                No active tournament selected
              </span>
            )}
          </div>

          {/* Right Header Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors"
              style={{
                backgroundColor: "var(--theme-surface-muted)",
                border: "1px solid var(--theme-border)",
                color: "var(--theme-text)",
              }}
              title="Open Organizer Quick-Start Guide"
            >
              <BookOpen className="w-3.5 h-3.5" style={{ color: "var(--theme-primary-deep)" }} />
              <span>Guide</span>
            </button>

            <button
              type="button"
              onClick={() => setThemeModalOpen(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors"
              style={{
                backgroundColor: "var(--theme-surface-muted)",
                border: "1px solid var(--theme-border)",
                color: "var(--theme-text)",
              }}
              title="Customize Admin Dashboard Theme"
            >
              <Palette className="w-3.5 h-3.5" style={{ color: "var(--theme-primary-deep)" }} />
              <span>Theme</span>
            </button>

            {onPublishMatch && (
              <button
                type="button"
                onClick={onPublishMatch}
                disabled={publishing || isMatchPublished}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer disabled:cursor-default"
                style={
                  isMatchPublished
                    ? {
                        backgroundColor: "var(--theme-secondary)",
                        color: "var(--theme-primary-deep)",
                        border: "1px solid var(--theme-primary)",
                      }
                    : {
                        backgroundColor: "var(--theme-primary-deep)",
                        color: "var(--theme-primary-fg)",
                      }
                }
              >
                {publishing ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : isMatchPublished ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <Radio className="w-3.5 h-3.5" />
                )}
                <span>{isMatchPublished ? "Live on OBS" : "Publish Match"}</span>
              </button>
            )}

            <Link
              href="/admin/overlay"
              className="px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors"
              style={{
                backgroundColor: "var(--theme-surface)",
                border: "1px solid var(--theme-border)",
                color: "var(--theme-text)",
              }}
            >
              <Eye className="w-3.5 h-3.5" style={{ color: "var(--theme-primary-deep)" }} />
              <span>Preview Overlay</span>
            </Link>
          </div>
        </header>

        {/* Page Content */}
        <div className="flex-1 p-6">{children}</div>
      </div>

      {/* Theme Customizer Modal */}
      <ThemeCustomizerModal
        isOpen={themeModalOpen}
        onClose={() => setThemeModalOpen(false)}
      />

      {/* First-Time & Re-openable Onboarding Modal */}
      <OnboardingModal
        forceOpen={guideOpen}
        onClose={() => setGuideOpen(false)}
      />
    </div>
  );
}
