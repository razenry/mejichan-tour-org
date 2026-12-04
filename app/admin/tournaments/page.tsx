"use client";

import { useMemo, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { useTournaments } from "@/lib/useTournaments";
import { ErrorState, TournamentsSkeleton } from "@/components/ui/Skeleton";
import { TeamLogoUpload } from "@/components/admin/TeamLogoUpload";
import { EditTeamModal, type EditableTeam } from "@/components/admin/EditTeamModal";
import {
  CheckCircle2,
  Edit2,
  Flame,
  Loader2,
  Plus,
  Radio,
  Trash2,
  Trophy,
  UserPlus,
  Users,
  X,
} from "lucide-react";

interface TeamMemberDTO {
  id: string;
  order: number;
  player: { id: string; name: string };
}

interface TeamDTO {
  id: string;
  name: string;
  shortName?: string | null;
  logoUrl?: string | null;
  color: string;
  order: number;
  members: TeamMemberDTO[];
}

interface MatchDTO {
  id: string;
  matchNumber: number;
  title: string | null;
  status: string;
  raceType: string;
  trackName: string;
  distance: number;
  surface: string;
  weather: string;
  trackCondition: string;
}

interface GroupDTO {
  id: string;
  name: string;
  order: number;
  matches: MatchDTO[];
}

interface TournamentDTO {
  id: string;
  name: string;
  day: string | null;
  stage?: string | null;
  status: string;
  groups: GroupDTO[];
  teams: TeamDTO[];
  overlaySettings?: {
    currentMatchId: string | null;
    overlayMode: string;
  } | null;
}

const RACE_TYPES = ["Sprint", "Mile", "Medium", "Long", "Dirt"] as const;
const SURFACES = ["Turf", "Dirt"] as const;
const WEATHERS = ["Sunny", "Cloudy", "Rainy", "Snowy"] as const;
const CONDITIONS = ["Firm", "Good", "Yielding", "Soft", "Heavy", "Bad"] as const;
const MATCH_STATUSES = ["Upcoming", "Ready", "Live", "Completed"] as const;

export default function TournamentSetupPage() {
  const {
    tournaments,
    loaded,
    error,
    refresh: refreshTournaments,
  } = useTournaments<TournamentDTO>(0, { compact: true });

  const [selectedTournamentId, setSelectedTournamentId] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Create tournament form
  const [showCreateTourney, setShowCreateTourney] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDay, setNewDay] = useState("Day 1");
  const [newStage, setNewStage] = useState("Group Stage");

  // Edit tournament inline
  const [editingTourney, setEditingTourney] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDay, setEditDay] = useState("");
  const [editStage, setEditStage] = useState("");
  const [editStatus, setEditStatus] = useState("Live");

  // Add group
  const [addingGroup, setAddingGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");

  // Add/edit match
  const [matchModalGroupId, setMatchModalGroupId] = useState<string | null>(null);
  const [editingMatch, setEditingMatch] = useState<MatchDTO | null>(null);
  const [mTitle, setMTitle] = useState("");
  const [mNumber, setMNumber] = useState(1);
  const [mTrack, setMTrack] = useState("Tokyo");
  const [mDistance, setMDistance] = useState(2400);
  const [mRaceType, setMRaceType] = useState<string>("Medium");
  const [mSurface, setMSurface] = useState<string>("Turf");
  const [mWeather, setMWeather] = useState<string>("Sunny");
  const [mCondition, setMCondition] = useState<string>("Firm");
  const [mStatus, setMStatus] = useState<string>("Upcoming");

  // Optional team branding
  const [showAddTeam, setShowAddTeam] = useState(false);
  const [teamName, setTeamName] = useState("");
  const [teamShort, setTeamShort] = useState("");
  const [teamColor, setTeamColor] = useState("#E11D48");
  const [teamLogo, setTeamLogo] = useState<string | null>(null);
  const [editingTeam, setEditingTeam] = useState<EditableTeam | null>(null);
  const [addingMemberTeamId, setAddingMemberTeamId] = useState<string | null>(null);
  const [memberName, setMemberName] = useState("");

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2400);
  };

  const tournament = useMemo(() => {
    return (
      tournaments.find((t) => t.id === selectedTournamentId) ||
      tournaments.find((t) => t.status === "Live") ||
      tournaments[0] ||
      null
    );
  }, [tournaments, selectedTournamentId]);

  const activeMatch = useMemo(() => {
    if (!tournament) return null;
    const all = tournament.groups.flatMap((g) => g.matches);
    return all.find((m) => m.id === tournament.overlaySettings?.currentMatchId) || all[0] || null;
  }, [tournament]);

  const handleCreateTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/tournaments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          day: newDay.trim() || "Day 1",
          stage: newStage.trim() || "Group Stage",
          status: "Live",
        }),
      });
      const json = await res.json();
      if (json.success) {
        setSelectedTournamentId(json.data.id);
        setNewName("");
        setShowCreateTourney(false);
        await refreshTournaments();
        notify("Turnamen berhasil dibuat!");
      }
    } finally {
      setBusy(false);
    }
  };

  const openEditTourney = () => {
    if (!tournament) return;
    setEditName(tournament.name);
    setEditDay(tournament.day || "Day 1");
    setEditStage(tournament.stage || "Group Stage");
    setEditStatus(tournament.status || "Live");
    setEditingTourney(true);
  };

  const handleSaveTourney = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tournament || !editName.trim()) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/tournaments/${tournament.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim(),
          day: editDay.trim() || null,
          stage: editStage.trim() || null,
          status: editStatus,
        }),
      });
      if (res.ok) {
        setEditingTourney(false);
        await refreshTournaments();
        notify("Info turnamen diperbarui.");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteTourney = async (id: string, name: string) => {
    if (!window.confirm(`Hapus turnamen "${name}" beserta semua match-nya?`)) return;
    setBusy(true);
    try {
      await fetch(`/api/tournaments/${id}`, { method: "DELETE" });
      if (selectedTournamentId === id) setSelectedTournamentId("");
      await refreshTournaments();
      notify("Turnamen dihapus.");
    } finally {
      setBusy(false);
    }
  };

  const handleAddGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tournament || !newGroupName.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tournamentId: tournament.id,
          name: newGroupName.trim(),
          order: tournament.groups.length + 1,
        }),
      });
      if (res.ok) {
        setNewGroupName("");
        setAddingGroup(false);
        await refreshTournaments();
        notify("Group ditambahkan.");
      }
    } finally {
      setBusy(false);
    }
  };

  const openAddMatch = (group: GroupDTO) => {
    setEditingMatch(null);
    setMatchModalGroupId(group.id);
    setMNumber(group.matches.length + 1);
    setMTitle(`Match ${group.matches.length + 1}`);
    setMTrack("Tokyo");
    setMDistance(2400);
    setMRaceType("Medium");
    setMSurface("Turf");
    setMWeather("Sunny");
    setMCondition("Firm");
    setMStatus("Upcoming");
  };

  const openEditMatch = (groupId: string, m: MatchDTO) => {
    setEditingMatch(m);
    setMatchModalGroupId(groupId);
    setMNumber(m.matchNumber);
    setMTitle(m.title || "");
    setMTrack(m.trackName);
    setMDistance(m.distance);
    setMRaceType(m.raceType);
    setMSurface(m.surface || "Turf");
    setMWeather(m.weather);
    setMCondition(m.trackCondition);
    setMStatus(m.status);
  };

  const handleSaveMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matchModalGroupId) return;
    setBusy(true);
    try {
      const payload = {
        groupId: matchModalGroupId,
        matchNumber: Number(mNumber) || 1,
        title: mTitle.trim() || null,
        trackName: mTrack.trim() || "Tokyo",
        distance: Math.min(4000, Math.max(800, Number(mDistance) || 2400)),
        raceType: mRaceType,
        surface: mSurface,
        weather: mWeather,
        trackCondition: mCondition,
        status: mStatus,
      };
      const res = editingMatch
        ? await fetch(`/api/matches/${editingMatch.id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
        : await fetch("/api/matches", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
      if (res.ok) {
        setMatchModalGroupId(null);
        setEditingMatch(null);
        await refreshTournaments();
        notify(editingMatch ? "Match diperbarui." : "Match ditambahkan.");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteMatch = async (matchId: string) => {
    if (!window.confirm("Hapus match ini?")) return;
    setBusy(true);
    try {
      await fetch(`/api/matches/${matchId}`, { method: "DELETE" });
      await refreshTournaments();
      notify("Match dihapus.");
    } finally {
      setBusy(false);
    }
  };

  const handleSetActiveMatch = async (matchId: string) => {
    if (!tournament) return;
    setBusy(true);
    try {
      await fetch(`/api/overlay/${tournament.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentMatchId: matchId,
          overlayThemePreset: "broadcast-dark",
        }),
      });
      await refreshTournaments();
      notify("Match aktif di OBS diperbarui!");
    } finally {
      setBusy(false);
    }
  };

  const handleAddTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tournament || !teamName.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/teams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tournamentId: tournament.id,
          name: teamName.trim(),
          shortName: teamShort.trim() || null,
          color: teamColor,
          logoUrl: teamLogo,
          order: tournament.teams.length,
        }),
      });
      if (res.ok) {
        setTeamName("");
        setTeamShort("");
        setTeamLogo(null);
        setShowAddTeam(false);
        await refreshTournaments();
        notify("Tim ditambahkan.");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteTeam = async (teamId: string, name: string) => {
    if (!window.confirm(`Hapus tim "${name}"?`)) return;
    setBusy(true);
    try {
      await fetch(`/api/teams/${teamId}`, { method: "DELETE" });
      await refreshTournaments();
      notify("Tim dihapus.");
    } finally {
      setBusy(false);
    }
  };

  const handleAddMember = async (e: React.FormEvent, teamId: string) => {
    e.preventDefault();
    if (!memberName.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/players", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: memberName.trim(), teamId }),
      });
      if (res.ok) {
        setMemberName("");
        setAddingMemberTeamId(null);
        await refreshTournaments();
        notify("Trainer ditambahkan ke tim.");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveMember = async (playerId: string) => {
    setBusy(true);
    try {
      await fetch(`/api/players/${playerId}`, { method: "DELETE" });
      await refreshTournaments();
    } finally {
      setBusy(false);
    }
  };

  if (!loaded) {
    return (
      <AdminShell loading>
        <TournamentsSkeleton />
      </AdminShell>
    );
  }

  if (error && tournaments.length === 0) {
    return (
      <AdminShell>
        <ErrorState message={error} onRetry={() => void refreshTournaments()} />
      </AdminShell>
    );
  }

  return (
    <AdminShell
      tournament={tournament}
      currentMatch={activeMatch}
      overlayMode={tournament?.overlaySettings?.overlayMode}
    >
      <div className="max-w-7xl mx-auto space-y-5 pb-14">
        {/* Header */}
        <div className="rounded-2xl bg-[#12101A] border border-[#2A253D] p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#FACC15]">
              Event, Tracks & Team Branding
            </div>
            <h1 className="text-2xl font-black font-display text-white">
              Tournament Setup
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            {toast && (
              <span className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">
                {toast}
              </span>
            )}
            <button
              type="button"
              onClick={() => setShowCreateTourney((v) => !v)}
              className="px-3.5 py-2 rounded-lg bg-[#FACC15] hover:bg-[#FDE047] text-[#09080D] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> New Tournament
            </button>
          </div>
        </div>

        {/* Create Tournament Form */}
        {showCreateTourney && (
          <form
            onSubmit={handleCreateTournament}
            className="rounded-2xl bg-[#12101A] border border-[#FACC15]/45 p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
          >
            <div className="md:col-span-5">
              <label className="text-[10px] font-extrabold uppercase tracking-wider text-zinc-400">
                Tournament Name
              </label>
              <input
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Champions Meeting Cup"
                className="w-full mt-1 px-3 py-2 rounded-lg bg-[#191624] border border-[#2A253D] text-sm font-bold text-white"
              />
            </div>
            <div className="md:col-span-2">
              <label className="text-[10px] font-extrabold uppercase tracking-wider text-zinc-400">
                Day
              </label>
              <input
                value={newDay}
                onChange={(e) => setNewDay(e.target.value)}
                placeholder="Day 1"
                className="w-full mt-1 px-3 py-2 rounded-lg bg-[#191624] border border-[#2A253D] text-sm font-bold text-white"
              />
            </div>
            <div className="md:col-span-3">
              <label className="text-[10px] font-extrabold uppercase tracking-wider text-zinc-400">
                Stage
              </label>
              <input
                value={newStage}
                onChange={(e) => setNewStage(e.target.value)}
                placeholder="Group Stage / Finals"
                className="w-full mt-1 px-3 py-2 rounded-lg bg-[#191624] border border-[#2A253D] text-sm font-bold text-white"
              />
            </div>
            <div className="md:col-span-2 flex gap-2">
              <button
                type="submit"
                disabled={busy}
                className="flex-1 py-2 rounded-lg bg-[#FACC15] text-[#09080D] text-xs font-black cursor-pointer disabled:opacity-50"
              >
                Create
              </button>
              <button
                type="button"
                onClick={() => setShowCreateTourney(false)}
                className="p-2 rounded-lg bg-[#191624] border border-[#2A253D] text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT: Tournament Selector List */}
          <aside className="lg:col-span-4 rounded-2xl bg-[#12101A] border border-[#2A253D] p-4 space-y-2.5">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-400 px-1">
              Tournaments ({tournaments.length})
            </div>
            {tournaments.length === 0 ? (
              <div className="p-4 text-xs text-zinc-400 text-center">
                Klik &quot;New Tournament&quot; untuk memulai.
              </div>
            ) : (
              tournaments.map((t) => {
                const selected = t.id === tournament?.id;
                return (
                  <div
                    key={t.id}
                    onClick={() => setSelectedTournamentId(t.id)}
                    className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                      selected
                        ? "bg-[#1E192E] border-[#FACC15]/60"
                        : "bg-[#191624] border-[#2A253D] hover:border-white/25"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Trophy
                          className={`w-3.5 h-3.5 shrink-0 ${
                            selected ? "text-[#FACC15]" : "text-zinc-500"
                          }`}
                        />
                        <span className="text-sm font-black font-display text-white truncate">
                          {t.name}
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">
                        {t.day || "Day 1"} · {t.stage || "Broadcast"} · {t.status}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDeleteTourney(t.id, t.name);
                      }}
                      className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10"
                      title="Delete tournament"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </aside>

          {/* RIGHT: Active Tournament Matches + Optional Teams */}
          <div className="lg:col-span-8 space-y-5">
            {tournament && (
              <>
                {/* Selected Tournament Info Bar */}
                <section className="rounded-2xl bg-[#12101A] border border-[#2A253D] p-5">
                  {editingTourney ? (
                    <form onSubmit={handleSaveTourney} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                      <div className="sm:col-span-5">
                        <label className="text-[10px] font-bold uppercase text-zinc-400">Name</label>
                        <input
                          required
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="w-full mt-1 px-3 py-1.5 rounded-lg bg-[#191624] border border-[#2A253D] text-sm font-bold text-white"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="text-[10px] font-bold uppercase text-zinc-400">Day</label>
                        <input
                          value={editDay}
                          onChange={(e) => setEditDay(e.target.value)}
                          className="w-full mt-1 px-3 py-1.5 rounded-lg bg-[#191624] border border-[#2A253D] text-xs font-bold text-white"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="text-[10px] font-bold uppercase text-zinc-400">Stage</label>
                        <input
                          value={editStage}
                          onChange={(e) => setEditStage(e.target.value)}
                          className="w-full mt-1 px-3 py-1.5 rounded-lg bg-[#191624] border border-[#2A253D] text-xs font-bold text-white"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="text-[10px] font-bold uppercase text-zinc-400">Status</label>
                        <select
                          value={editStatus}
                          onChange={(e) => setEditStatus(e.target.value)}
                          className="w-full mt-1 px-2 py-1.5 rounded-lg bg-[#191624] border border-[#2A253D] text-xs font-bold text-white"
                        >
                          <option value="Upcoming">Upcoming</option>
                          <option value="Live">Live</option>
                          <option value="Completed">Completed</option>
                        </select>
                      </div>
                      <div className="sm:col-span-12 flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingTourney(false)}
                          className="px-3 py-1.5 rounded-lg bg-[#191624] border border-[#2A253D] text-xs font-bold text-zinc-300"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={busy}
                          className="px-4 py-1.5 rounded-lg bg-[#FACC15] text-[#09080D] text-xs font-black"
                        >
                          Save Info
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="text-lg font-black font-display text-white">
                          {tournament.name}
                        </h2>
                        <p className="text-xs text-zinc-400">
                          {tournament.day || "Day 1"} · {tournament.stage || "Group Stage"} · Status:{" "}
                          <span className="text-[#FACC15] font-bold">{tournament.status}</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={openEditTourney}
                        className="px-3 py-1.5 rounded-lg bg-[#191624] hover:bg-white/10 border border-[#2A253D] text-xs font-bold text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5 text-[#FACC15]" /> Edit Info
                      </button>
                    </div>
                  )}
                </section>

                {/* Matches & Tracks Section */}
                <section className="rounded-2xl bg-[#12101A] border border-[#2A253D] p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Flame className="w-4 h-4 text-[#FACC15]" />
                      <h3 className="text-sm font-black font-display uppercase tracking-wider">
                        Matches & Track Conditions
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAddingGroup((v) => !v)}
                      className="px-2.5 py-1 rounded-lg bg-[#191624] hover:bg-white/10 border border-[#2A253D] text-xs font-bold text-zinc-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#FACC15]" /> Add Group
                    </button>
                  </div>

                  {addingGroup && (
                    <form onSubmit={handleAddGroup} className="flex items-center gap-2">
                      <input
                        required
                        value={newGroupName}
                        onChange={(e) => setNewGroupName(e.target.value)}
                        placeholder="e.g. Finals / Group B"
                        className="flex-1 px-3 py-1.5 rounded-lg bg-[#191624] border border-[#2A253D] text-xs font-bold text-white"
                      />
                      <button
                        type="submit"
                        disabled={busy}
                        className="px-3 py-1.5 rounded-lg bg-[#FACC15] text-[#09080D] text-xs font-black"
                      >
                        Save
                      </button>
                    </form>
                  )}

                  <div className="space-y-4">
                    {tournament.groups.map((group) => (
                      <div
                        key={group.id}
                        className="rounded-xl bg-[#191624] border border-[#2A253D] p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black uppercase tracking-wider text-[#FACC15]">
                            {group.name}
                          </span>
                          <button
                            type="button"
                            onClick={() => openAddMatch(group)}
                            className="px-2.5 py-1 rounded-lg bg-[#12101A] hover:bg-[#FACC15]/15 hover:text-[#FACC15] border border-[#2A253D] text-[11px] font-bold text-zinc-200 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" /> Add Match
                          </button>
                        </div>

                        <div className="space-y-2">
                          {group.matches.map((m) => {
                            const isActive = tournament.overlaySettings?.currentMatchId === m.id;
                            return (
                              <div
                                key={m.id}
                                className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                                  isActive
                                    ? "bg-[#1E192E] border-[#FACC15]/60"
                                    : "bg-[#12101A] border-[#2A253D]"
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="px-1.5 py-0.5 rounded bg-[#FACC15]/15 text-[#FACC15] font-mono text-[11px] font-black">
                                      M{m.matchNumber}
                                    </span>
                                    <span className="text-sm font-extrabold text-white truncate">
                                      {m.title || `Match ${m.matchNumber}`}
                                    </span>
                                    {isActive && (
                                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/35 inline-flex items-center gap-1">
                                        <CheckCircle2 className="w-3 h-3" /> ACTIVE ON OBS
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-zinc-400 mt-1">
                                    {m.trackName} {m.distance}m · {m.raceType} · {m.surface} ·{" "}
                                    {m.weather} · {m.trackCondition}
                                  </div>
                                </div>

                                <div className="flex items-center gap-1.5 shrink-0">
                                  {!isActive && (
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => void handleSetActiveMatch(m.id)}
                                      className="px-2.5 py-1.5 rounded-lg bg-[#FACC15] hover:bg-[#FDE047] text-[#09080D] text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Radio className="w-3 h-3" /> Set Active
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => openEditMatch(group.id, m)}
                                    className="p-1.5 rounded-lg bg-[#191624] hover:bg-white/10 border border-[#2A253D] text-zinc-300 cursor-pointer"
                                    title="Edit track & match"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteMatch(m.id)}
                                    className="p-1.5 rounded-lg bg-[#191624] hover:bg-rose-500/15 border border-[#2A253D] text-zinc-400 hover:text-rose-400 cursor-pointer"
                                    title="Delete match"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Optional Teams & Branding Section */}
                <section className="rounded-2xl bg-[#12101A] border border-[#2A253D] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <Users className="w-4 h-4 text-[#FACC15]" />
                        <h3 className="text-sm font-black font-display uppercase tracking-wider">
                          Teams & Branding (Optional)
                        </h3>
                      </div>
                      <p className="text-[11px] text-zinc-400 mt-0.5">
                        Jika nama Trainer di sini cocok dengan nama Trainer di Room Mejichan, warna & logo tim otomatis tampil di semua overlay.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAddTeam((v) => !v)}
                      className="px-3 py-1.5 rounded-lg bg-[#191624] hover:bg-white/10 border border-[#2A253D] text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#FACC15]" /> Add Team
                    </button>
                  </div>

                  {showAddTeam && (
                    <form
                      onSubmit={handleAddTeam}
                      className="p-4 rounded-xl bg-[#191624] border border-[#FACC15]/40 space-y-3"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <input
                          required
                          value={teamName}
                          onChange={(e) => setTeamName(e.target.value)}
                          placeholder="Team Name (e.g. Team Spica)"
                          className="px-3 py-2 rounded-lg bg-[#12101A] border border-[#2A253D] text-xs font-bold text-white"
                        />
                        <input
                          value={teamShort}
                          onChange={(e) => setTeamShort(e.target.value)}
                          placeholder="Short Tag (e.g. SPC)"
                          maxLength={12}
                          className="px-3 py-2 rounded-lg bg-[#12101A] border border-[#2A253D] text-xs font-bold text-white"
                        />
                        <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-[#12101A] border border-[#2A253D]">
                          <span className="text-xs font-mono text-zinc-300">{teamColor}</span>
                          <input
                            type="color"
                            value={teamColor}
                            onChange={(e) => setTeamColor(e.target.value)}
                            className="w-7 h-6 bg-transparent cursor-pointer"
                          />
                        </div>
                      </div>
                      <TeamLogoUpload value={teamLogo} onChange={setTeamLogo} />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowAddTeam(false)}
                          className="px-3 py-1.5 rounded-lg bg-[#12101A] border border-[#2A253D] text-xs font-bold text-zinc-300"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={busy}
                          className="px-4 py-1.5 rounded-lg bg-[#FACC15] text-[#09080D] text-xs font-black"
                        >
                          Create Team
                        </button>
                      </div>
                    </form>
                  )}

                  {tournament.teams.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {tournament.teams.map((team) => (
                        <div
                          key={team.id}
                          className="p-3.5 rounded-xl bg-[#191624] border border-[#2A253D] space-y-2.5"
                          style={{ borderTop: `3px solid ${team.color}` }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              {team.logoUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={team.logoUrl}
                                  alt={team.name}
                                  className="w-6 h-6 rounded object-contain bg-[#12101A] border border-[#2A253D] shrink-0"
                                />
                              ) : (
                                <span
                                  className="w-3 h-3 rounded-full shrink-0"
                                  style={{ backgroundColor: team.color }}
                                />
                              )}
                              <span className="text-sm font-black text-white truncate">
                                {team.name}
                              </span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => setAddingMemberTeamId(team.id)}
                                className="p-1.5 rounded bg-[#12101A] hover:bg-white/10 text-zinc-300"
                                title="Link Trainer Name"
                              >
                                <UserPlus className="w-3.5 h-3.5 text-[#FACC15]" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingTeam(team)}
                                className="p-1.5 rounded bg-[#12101A] hover:bg-white/10 text-zinc-300"
                                title="Edit Team"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteTeam(team.id, team.name)}
                                className="p-1.5 rounded bg-[#12101A] hover:bg-rose-500/15 text-zinc-400 hover:text-rose-400"
                                title="Delete Team"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            {team.members.length === 0 ? (
                              <span className="text-[11px] text-zinc-500">
                                Belum ada trainer terhubung
                              </span>
                            ) : (
                              team.members.map((m) => (
                                <span
                                  key={m.id}
                                  className="px-2 py-0.5 rounded-full bg-[#12101A] border border-[#2A253D] text-[11px] font-semibold text-zinc-200 inline-flex items-center gap-1"
                                >
                                  {m.player.name}
                                  <button
                                    type="button"
                                    onClick={() => void handleRemoveMember(m.player.id)}
                                    className="text-zinc-500 hover:text-rose-400"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </span>
                              ))
                            )}
                          </div>

                          {addingMemberTeamId === team.id && (
                            <form
                              onSubmit={(e) => void handleAddMember(e, team.id)}
                              className="flex items-center gap-1.5 pt-1"
                            >
                              <input
                                required
                                value={memberName}
                                onChange={(e) => setMemberName(e.target.value)}
                                placeholder="Exact Trainer name in game"
                                className="flex-1 px-2.5 py-1 rounded bg-[#12101A] border border-[#2A253D] text-xs text-white"
                                autoFocus
                              />
                              <button
                                type="submit"
                                disabled={busy}
                                className="px-2.5 py-1 rounded bg-[#FACC15] text-[#09080D] text-[11px] font-black"
                              >
                                Add
                              </button>
                            </form>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Add / Edit Match Modal */}
      {matchModalGroupId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSaveMatch}
            className="w-full max-w-lg rounded-2xl bg-[#12101A] border border-[#2A253D] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#2A253D]">
              <h3 className="text-base font-black font-display text-white">
                {editingMatch ? `Edit Match #${editingMatch.matchNumber}` : "Add New Match"}
              </h3>
              <button
                type="button"
                onClick={() => setMatchModalGroupId(null)}
                className="text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="text-[10px] font-bold uppercase text-zinc-400">Title</label>
                <input
                  value={mTitle}
                  onChange={(e) => setMTitle(e.target.value)}
                  placeholder="e.g. Finals Race 1"
                  className="w-full mt-1 px-3 py-2 rounded-lg bg-[#191624] border border-[#2A253D] text-xs font-bold text-white"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase text-zinc-400">Match #</label>
                <input
                  type="number"
                  min={1}
                  value={mNumber}
                  onChange={(e) => setMNumber(Number(e.target.value))}
                  className="w-full mt-1 px-3 py-2 rounded-lg bg-[#191624] border border-[#2A253D] text-xs font-mono font-bold text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] font-bold uppercase text-zinc-400">Track Name</label>
                <input
                  required
                  value={mTrack}
                  onChange={(e) => setMTrack(e.target.value)}
                  placeholder="Tokyo / Nakayama / Kyoto"
                  className="w-full mt-1 px-3 py-2 rounded-lg bg-[#191624] border border-[#2A253D] text-xs font-bold text-white"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase text-zinc-400">Distance (m)</label>
                <input
                  type="number"
                  min={800}
                  max={4000}
                  step={100}
                  value={mDistance}
                  onChange={(e) => setMDistance(Number(e.target.value))}
                  className="w-full mt-1 px-3 py-2 rounded-lg bg-[#191624] border border-[#2A253D] text-xs font-mono font-bold text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label className="text-[10px] font-bold uppercase text-zinc-400">Category</label>
                <select
                  value={mRaceType}
                  onChange={(e) => setMRaceType(e.target.value)}
                  className="w-full mt-1 px-2 py-2 rounded-lg bg-[#191624] border border-[#2A253D] text-xs font-bold text-white"
                >
                  {RACE_TYPES.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase text-zinc-400">Surface</label>
                <select
                  value={mSurface}
                  onChange={(e) => setMSurface(e.target.value)}
                  className="w-full mt-1 px-2 py-2 rounded-lg bg-[#191624] border border-[#2A253D] text-xs font-bold text-white"
                >
                  {SURFACES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase text-zinc-400">Weather</label>
                <select
                  value={mWeather}
                  onChange={(e) => setMWeather(e.target.value)}
                  className="w-full mt-1 px-2 py-2 rounded-lg bg-[#191624] border border-[#2A253D] text-xs font-bold text-white"
                >
                  {WEATHERS.map((w) => (
                    <option key={w} value={w}>{w}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase text-zinc-400">Condition</label>
                <select
                  value={mCondition}
                  onChange={(e) => setMCondition(e.target.value)}
                  className="w-full mt-1 px-2 py-2 rounded-lg bg-[#191624] border border-[#2A253D] text-xs font-bold text-white"
                >
                  {CONDITIONS.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase text-zinc-400">Status</label>
              <select
                value={mStatus}
                onChange={(e) => setMStatus(e.target.value)}
                className="w-full mt-1 px-3 py-2 rounded-lg bg-[#191624] border border-[#2A253D] text-xs font-bold text-white"
              >
                {MATCH_STATUSES.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#2A253D]">
              <button
                type="button"
                onClick={() => setMatchModalGroupId(null)}
                className="px-4 py-2 rounded-lg bg-[#191624] border border-[#2A253D] text-xs font-bold text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-lg bg-[#FACC15] text-[#09080D] text-xs font-black inline-flex items-center gap-1.5"
              >
                {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Save Match
              </button>
            </div>
          </form>
        </div>
      )}

      <EditTeamModal
        team={editingTeam}
        onClose={() => setEditingTeam(null)}
        onSaved={async () => {
          await refreshTournaments();
          notify("Tim diperbarui.");
        }}
      />
    </AdminShell>
  );
}
