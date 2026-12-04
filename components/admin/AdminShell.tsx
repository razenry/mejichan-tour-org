"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Skeleton } from "@/components/ui/Skeleton";
import {
  Activity,
  Check,
  Copy,
  ExternalLink,
  Radio,
  Sparkles,
  Trophy,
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
  loading?: boolean;
}

const MODE_LABELS: Record<string, string> = {
  idle: "IDLE",
  lobby: "LOBBY",
  pre_race_spotlight: "BIG 3 (PRE)",
  live: "LIVE RACE",
  result: "RESULT",
  post_race_spotlight: "TOP 3",
  standings: "STANDINGS",
  next_match: "NEXT MATCH",
  profile: "PROFILE",
  spotlight: "SPOTLIGHT",
};

export function AdminShell({
  children,
  tournament,
  currentGroup,
  currentMatch,
  overlayMode,
  loading = false,
}: AdminShellProps) {
  const pathname = usePathname();
  const [copiedMaster, setCopiedMaster] = useState(false);

  const navItems = [
    {
      label: "Broadcast Control",
      hint: "Mejichan, scenes & results",
      href: "/admin/race-control",
      icon: Activity,
      active: pathname.startsWith("/admin/race-control"),
    },
    {
      label: "OBS Overlays",
      hint: "Preview, URLs & layout",
      href: "/admin/overlay",
      icon: Radio,
      active: pathname.startsWith("/admin/overlay"),
    },
    {
      label: "Tournament Setup",
      hint: "Events, tracks & teams",
      href: "/admin/tournaments",
      icon: Trophy,
      active: pathname.startsWith("/admin/tournaments"),
    },
  ];

  const copyMasterUrl = () => {
    if (!tournament || typeof window === "undefined") return;
    navigator.clipboard.writeText(`${window.location.origin}/overlay/${tournament.id}`);
    setCopiedMaster(true);
    setTimeout(() => setCopiedMaster(false), 2000);
  };

  const formattedMode = overlayMode
    ? (MODE_LABELS[overlayMode] ?? overlayMode.toUpperCase())
    : "IDLE";

  return (
    <div className="min-h-screen flex bg-[#09080D] text-white">
      {/* Persistent Left Sidebar */}
      <aside className="w-60 flex flex-col shrink-0 fixed inset-y-0 left-0 z-30 bg-[#12101A] border-r border-[#2A253D]">
        {/* Brand */}
        <div className="h-14 px-4 flex items-center gap-2.5 border-b border-[#2A253D]">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-[#FACC15] text-[#09080D] shadow-md shadow-amber-400/20">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <span className="font-black text-sm tracking-tight font-display block leading-none text-white">
              MEJICHAN STUDIO
            </span>
            <span className="text-[10px] tracking-widest uppercase font-bold block mt-0.5 text-[#FACC15]/80">
              OBS Overlay Control
            </span>
          </div>
        </div>

        {/* Focused 3-Item Sidebar Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all ${
                  item.active
                    ? "bg-[#1E192E] text-[#FACC15] border border-[#FACC15]/50 shadow-sm shadow-amber-400/10"
                    : "text-zinc-400 border border-transparent hover:bg-white/[0.04] hover:text-white"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-extrabold leading-tight truncate">
                    {item.label}
                  </div>
                  <div
                    className={`text-[10px] truncate mt-0.5 ${
                      item.active ? "text-amber-200/75" : "text-zinc-500"
                    }`}
                  >
                    {item.hint}
                  </div>
                </div>
              </Link>
            );
          })}
        </nav>

        {/* Bottom OBS Quick-Access Card */}
        <div className="p-3 space-y-2 border-t border-[#2A253D] bg-[#161321]">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold uppercase tracking-wider text-zinc-400">
              Active Scene
            </span>
            <div className="flex items-center gap-1.5">
              {loading ? (
                <Skeleton className="h-3.5 w-14" />
              ) : (
                <>
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-[10px] font-mono font-extrabold text-[#FACC15]">
                    {formattedMode}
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
              <button
                type="button"
                onClick={copyMasterUrl}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-extrabold bg-[#FACC15] hover:bg-[#FDE047] text-[#09080D] transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  {copiedMaster ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedMaster ? "URL Copied!" : "Copy Master OBS URL"}</span>
                </span>
              </button>

              <a
                href={`/overlay/${tournament.id}`}
                target="_blank"
                rel="noreferrer"
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-[#12101A] hover:bg-white/[0.06] border border-[#2A253D] text-zinc-200 transition-colors"
              >
                <span>Open Overlay Preview</span>
                <ExternalLink className="w-3 h-3 text-zinc-400" />
              </a>
            </div>
          ) : null}
        </div>
      </aside>

      {/* Main Wrapper */}
      <div className="flex-1 flex flex-col pl-60 min-w-0">
        {/* Persistent Top Header */}
        <header className="h-14 sticky top-0 z-20 px-6 flex items-center justify-between gap-4 bg-[#12101A]/95 backdrop-blur border-b border-[#2A253D]">
          {/* Left: Tournament / Match Context */}
          <div className="flex items-center gap-2 min-w-0">
            {loading ? (
              <div className="flex items-center gap-2" role="status" aria-busy="true">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-4 w-28" />
              </div>
            ) : tournament ? (
              <div className="flex items-center gap-2 text-xs min-w-0">
                <span className="font-black font-display truncate text-white">
                  {tournament.name}
                </span>

                {currentGroup && (
                  <>
                    <span className="text-[#2A253D]">•</span>
                    <span className="font-semibold truncate text-zinc-400">
                      {currentGroup.name}
                    </span>
                  </>
                )}

                {currentMatch && (
                  <>
                    <span className="text-[#2A253D]">•</span>
                    <span className="font-mono font-bold truncate text-[#FACC15]">
                      M{currentMatch.matchNumber} ({currentMatch.trackName} {currentMatch.distance}m)
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase shrink-0 ${
                        currentMatch.status === "Live"
                          ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                          : "bg-[#191624] text-zinc-400 border border-[#2A253D]"
                      }`}
                    >
                      {currentMatch.status}
                    </span>
                  </>
                )}
              </div>
            ) : (
              <span className="text-xs text-zinc-400">No active tournament yet</span>
            )}
          </div>

          {/* Right Header Quick Actions */}
          <div className="flex items-center gap-2 shrink-0">
            {tournament && (
              <>
                <Link
                  href="/admin/overlay"
                  className="px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 bg-[#191624] hover:bg-white/[0.08] border border-[#2A253D] text-zinc-200 transition-colors"
                >
                  <Radio className="w-3.5 h-3.5 text-[#FACC15]" />
                  <span>OBS Sources</span>
                </Link>
                <a
                  href={`/overlay/${tournament.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 bg-[#FACC15]/15 hover:bg-[#FACC15]/25 border border-[#FACC15]/40 text-[#FACC15] transition-colors"
                >
                  <span>Live Overlay</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </>
            )}
          </div>
        </header>

        {/* Page Content */}
        <div className="flex-1 p-6">{children}</div>
      </div>
    </div>
  );
}
