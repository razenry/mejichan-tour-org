"use client";

import { useState } from "react";
import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import { useTournaments } from "@/lib/useTournaments";
import { ErrorState, TournamentsSkeleton } from "@/components/ui/Skeleton";
import { TeamLogoUpload } from "@/components/admin/TeamLogoUpload";
import { EditTeamModal, type EditableTeam } from "@/components/admin/EditTeamModal";
import {
  Trophy,
  Plus,
  Edit2,
  Trash2,
  Swords,
  Loader2,
  X,
  UserPlus,
} from "lucide-react";

interface TeamMember {
  id: string;
  order: number;
  player: {
    id: string;
    name: string;
  };
}

interface Team {
  id: string;
  name: string;
  shortName?: string | null;
  logoUrl?: string | null;
  color: string;
  order: number;
  members: TeamMember[];
}

interface Match {
  id: string;
  matchNumber: number;
  title: string | null;
  status: string;
  raceType: string;
  trackName: string;
  distance: number;
}

interface Group {
  id: string;
  name: string;
  order: number;
  matches: Match[];
}

interface Tournament {
  id: string;
  name: string;
  day: string | null;
  stage?: string | null;
  status: string;
  maxPlayersPerTeam?: number;
  maxPlayersPerMatch?: number;
  createdAt: string;
  groups: Group[];
  teams: Team[];
}

