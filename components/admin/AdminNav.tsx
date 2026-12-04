"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Trophy,
  LayoutDashboard,
  Swords,
  Radio,
  ExternalLink,
  Sparkles,
  Copy,
  Check,
  X,
  Layers,
  Flame,
  Users,
  Activity,
} from "lucide-react";

interface AdminNavProps {
  tournamentId?: string;
  tournamentName?: string;
  liveMode?: string;
}

export function AdminNav({ tournamentId, tournamentName, liveMode }: AdminNavProps) {
  const pathname = usePathname();
  const [overlayHubOpen, setOverlayHubOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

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
  ];

  const getFullUrl = (path: string) => {
    if (typeof window !== "undefined") {
      return `${window.location.origin}${path}`;
    }
    return `http://localhost:3000${path}`;
  };

  const copyToClipboard = (key: string, path: string) => {
    const url = getFullUrl(path);
    navigator.clipboard.writeText(url);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2500);
  };

  return (
    <>
      <header className="border-b border-[#2A253D] bg-[#09080D]/95 backdrop-blur sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Left: Brand & Navigation */}
          <div className="flex items-center gap-6">
            <Link href="/admin/dashboard" className="flex items-center gap-2.5 group">
              <div className="w-9 h-9 rounded bg-gradient-to-br from-amber-300 via-amber-500 to-yellow-600 p-0.5 flex items-center justify-center shadow-lg shadow-amber-950/40">
                <div className="w-full h-full bg-[#12101A] rounded flex items-center justify-center">
                  <Sparkles className="w-5 h-5 text-amber-400 group-hover:rotate-12 transition-transform" />
                </div>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold tracking-wider text-base text-white font-display">
                    UMA CONTROL
                  </span>
                  <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-400/20 text-amber-300 border border-amber-400/30">
                    BROADCAST
                  </span>
                </div>
                <p className="text-[10px] text-zinc-400 -mt-0.5 tracking-wide">
                  Tournament & OBS Production System
                </p>
              </div>
            </Link>

            {/* Navigation Links */}
            <nav className="hidden md:flex items-center gap-1 ml-4 pl-4 border-l border-[#2A253D]">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded text-sm font-semibold transition-all ${
                      item.active
                        ? "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                        : "text-zinc-300 hover:text-white hover:bg-white/5"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Right: Tournament Context & OBS Overlay Hub Button */}
          <div className="flex items-center gap-3">
            {tournamentName && (
              <div className="hidden sm:flex flex-col items-end mr-1">
                <span className="text-[10px] uppercase tracking-wider text-zinc-400 font-medium">
                  Active Tournament
                </span>
                <span className="text-xs font-bold text-amber-300 truncate max-w-[200px]">
                  {tournamentName}
                </span>
              </div>
            )}

            {/* Realtime Live Pulse */}
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#12101A] border border-[#2A253D] text-xs">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span className="text-zinc-300 text-[11px] font-semibold tracking-wide">
                REALTIME SYNC
              </span>
              {liveMode && (
                <span className="ml-1 px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold uppercase">
                  {liveMode}
                </span>
              )}
            </div>

            {/* OBS Overlay Direct Access Hub Button */}
            {tournamentId && (
              <button
                onClick={() => setOverlayHubOpen(true)}
                className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-black text-xs font-extrabold transition-all shadow-md shadow-amber-950/40 cursor-pointer"
              >
                <Radio className="w-4 h-4" />
                <span>OBS Browser Sources</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Accessible OBS Overlay Hub Modal */}
      {overlayHubOpen && tournamentId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-xl bg-[#09080D] border-2 border-[#2A253D] shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="px-6 py-4 border-b border-[#2A253D] bg-[#12101A] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded bg-amber-500/20 flex items-center justify-center border border-amber-500/40">
                  <Radio className="w-4 h-4 text-amber-400" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white font-display">
                    OBS Studio Browser Source Hub
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Copy URLs or open directly. All sources auto-sync in real time.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setOverlayHubOpen(false)}
                className="p-1.5 text-zinc-400 hover:text-white rounded-md hover:bg-white/10 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content: Modular Parts + Full Screen Overlays */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Category 1: Modular Overlay Parts */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 pb-1 border-b border-[#2A253D]">
                  <Layers className="w-4 h-4 text-amber-400" />
                  <h4 className="text-xs font-black text-amber-300 uppercase tracking-wider font-display">
                    Modular Overlay Parts (Separate OBS Sources)
                  </h4>
                </div>

                <div className="space-y-2.5">
                  {[
                    {
                      key: "header",
                      title: "1. Tournament Header Banner",
                      desc: "Tournament name, day, stage, group & match number",
                      path: `/overlay/${tournamentId}/header`,
                      suggestedRes: "Auto / Top Banner",
                      icon: Trophy,
                    },
                    {
                      key: "track",
                      title: "2. Track & Conditions Detail",
                      desc: "Course, distance, race type, weather condition & track condition",
                      path: `/overlay/${tournamentId}/track`,
                      suggestedRes: "Compact Widget",
                      icon: Flame,
                    },
                    {
                      key: "roster",
                      title: "3. Participants & Uma Roster",
                      desc: "3 teams side-by-side, player names, and 3 Uma per player with gate badges",
                      path: `/overlay/${tournamentId}/roster`,
                      suggestedRes: "1920×250 (Bottom Panel)",
                      icon: Users,
                    },
                  ].map((item) => {
                    const isCopied = copiedKey === item.key;
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.key}
                        className="p-3.5 rounded-lg bg-[#12101A] border border-[#2A253D] flex items-center justify-between gap-4 hover:border-amber-400/40 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded bg-[#191624] border border-[#2A253D] flex items-center justify-center flex-shrink-0 text-amber-400">
                            <Icon className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h5 className="text-xs font-bold text-white font-display">
                                {item.title}
                              </h5>
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-zinc-800 text-zinc-400 font-mono">
                                {item.suggestedRes}
                              </span>
                            </div>
                            <p className="text-[11px] text-zinc-400 truncate max-w-md">
                              {item.desc}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 flex-shrink-0">
                          <button
                            onClick={() => copyToClipboard(item.key, item.path)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#191624] hover:bg-amber-400/20 text-zinc-200 hover:text-amber-300 border border-[#2A253D] text-xs font-bold transition-colors cursor-pointer"
                          >
                            {isCopied ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                                <span className="text-emerald-400">Copied!</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5 text-zinc-400" />
                                <span>Copy URL</span>
                              </>
                            )}
                          </button>

                          <a
                            href={item.path}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1.5 rounded bg-[#191624] hover:bg-white/10 text-zinc-400 hover:text-white border border-[#2A253D]"
                            title="Open in new tab"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Category 2: Full Screen Overlays */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 pb-1 border-b border-[#2A253D]">
                  <Radio className="w-4 h-4 text-amber-400" />
                  <h4 className="text-xs font-black text-amber-300 uppercase tracking-wider font-display">
                    Full-Screen 1920×1080 Overlays
                  </h4>
                </div>

                <div className="space-y-2.5">
                  {[
                    {
                      key: "auto",
                      title: "🌟 Auto-Switch Dynamic (Recommended)",
                      desc: "Switches automatically between Idle, Lobby, Spotlight, Race, and Results",
                      path: `/overlay/${tournamentId}`,
                      badge: "1 Source For All Modes",
                    },
                    {
                      key: "idle",
                      title: "Idle / Intermission Mode",
                      desc: "Tournament branding, upcoming match, announcement & standings",
                      path: `/overlay/${tournamentId}/idle`,
                      badge: "Default Standby",
                    },
                    {
                      key: "lobby",
                      title: "Lobby Mode",
                      desc: "Pre-race broadcast presentation with conditions and Mejichan/team lineups",
                      path: `/overlay/${tournamentId}/lobby`,
                      badge: "Fixed Mode",
                    },
                    {
                      key: "big-three",
                      title: "Spotlight Big Three",
                      desc: "Pre-Race featured Big Three & Post-Race Top 3 podium showcase",
                      path: `/overlay/${tournamentId}/big-three`,
                      badge: "Big Three",
                    },
                    {
                      key: "live",
                      title: "Live Race Mode",
                      desc: "Transparent center for gameplay with top event header and bottom roster",
                      path: `/overlay/${tournamentId}/live`,
                      badge: "Gameplay Transparent",
                    },
                    {
                      key: "result",
                      title: "Result & Standings Mode",
                      desc: "Team point totals and individual finish rankings",
                      path: `/overlay/${tournamentId}/result`,
                      badge: "Leaderboard",
                    },
                    {
                      key: "profile",
                      title: "Uma Profile Spotlight",
                      desc: "Spotlight view for single Uma Musume character with verified data",
                      path: `/overlay/${tournamentId}/profile`,
                      badge: "Spotlight",
                    },
                    {
                      key: "standings",
                      title: "Tournament Standings",
                      desc: "Live cumulative team & player points from confirmed official results",
                      path: `/overlay/${tournamentId}/standings`,
                      badge: "Standings",
                    },
                    {
                      key: "next-match",
                      title: "Next Match Introduction",
                      desc: "Upcoming match preview with track, distance & conditions",
                      path: `/overlay/${tournamentId}/next-match`,
                      badge: "Intermission",
                    },
                  ].map((item) => {
                    const isCopied = copiedKey === item.key;
                    return (
                      <div
                        key={item.key}
                        className="p-3.5 rounded-lg bg-[#12101A] border border-[#2A253D] flex items-center justify-between gap-4 hover:border-amber-400/40 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h5 className="text-xs font-bold text-white font-display">
                              {item.title}
                            </h5>
                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-400/10 text-amber-300 border border-amber-400/20 font-bold">
                              {item.badge}
                            </span>
                          </div>
                          <p className="text-[11px] text-zinc-400 truncate max-w-md">
                            {item.desc}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 flex-shrink-0">
                          <button
                            onClick={() => copyToClipboard(item.key, item.path)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#191624] hover:bg-amber-400/20 text-zinc-200 hover:text-amber-300 border border-[#2A253D] text-xs font-bold transition-colors cursor-pointer"
                          >
                            {isCopied ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                                <span className="text-emerald-400">Copied!</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5 text-zinc-400" />
                                <span>Copy URL</span>
                              </>
                            )}
                          </button>

                          <a
                            href={item.path}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1.5 rounded bg-[#191624] hover:bg-white/10 text-zinc-400 hover:text-white border border-[#2A253D]"
                            title="Open in new tab"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-3 border-t border-[#2A253D] bg-[#12101A] flex items-center justify-between text-xs text-zinc-400">
              <span>Set Width: 1920, Height: 1080 in OBS Studio Browser Source properties.</span>
              <button
                onClick={() => setOverlayHubOpen(false)}
                className="px-4 py-1.5 rounded bg-zinc-800 hover:bg-zinc-700 text-white font-semibold text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