export default function TournamentsPage() {
  const {
    tournaments,
    loaded,
    error: loadError,
    refresh: fetchTournaments,
  } = useTournaments<Tournament>();
  const [selectedTournamentId, setSelectedTournamentId] = useState<string>("");

  // Create tournament
  const [isCreatingTournament, setIsCreatingTournament] = useState(false);
  const [newTourneyName, setNewTourneyName] = useState("");
  const [newTourneyDay, setNewTourneyDay] = useState("Day 1");
  const [newTourneyStatus, setNewTourneyStatus] = useState("Upcoming");
  const [newMaxPlayersPerTeam, setNewMaxPlayersPerTeam] = useState(18);

  // Edit tournament
  const [isEditingTournament, setIsEditingTournament] = useState(false);
  const [editTourneyName, setEditTourneyName] = useState("");
  const [editTourneyDay, setEditTourneyDay] = useState("");
  const [editTourneyStatus, setEditTourneyStatus] = useState("");
  const [editMaxPlayersPerTeam, setEditMaxPlayersPerTeam] = useState(18);

  // Group creation
  const [isAddingGroup, setIsAddingGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");

  // Team creation & editing
  const [isAddingTeam, setIsAddingTeam] = useState(false);
  const [newTeamName, setNewTeamName] = useState("");
  const [newTeamShortName, setNewTeamShortName] = useState("");
  const [newTeamLogoUrl, setNewTeamLogoUrl] = useState<string | null>(null);
  const [newTeamColor, setNewTeamColor] = useState("#246B4B");
  const [editingTeam, setEditingTeam] = useState<EditableTeam | null>(null);

  // Player addition
  const [addingPlayerTeamId, setAddingPlayerTeamId] = useState<string | null>(null);
  const [newPlayerName, setNewPlayerName] = useState("");

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 2500);
  };

  const selectedTournament =
    tournaments.find((t) => t.id === selectedTournamentId) ||
    tournaments.find((t) => t.status === "Live") ||
    tournaments[0];

  const handleCreateTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTourneyName.trim()) return;
    setSaving(true);
    try {
      const clampedLimit = Math.min(18, Math.max(1, Number(newMaxPlayersPerTeam) || 18));
      const res = await fetch("/api/tournaments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newTourneyName.trim(),
          day: newTourneyDay.trim() || "Day 1",
          status: newTourneyStatus,
          maxPlayersPerTeam: clampedLimit,
          maxPlayersPerMatch: 18,
        }),
      });
      const json = await res.json();
      if (json.success) {
        await fetchTournaments();
        setSelectedTournamentId(json.data.id);
        setIsCreatingTournament(false);
        setNewTourneyName("");
        showFeedback("Tournament created.");
      } else {
        alert(json.error || "Failed to create tournament.");
      }
    } catch (err) {
      console.error("Error creating tournament:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTournament) return;
    setSaving(true);
    try {
      const clampedLimit = Math.min(18, Math.max(1, Number(editMaxPlayersPerTeam) || 18));
      const res = await fetch(`/api/tournaments/${selectedTournament.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editTourneyName,
          day: editTourneyDay,
          status: editTourneyStatus,
          maxPlayersPerTeam: clampedLimit,
        }),
      });
      if (res.ok) {
        await fetchTournaments();
        setIsEditingTournament(false);
        showFeedback("Tournament updated.");
      }
    } catch (err) {
      console.error("Error updating tournament:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleAddGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTournament || !newGroupName.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tournamentId: selectedTournament.id,
          name: newGroupName.trim(),
          order: selectedTournament.groups.length + 1,
        }),
      });
      if (res.ok) {
        await fetchTournaments();
        setIsAddingGroup(false);
        setNewGroupName("");
        showFeedback("Group added.");
      }
    } catch (err) {
      console.error("Error adding group:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteGroup = async (groupId: string) => {
    if (!window.confirm("Delete this group and all matches inside it?")) return;
    try {
      await fetch(`/api/groups/${groupId}`, { method: "DELETE" });
      await fetchTournaments();
    } catch (err) {
      console.error("Error deleting group:", err);
    }
  };

  const handleAddTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTournament || !newTeamName.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/teams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tournamentId: selectedTournament.id,
          name: newTeamName.trim(),
          shortName: newTeamShortName.trim() || null,
          logoUrl: newTeamLogoUrl || null,
          color: newTeamColor,
          order: selectedTournament.teams.length + 1,
        }),
      });
      if (res.ok) {
        await fetchTournaments();
        setIsAddingTeam(false);
        setNewTeamName("");
        setNewTeamShortName("");
        setNewTeamLogoUrl(null);
        showFeedback("Team added.");
      }
    } catch (err) {
      console.error("Error adding team:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTeam = async (teamId: string) => {
    if (!window.confirm("Delete this team? This removes its membership entries.")) return;
    try {
      await fetch(`/api/teams/${teamId}`, { method: "DELETE" });
      await fetchTournaments();
    } catch (err) {
      console.error("Error deleting team:", err);
    }
  };

  const handleAddPlayer = async (teamId: string) => {
    if (!newPlayerName.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/players", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamId,
          name: newPlayerName.trim(),
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        await fetchTournaments();
        setAddingPlayerTeamId(null);
        setNewPlayerName("");
        showFeedback("Player registered.");
      } else {
        alert(json.error || "Failed to add player.");
      }
    } catch (err) {
      console.error("Error adding player:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePlayer = async (playerId: string) => {
    if (!window.confirm("Remove this player from the roster?")) return;
    try {
      await fetch(`/api/players/${playerId}`, { method: "DELETE" });
      await fetchTournaments();
    } catch (err) {
      console.error("Error removing player:", err);
    }
  };

  return (
    <AdminShell tournament={selectedTournament} loading={!loaded}>
      <div className="max-w-7xl mx-auto space-y-6">
        {feedback && (
          <div
            className="px-4 py-2.5 rounded-xl text-xs font-bold"
            style={{
              backgroundColor: "var(--theme-secondary)",
              border: "1px solid var(--theme-primary)",
              color: "var(--theme-primary-deep)",
            }}
          >
            {feedback}
          </div>
        )}

        {/* Header Bar */}
        <div
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-xl"
          style={{
            backgroundColor: "var(--theme-surface)",
            border: "1px solid var(--theme-border)",
          }}
        >
          <div>
            <h1 className="text-2xl font-black font-display">Tournament &amp; Team Management</h1>
            <p className="text-xs mt-0.5" style={{ color: "var(--theme-text-muted)" }}>
              Configure tournament metadata, competition groups, participating teams, and players (up to 18 per team).
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsCreatingTournament(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer"
            style={{
              backgroundColor: "var(--theme-primary-deep)",
              color: "var(--theme-primary-fg)",
            }}
          >
            <Plus className="w-4 h-4" />
            <span>Create Tournament</span>
          </button>
        </div>

        {/* Loading / error / empty are three different states — never show "empty" while loading */}
        {!loaded ? (
          <TournamentsSkeleton />
        ) : loadError && tournaments.length === 0 ? (
          <ErrorState message={loadError} onRetry={() => void fetchTournaments()} />
        ) : tournaments.length === 0 ? (
          <div
            className="p-10 rounded-2xl text-center space-y-3"
            style={{
              backgroundColor: "var(--theme-surface)",
              border: "1.5px dashed var(--theme-border)",
            }}
          >
            <Trophy className="w-10 h-10 mx-auto" style={{ color: "var(--theme-primary-deep)" }} />
            <h2 className="text-base font-black font-display">
              Belum ada turnamen. Buat turnamen pertama untuk mulai mengatur pertandingan.
            </h2>
            <button
              type="button"
              onClick={() => setIsCreatingTournament(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer"
              style={{
                backgroundColor: "var(--theme-primary-deep)",
                color: "var(--theme-primary-fg)",
              }}
            >
              <Plus className="w-4 h-4" />
              <span>Create First Tournament</span>
            </button>
          </div>
        ) : (
          <>
            {/* Tournament Selector Tab bar */}
            <div
              className="flex items-center gap-2 overflow-x-auto pb-2"
              style={{ borderBottom: "1px solid var(--theme-border)" }}
            >
              {tournaments.map((t) => {
                const isSelected = t.id === selectedTournament?.id;
                return (
                  <button
                    type="button"
                    key={t.id}
                    onClick={() => setSelectedTournamentId(t.id)}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer shrink-0"
                    style={
                      isSelected
                        ? {
                            backgroundColor: "var(--theme-secondary)",
                            border: "1px solid var(--theme-primary)",
                            color: "var(--theme-primary-deep)",
                          }
                        : {
                            backgroundColor: "var(--theme-surface)",
                            border: "1px solid var(--theme-border)",
                            color: "var(--theme-text-muted)",
                          }
                    }
                  >
                    <Trophy className="w-3.5 h-3.5" />
                    <span>{t.name}</span>
                    <span
                      className="text-[9px] px-1.5 py-0.5 rounded-full font-mono uppercase"
                      style={
                        t.status === "Live"
                          ? { backgroundColor: "var(--theme-coral)", color: "#FFFFFF" }
                          : {
                              backgroundColor: "var(--theme-surface-muted)",
                              color: "var(--theme-text-muted)",
                            }
                      }
                    >
                      {t.status}
                    </span>
                  </button>
                );
              })}
            </div>

            {selectedTournament && (
              <div className="space-y-6">
                {/* Tournament Meta Card */}
                <div
                  className="p-5 rounded-xl flex flex-wrap items-center justify-between gap-4"
                  style={{
                    backgroundColor: "var(--theme-surface)",
                    border: "1px solid var(--theme-border)",
                  }}
                >
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-xl font-black font-display">
                        {selectedTournament.name}
                      </h2>
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase"
                        style={
                          selectedTournament.status === "Live"
                            ? { backgroundColor: "var(--theme-coral)", color: "#FFFFFF" }
                            : {
                                backgroundColor: "var(--theme-surface-muted)",
                                color: "var(--theme-text-muted)",
                                border: "1px solid var(--theme-border)",
                              }
                        }
                      >
                        ● {selectedTournament.status}
                      </span>
                    </div>
                    <p className="text-xs mt-1" style={{ color: "var(--theme-text-muted)" }}>
                      Schedule: <strong>{selectedTournament.day || "Day 1"}</strong> • Max Players/Team:{" "}
                      <strong>{selectedTournament.maxPlayersPerTeam ?? 18}</strong> (hard limit 18) • ID:{" "}
                      <span className="font-mono">{selectedTournament.id}</span>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setEditTourneyName(selectedTournament.name);
                      setEditTourneyDay(selectedTournament.day || "Day 1");
                      setEditTourneyStatus(selectedTournament.status);
                      setEditMaxPlayersPerTeam(selectedTournament.maxPlayersPerTeam ?? 18);
                      setIsEditingTournament(true);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                    style={{
                      backgroundColor: "var(--theme-surface-muted)",
                      border: "1px solid var(--theme-border)",
                    }}
                  >
                    <Edit2 className="w-3.5 h-3.5" style={{ color: "var(--theme-primary-deep)" }} />
                    <span>Edit Tournament</span>
                  </button>
                </div>

                {/* Two Column Section: Groups Manager & Teams Manager */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Left: Groups & Matches */}
                  <div
                    className="p-5 rounded-xl space-y-4"
                    style={{
                      backgroundColor: "var(--theme-surface)",
                      border: "1px solid var(--theme-border)",
                    }}
                  >
                    <div
                      className="flex items-center justify-between pb-3"
                      style={{ borderBottom: "1px solid var(--theme-border)" }}
                    >
                      <div>
                        <h3 className="text-sm font-black uppercase tracking-wider font-display">
                          Tournament Groups
                        </h3>
                        <p className="text-xs" style={{ color: "var(--theme-text-muted)" }}>
                          Competition pools and matches within each group
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => setIsAddingGroup(true)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                        style={{
                          backgroundColor: "var(--theme-secondary)",
                          color: "var(--theme-primary-deep)",
                          border: "1px solid var(--theme-primary)",
                        }}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Group</span>
                      </button>
                    </div>

                    {isAddingGroup && (
                      <form
                        onSubmit={handleAddGroup}
                        className="p-3 rounded-xl flex items-center gap-2"
                        style={{
                          backgroundColor: "var(--theme-secondary)",
                          border: "1px solid var(--theme-primary)",
                        }}
                      >
                        <input
                          type="text"
                          required
                          placeholder="Group name (e.g. Group A, Finals)"
                          value={newGroupName}
                          onChange={(e) => setNewGroupName(e.target.value)}
                          className="flex-1 px-3 py-1.5 rounded-lg text-xs focus:outline-none"
                          style={{
                            backgroundColor: "var(--theme-surface)",
                            border: "1px solid var(--theme-border)",
                          }}
                          autoFocus
                        />
                        <button
                          type="submit"
                          disabled={saving}
                          className="px-3 py-1.5 text-xs font-extrabold rounded-lg cursor-pointer"
                          style={{
                            backgroundColor: "var(--theme-primary-deep)",
                            color: "var(--theme-primary-fg)",
                          }}
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsAddingGroup(false)}
                          className="p-1.5 cursor-pointer"
                          style={{ color: "var(--theme-text-muted)" }}
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </form>
                    )}

                    <div className="space-y-3">
                      {selectedTournament.groups.length === 0 ? (
                        <div
                          className="p-6 rounded-xl text-center space-y-2"
                          style={{
                            backgroundColor: "var(--theme-surface-muted)",
                            border: "1px dashed var(--theme-border)",
                          }}
                        >
                          <p className="text-xs font-semibold" style={{ color: "var(--theme-text-muted)" }}>
                            Belum ada grup. Buat grup pertama untuk menambahkan match.
                          </p>
                          <button
                            type="button"
                            onClick={() => setIsAddingGroup(true)}
                            className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                            style={{
                              backgroundColor: "var(--theme-primary-deep)",
                              color: "var(--theme-primary-fg)",
                            }}
                          >
                            + Add Group
                          </button>
                        </div>
                      ) : (
                        selectedTournament.groups.map((group) => (
                          <div
                            key={group.id}
                            className="p-3.5 rounded-xl space-y-2.5"
                            style={{
                              backgroundColor: "var(--theme-surface-muted)",
                              border: "1px solid var(--theme-border)",
                            }}
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <span className="font-extrabold text-sm font-display">
                                  {group.name}
                                </span>
                                <span
                                  className="text-[10px] font-semibold"
                                  style={{ color: "var(--theme-text-muted)" }}
                                >
                                  ({group.matches.length} Matches)
                                </span>
                              </div>

                              <div className="flex items-center gap-1.5">
                                <Link
                                  href={`/admin/matches?tournamentId=${selectedTournament.id}&groupId=${group.id}`}
                                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1"
                                  style={{
                                    backgroundColor: "var(--theme-surface)",
                                    border: "1px solid var(--theme-border)",
                                    color: "var(--theme-primary-deep)",
                                  }}
                                >
                                  <Swords className="w-3 h-3" />
                                  <span>Manage Matches</span>
                                </Link>

                                <button
                                  type="button"
                                  onClick={() => handleDeleteGroup(group.id)}
                                  className="p-1 cursor-pointer"
                                  style={{ color: "var(--theme-coral)" }}
                                  title="Delete Group"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {group.matches.length > 0 && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                                {group.matches.map((m) => (
                                  <div
                                    key={m.id}
                                    className="px-2.5 py-2 rounded-lg text-xs flex items-center justify-between"
                                    style={{
                                      backgroundColor: "var(--theme-surface)",
                                      border: "1px solid var(--theme-border)",
                                    }}
                                  >
                                    <div className="min-w-0">
                                      <span
                                        className="font-bold font-display block truncate"
                                        style={{ color: "var(--theme-primary-deep)" }}
                                      >
                                        M{m.matchNumber}: {m.title || "Match"}
                                      </span>
                                      <p
                                        className="text-[10px] truncate"
                                        style={{ color: "var(--theme-text-muted)" }}
                                      >
                                        {m.trackName} {m.distance}m • {m.raceType}
                                      </p>
                                    </div>
                                    <span
                                      className="text-[10px] px-1.5 py-0.5 rounded font-mono shrink-0"
                                      style={{
                                        backgroundColor: "var(--theme-surface-muted)",
                                        color: "var(--theme-text-muted)",
                                      }}
                                    >
                                      {m.status}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Right: Teams & Players Manager */}
                  <div
                    className="p-5 rounded-xl space-y-4"
                    style={{
                      backgroundColor: "var(--theme-surface)",
                      border: "1px solid var(--theme-border)",
                    }}
                  >
                    <div
                      className="flex items-center justify-between pb-3"
                      style={{ borderBottom: "1px solid var(--theme-border)" }}
                    >
                      <div>
                        <h3 className="text-sm font-black uppercase tracking-wider font-display">
                          Participating Teams &amp; Players
                        </h3>
                        <p className="text-xs" style={{ color: "var(--theme-text-muted)" }}>
                          Team colors are independent from dashboard &amp; overlay themes.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => setIsAddingTeam(true)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                        style={{
                          backgroundColor: "var(--theme-secondary)",
                          color: "var(--theme-primary-deep)",
                          border: "1px solid var(--theme-primary)",
                        }}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Team</span>
                      </button>
                    </div>

                    {isAddingTeam && (
                      <form
                        onSubmit={handleAddTeam}
                        className="p-3.5 rounded-xl space-y-2.5"
                        style={{
                          backgroundColor: "var(--theme-secondary)",
                          border: "1px solid var(--theme-primary)",
                        }}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            required
                            placeholder="Team name (e.g. Team Spica)"
                            value={newTeamName}
                            onChange={(e) => setNewTeamName(e.target.value)}
                            className="flex-1 px-3 py-1.5 rounded-lg text-xs focus:outline-none"
                            style={{
                              backgroundColor: "var(--theme-surface)",
                              border: "1px solid var(--theme-border)",
                            }}
                            autoFocus
                          />
                          <div className="flex items-center gap-1.5">
                            <label className="text-[10px] font-bold">Color:</label>
                            <input
                              type="color"
                              value={newTeamColor}
                              onChange={(e) => setNewTeamColor(e.target.value)}
                              className="w-7 h-7 rounded border cursor-pointer bg-transparent"
                            />
                          </div>
                        </div>

                        <input
                          type="text"
                          maxLength={12}
                          placeholder="Short tag (optional, e.g. SPC)"
                          value={newTeamShortName}
                          onChange={(e) => setNewTeamShortName(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg text-xs"
                          style={{
                            backgroundColor: "var(--theme-surface)",
                            border: "1px solid var(--theme-border)",
                          }}
                        />

                        <TeamLogoUpload value={newTeamLogoUrl} onChange={setNewTeamLogoUrl} />

                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setIsAddingTeam(false)}
                            className="px-3 py-1 text-xs font-semibold cursor-pointer"
                            style={{ color: "var(--theme-text-muted)" }}
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={saving}
                            className="px-3.5 py-1.5 text-xs font-extrabold rounded-lg cursor-pointer"
                            style={{
                              backgroundColor: "var(--theme-primary-deep)",
                              color: "var(--theme-primary-fg)",
                            }}
                          >
                            Save Team
                          </button>
                        </div>
                      </form>
                    )}

                    <div className="space-y-3">
                      {selectedTournament.teams.length === 0 ? (
                        <div
                          className="p-6 rounded-xl text-center space-y-2"
                          style={{
                            backgroundColor: "var(--theme-surface-muted)",
                            border: "1px dashed var(--theme-border)",
                          }}
                        >
                          <p className="text-xs font-semibold" style={{ color: "var(--theme-text-muted)" }}>
                            Belum ada tim atau peserta. Tambahkan tim untuk mendaftarkan player.
                          </p>
                          <button
                            type="button"
                            onClick={() => setIsAddingTeam(true)}
                            className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                            style={{
                              backgroundColor: "var(--theme-primary-deep)",
                              color: "var(--theme-primary-fg)",
                            }}
                          >
                            + Add Team
                          </button>
                        </div>
                      ) : (
                        selectedTournament.teams.map((team) => (
                          <div
                            key={team.id}
                            className="p-3.5 rounded-xl space-y-3"
                            style={{
                              backgroundColor: "var(--theme-surface-muted)",
                              borderTop: "1px solid var(--theme-border)",
                              borderRight: "1px solid var(--theme-border)",
                              borderBottom: "1px solid var(--theme-border)",
                              borderLeft: `4px solid ${team.color}`,
                            }}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className="w-3 h-3 rounded-full shrink-0"
                                  style={{ backgroundColor: team.color }}
                                />
                                {team.logoUrl && (
                                  <div className="w-5 h-5 rounded overflow-hidden shrink-0 border border-black/10 bg-white flex items-center justify-center">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={team.logoUrl}
                                      alt={team.name}
                                      className="w-full h-full object-contain"
                                    />
                                  </div>
                                )}
                                <h4 className="font-extrabold text-sm font-display truncate">
                                  {team.name}
                                </h4>
                                <span
                                  className="text-[10px] font-mono shrink-0"
                                  style={{ color: "var(--theme-text-muted)" }}
                                >
                                  ({team.members.length}/{selectedTournament.maxPlayersPerTeam ?? 18})
                                </span>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAddingPlayerTeamId(team.id);
                                    setNewPlayerName("");
                                  }}
                                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer"
                                  style={{
                                    backgroundColor: "var(--theme-surface)",
                                    border: "1px solid var(--theme-border)",
                                    color: "var(--theme-primary-deep)",
                                  }}
                                >
                                  <UserPlus className="w-3 h-3" />
                                  <span>Add Player</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setEditingTeam(team)}
                                  className="p-1.5 rounded-lg cursor-pointer"
                                  style={{
                                    backgroundColor: "var(--theme-surface)",
                                    border: "1px solid var(--theme-border)",
                                    color: "var(--theme-primary-deep)",
                                  }}
                                  title="Edit Team"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleDeleteTeam(team.id)}
                                  className="p-1 cursor-pointer"
                                  style={{ color: "var(--theme-coral)" }}
                                  title="Delete Team"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {addingPlayerTeamId === team.id && (
                              <div
                                className="flex items-center gap-2 p-2 rounded-lg"
                                style={{
                                  backgroundColor: "var(--theme-surface)",
                                  border: "1px solid var(--theme-primary)",
                                }}
                              >
                                <input
                                  type="text"
                                  placeholder="Player / Trainer name"
                                  value={newPlayerName}
                                  onChange={(e) => setNewPlayerName(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      e.preventDefault();
                                      void handleAddPlayer(team.id);
                                    }
                                  }}
                                  className="flex-1 px-2.5 py-1 bg-transparent text-xs focus:outline-none"
                                  autoFocus
                                />
                                <button
                                  type="button"
                                  onClick={() => handleAddPlayer(team.id)}
                                  className="px-2.5 py-1 text-xs font-extrabold rounded-md cursor-pointer"
                                  style={{
                                    backgroundColor: "var(--theme-primary-deep)",
                                    color: "var(--theme-primary-fg)",
                                  }}
                                >
                                  Add
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setAddingPlayerTeamId(null)}
                                  className="p-1 cursor-pointer"
                                  style={{ color: "var(--theme-text-muted)" }}
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}

                            <div className="space-y-1.5">
                              {team.members.length === 0 ? (
                                <p
                                  className="text-[11px] italic"
                                  style={{ color: "var(--theme-text-muted)" }}
                                >
                                  Belum ada peserta. Tambahkan player untuk mulai membuat lineup.
                                </p>
                              ) : (
                                team.members.map((m) => (
                                  <div
                                    key={m.id}
                                    className="flex items-center justify-between text-xs py-1.5 px-2.5 rounded-lg"
                                    style={{
                                      backgroundColor: "var(--theme-surface)",
                                      border: "1px solid var(--theme-border)",
                                    }}
                                  >
                                    <span className="font-semibold">{m.player.name}</span>
                                    <button
                                      type="button"
                                      onClick={() => handleDeletePlayer(m.player.id)}
                                      className="p-0.5 cursor-pointer"
                                      style={{ color: "var(--theme-coral)" }}
                                      title="Remove Player"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  </div>
                                ))
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* Modal: Create Tournament */}
        {isCreatingTournament && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4">
            <div
              className="w-full max-w-md rounded-2xl p-6 shadow-2xl"
              style={{
                backgroundColor: "var(--theme-surface)",
                border: "1.5px solid var(--theme-border)",
              }}
            >
              <div
                className="flex items-center justify-between mb-4 pb-3"
                style={{ borderBottom: "1px solid var(--theme-border)" }}
              >
                <h3 className="text-base font-black font-display">Create New Tournament</h3>
                <button
                  type="button"
                  onClick={() => setIsCreatingTournament(false)}
                  className="p-1 cursor-pointer"
                  style={{ color: "var(--theme-text-muted)" }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreateTournament} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase mb-1">
                    Tournament Name
                  </label>
                  <input
                    type="text"
                    required
                    value={newTourneyName}
                    onChange={(e) => setNewTourneyName(e.target.value)}
                    placeholder="e.g. Twinkle Star Derby Cup 2026"
                    className="w-full px-3 py-2 rounded-lg text-sm focus:outline-none"
                    style={{
                      backgroundColor: "var(--theme-surface-muted)",
                      border: "1px solid var(--theme-border)",
                    }}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase mb-1">
                    Tournament Day / Stage
                  </label>
                  <input
                    type="text"
                    value={newTourneyDay}
                    onChange={(e) => setNewTourneyDay(e.target.value)}
                    placeholder="e.g. Day 1, Finals"
                    className="w-full px-3 py-2 rounded-lg text-sm focus:outline-none"
                    style={{
                      backgroundColor: "var(--theme-surface-muted)",
                      border: "1px solid var(--theme-border)",
                    }}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase mb-1">
                    Player Limit per Team (1–18)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={18}
                    value={newMaxPlayersPerTeam}
                    onChange={(e) =>
                      setNewMaxPlayersPerTeam(Math.min(18, Math.max(1, Number(e.target.value) || 1)))
                    }
                    className="w-full px-3 py-2 rounded-lg text-sm focus:outline-none"
                    style={{
                      backgroundColor: "var(--theme-surface-muted)",
                      border: "1px solid var(--theme-border)",
                    }}
                  />
                  <p className="text-[11px] mt-1" style={{ color: "var(--theme-text-muted)" }}>
                    Maximum number of players allowed in one team. The hard limit is 18.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase mb-1">Initial Status</label>
                  <select
                    value={newTourneyStatus}
                    onChange={(e) => setNewTourneyStatus(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg text-sm focus:outline-none"
                    style={{
                      backgroundColor: "var(--theme-surface-muted)",
                      border: "1px solid var(--theme-border)",
                    }}
                  >
                    <option value="Upcoming">Upcoming</option>
                    <option value="Live">Live</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>

                <div
                  className="flex items-center justify-end gap-2 pt-3"
                  style={{ borderTop: "1px solid var(--theme-border)" }}
                >
                  <button
                    type="button"
                    onClick={() => setIsCreatingTournament(false)}
                    className="px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: "var(--theme-surface-muted)",
                      border: "1px solid var(--theme-border)",
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer"
                    style={{
                      backgroundColor: "var(--theme-primary-deep)",
                      color: "var(--theme-primary-fg)",
                    }}
                  >
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : "Create Tournament"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal: Edit Tournament */}
        {isEditingTournament && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4">
            <div
              className="w-full max-w-md rounded-2xl p-6 shadow-2xl"
              style={{
                backgroundColor: "var(--theme-surface)",
                border: "1.5px solid var(--theme-border)",
              }}
            >
              <div
                className="flex items-center justify-between mb-4 pb-3"
                style={{ borderBottom: "1px solid var(--theme-border)" }}
              >
                <h3 className="text-base font-black font-display">Edit Tournament Information</h3>
                <button
                  type="button"
                  onClick={() => setIsEditingTournament(false)}
                  className="p-1 cursor-pointer"
                  style={{ color: "var(--theme-text-muted)" }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleUpdateTournament} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase mb-1">Tournament Name</label>
                  <input
                    type="text"
                    required
                    value={editTourneyName}
                    onChange={(e) => setEditTourneyName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg text-sm"
                    style={{
                      backgroundColor: "var(--theme-surface-muted)",
                      border: "1px solid var(--theme-border)",
                    }}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase mb-1">
                    Tournament Day / Stage
                  </label>
                  <input
                    type="text"
                    value={editTourneyDay}
                    onChange={(e) => setEditTourneyDay(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg text-sm"
                    style={{
                      backgroundColor: "var(--theme-surface-muted)",
                      border: "1px solid var(--theme-border)",
                    }}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase mb-1">
                    Player Limit per Team (1–18)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={18}
                    value={editMaxPlayersPerTeam}
                    onChange={(e) =>
                      setEditMaxPlayersPerTeam(Math.min(18, Math.max(1, Number(e.target.value) || 1)))
                    }
                    className="w-full px-3 py-2 rounded-lg text-sm"
                    style={{
                      backgroundColor: "var(--theme-surface-muted)",
                      border: "1px solid var(--theme-border)",
                    }}
                  />
                  <p className="text-[11px] mt-1" style={{ color: "var(--theme-text-muted)" }}>
                    Maximum number of players allowed in one team. The hard limit is 18.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase mb-1">Status</label>
                  <select
                    value={editTourneyStatus}
                    onChange={(e) => setEditTourneyStatus(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg text-sm"
                    style={{
                      backgroundColor: "var(--theme-surface-muted)",
                      border: "1px solid var(--theme-border)",
                    }}
                  >
                    <option value="Upcoming">Upcoming</option>
                    <option value="Live">Live</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>

                <div
                  className="flex items-center justify-end gap-2 pt-3"
                  style={{ borderTop: "1px solid var(--theme-border)" }}
                >
                  <button
                    type="button"
                    onClick={() => setIsEditingTournament(false)}
                    className="px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: "var(--theme-surface-muted)",
                      border: "1px solid var(--theme-border)",
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer"
                    style={{
                      backgroundColor: "var(--theme-primary-deep)",
                      color: "var(--theme-primary-fg)",
                    }}
                  >
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save Changes"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
        {/* Modal: Edit Team */}
        <EditTeamModal
          team={editingTeam}
          onClose={() => setEditingTeam(null)}
          onSaved={async () => {
            await fetchTournaments();
            showFeedback("Perubahan tim berhasil disimpan.");
          }}
        />
      </div>
    </AdminShell>
  );
}
