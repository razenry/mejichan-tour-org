"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import { UmaSearchModal } from "@/components/admin/UmaSearchModal";
import { SetupChecklist } from "@/components/admin/SetupChecklist";
import { OverlayPreviewFrame } from "@/components/admin/OverlayPreviewFrame";
import { MatchControlSpotlightDeck } from "@/components/admin/MatchControlSpotlightDeck";
import { useTournaments } from "@/lib/useTournaments";
import { ErrorState, MatchesSkeleton } from "@/components/ui/Skeleton";
import { TeamLogoUpload } from "@/components/admin/TeamLogoUpload";
import { EditTeamModal, type EditableTeam } from "@/components/admin/EditTeamModal";
import { RUNNING_STYLE_OPTIONS, normalizeRunningStyle } from "@/lib/overlayLayout";
import {
  Radio,
  Plus,
  Trash2,
  Edit2,
  ExternalLink,
  Flame,
  X,
  ArrowUp,
  ArrowDown,
  Trophy,
  Loader2,
  Save,
  CheckCircle2,
  Eye,
  Activity,
  ChevronRight,
  Sun,
  Cloud,
  CloudRain,
  Snowflake,
  Users,
  ListOrdered,
  AlertTriangle,
  UserPlus,
  Copy,
} from "lucide-react";

interface Character {
  id: string;
  charaId: number;
  nameEn: string;
  nameJp: string;
  thumbImg: string;
  colorMain: string | null;
  slogan?: string | null;
}

interface OutfitVariant {
  id: string;
  outfitId: number;
  titleEn: string;
  titleJp: string;
  outfitName?: string | null;
  thumbImg: string;
  renderImg?: string | null;
  runningStyle?: string | null;
}

interface MemberUma {
  id: string;
  participantId: string;
  teamId?: string | null;
  playerId: string;
  selectionOrder: number;
  gateNumber: number | null;
  runningStyle?: string | null;
  character: Character;
  outfit?: OutfitVariant | null;
}

interface Player {
  id: string;
  name: string;
  memberUmas: MemberUma[];
}

interface TeamMember {
  id: string;
  order: number;
  player: Player;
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

interface MatchTeam {
  id: string;
  teamId: string;
  placement: number | null;
  points: number | null;
  team: Team;
}

interface MatchResult {
  id: string;
  playerId: string;
  charaId?: string;
  rank?: number;
  position?: number;
  points: number;
  character: Character | null;
  player: {
    id: string;
    name: string;
  };
}

interface Participant {
  id: string;
  matchId: string;
  teamId: string;
  playerId: string;
  order: number;
  gateNumber: number | null;
}

interface Match {
  id: string;
  groupId: string;
  matchNumber: number;
  title: string | null;
  status: string;
  raceType: string;
  trackName: string;
  distance: number;
  surface: string;
  weather: string;
  trackCondition: string;
  matchTeams: MatchTeam[];
  participants?: Participant[];
  memberUmas: MemberUma[];
  results: MatchResult[];
}

interface Group {
  id: string;
  tournamentId: string;
  name: string;
  matches: Match[];
}

interface Tournament {
  id: string;
  name: string;
  day: string | null;
  stage: string | null;
  status: string;
  maxPlayersPerMatch: number;
  maxPlayersPerTeam?: number;
  groups: Group[];
  teams: Team[];
  overlaySettings: {
    id: string;
    overlayMode: "lobby" | "live" | "result" | "profile" | "spotlight";
    participantDisplayMode?: "individual" | "team";
    canvasPreset?: "1080p" | "720p" | "vertical";
    showRosterPanel: boolean;
    showEventHeader: boolean;
    showTournamentHeader: boolean;
    showTrackInfo: boolean;
    showGateNumbers: boolean;
    currentMatchId: string | null;
    focusedCharacterId: string | null;
  } | null;
}

type MatchTabId = "overview" | "sectionA" | "sectionB" | "sectionC" | "results" | "overlay";

export default function MatchesPage() {
  const {
    tournaments,
    loaded,
    error: loadError,
    refresh: fetchTournaments,
  } = useTournaments<Tournament>();
  const [selectedTournamentId, setSelectedTournamentId] = useState<string>("");
  const [selectedGroupId, setSelectedGroupId] = useState<string>("");
  const [selectedMatchId, setSelectedMatchId] = useState<string>("");
  const [activeTab, setActiveTab] = useState<MatchTabId>("overview");

  // Publishing & Quick Preview
  const [publishing, setPublishing] = useState(false);
  const [publishSuccess, setPublishSuccess] = useState<string | null>(null);
  const [quickPreviewOpen, setQuickPreviewOpen] = useState(false);

  // Duplicate Match Config modal
  const [duplicateModalOpen, setDuplicateModalOpen] = useState(false);
  const [duplicateSourceMatchId, setDuplicateSourceMatchId] = useState("");
  const [duplicating, setDuplicating] = useState(false);

  // Search Modal state
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [searchContext, setSearchContext] = useState<{
    playerId: string;
    teamId: string;
    playerName: string;
    slotNumber: number;
    currentUmaName?: string;
  } | null>(null);

  // Forms
  const [sectionAForm, setSectionAForm] = useState({
    tournamentName: "",
    day: "",
    stage: "",
    groupName: "",
    matchNumber: 1,
    title: "",
    maxPlayersPerMatch: 18,
  });
  const [initialSectionA, setInitialSectionA] = useState({ ...sectionAForm });

  const [sectionBForm, setSectionBForm] = useState({
    raceType: "Medium",
    trackName: "Tokyo",
    distance: 2400,
    surface: "Turf",
    weather: "Sunny",
    trackCondition: "Good",
  });
  const [initialSectionB, setInitialSectionB] = useState({ ...sectionBForm });

  const [matchStatus, setMatchStatus] = useState("Upcoming");
  const [savingSection, setSavingSection] = useState<string | null>(null);

  // Add Player Inline
  const [addingPlayerTeamId, setAddingPlayerTeamId] = useState<string | null>(null);
  const [newPlayerName, setNewPlayerName] = useState("");
  const [savingPlayer, setSavingPlayer] = useState(false);

  // Add / Edit Team Inline
  const [isAddingTeam, setIsAddingTeam] = useState(false);
  const [newTeamName, setNewTeamName] = useState("");
  const [newTeamColor, setNewTeamColor] = useState("#246B4B");
  const [newTeamLogoUrl, setNewTeamLogoUrl] = useState<string | null>(null);
  const [savingTeam, setSavingTeam] = useState(false);
  const [editingTeam, setEditingTeam] = useState<EditableTeam | null>(null);

  // New Match modal
  const [newMatchModalOpen, setNewMatchModalOpen] = useState(false);
  const [newMatchData, setNewMatchData] = useState({
    matchNumber: 1,
    title: "",
    raceType: "Medium",
    trackName: "Tokyo",
    distance: 2400,
    surface: "Turf",
    weather: "Sunny",
    trackCondition: "Good",
  });

  const flashNotice = (msg: string) => {
    setPublishSuccess(msg);
    setTimeout(() => setPublishSuccess(null), 2500);
  };

  // Read optional query params (?tab=sectionC&tournamentId=...&groupId=...)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const tabParam = sp.get("tab") as MatchTabId | null;
    if (
      tabParam &&
      ["overview", "sectionA", "sectionB", "sectionC", "results", "overlay"].includes(tabParam)
    ) {
      queueMicrotask(() => setActiveTab(tabParam));
    }
    const tid = sp.get("tournamentId");
    const gid = sp.get("groupId");
    if (tid) queueMicrotask(() => setSelectedTournamentId(tid));
    if (gid) queueMicrotask(() => setSelectedGroupId(gid));
  }, []);

  const tournament =
    tournaments.find((t) => t.id === selectedTournamentId) ||
    tournaments.find((t) => t.status === "Live") ||
    tournaments[0];
  const groups = tournament?.groups ?? [];
  const group = groups.find((g) => g.id === selectedGroupId) || groups[0];
  const matches = group?.matches ?? [];
  const match =
    matches.find((m) => m.id === selectedMatchId) ||
    matches.find((m) => m.id === tournament?.overlaySettings?.currentMatchId) ||
    matches[0];
  const overlay = tournament?.overlaySettings;

  const allTournamentMatches: Array<Match & { groupName: string }> = groups.flatMap((g) =>
    (g.matches ?? []).map((m) => ({ ...m, groupName: g.name }))
  );

  useEffect(() => {
    if (tournament && group && match) {
      const a = {
        tournamentName: tournament.name,
        day: tournament.day || "Day 1",
        stage: tournament.stage || "Group Stage",
        groupName: group.name,
        matchNumber: match.matchNumber,
        title: match.title || `Match ${match.matchNumber}`,
        maxPlayersPerMatch: tournament.maxPlayersPerMatch ?? 18,
      };
      const b = {
        raceType: match.raceType || "Medium",
        trackName: match.trackName || "Tokyo",
        distance: match.distance || 2400,
        surface: match.surface || "Turf",
        weather: match.weather || "Sunny",
        trackCondition: match.trackCondition || "Good",
      };
      queueMicrotask(() => {
        setSectionAForm(a);
        setInitialSectionA(a);
        setSectionBForm(b);
        setInitialSectionB(b);
        setMatchStatus(match.status || "Upcoming");
      });
    }
  }, [tournament, group, match]);

  const isSectionADirty = JSON.stringify(sectionAForm) !== JSON.stringify(initialSectionA);
  const isSectionBDirty = JSON.stringify(sectionBForm) !== JSON.stringify(initialSectionB);

  const handleSaveSectionA = async () => {
    if (!tournament || !match || !group) return;
    setSavingSection("A");
    try {
      await fetch(`/api/tournaments/${tournament.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: sectionAForm.tournamentName,
          day: sectionAForm.day,
          stage: sectionAForm.stage,
          maxPlayersPerMatch: Math.min(18, Math.max(1, Number(sectionAForm.maxPlayersPerMatch))),
        }),
      });
      if (sectionAForm.groupName !== group.name) {
        await fetch(`/api/groups/${group.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: sectionAForm.groupName }),
        });
      }
      await fetch(`/api/matches/${match.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          matchNumber: Number(sectionAForm.matchNumber),
          title: sectionAForm.title,
        }),
      });
      setInitialSectionA({ ...sectionAForm });
      await fetchTournaments();
      flashNotice("Tournament & match info saved!");
    } catch (err) {
      console.error("Failed to save Section A:", err);
      alert("Failed to save tournament information.");
    } finally {
      setSavingSection(null);
    }
  };

  const handleSaveSectionB = async () => {
    if (!match) return;
    setSavingSection("B");
    try {
      await fetch(`/api/matches/${match.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          raceType: sectionBForm.raceType,
          trackName: sectionBForm.trackName,
          distance: Number(sectionBForm.distance),
          surface: sectionBForm.surface,
          weather: sectionBForm.weather,
          trackCondition: sectionBForm.trackCondition,
        }),
      });
      setInitialSectionB({ ...sectionBForm });
      await fetchTournaments();
      flashNotice("Track configuration saved!");
    } catch (err) {
      console.error("Failed to save Section B:", err);
      alert("Failed to save track information.");
    } finally {
      setSavingSection(null);
    }
  };

  // Duplicate reusable track/race configuration from another match (does NOT copy results/participants/published status)
  const handleDuplicateConfigFromMatch = async () => {
    if (!match || !duplicateSourceMatchId) return;
    const src = allTournamentMatches.find((m) => m.id === duplicateSourceMatchId);
    if (!src) return;
    setDuplicating(true);
    try {
      const res = await fetch(`/api/matches/${match.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          raceType: src.raceType,
          trackName: src.trackName,
          distance: src.distance,
          surface: src.surface || "Turf",
          weather: src.weather,
          trackCondition: src.trackCondition,
        }),
      });
      if (res.ok) {
        await fetchTournaments();
        setDuplicateModalOpen(false);
        setDuplicateSourceMatchId("");
        flashNotice(
          `Copied track config from Match ${src.matchNumber} (participants & results untouched).`
        );
      }
    } catch (err) {
      console.error("Failed to duplicate match config:", err);
    } finally {
      setDuplicating(false);
    }
  };

  const handleUpdateStatus = async (newStatus: string) => {
    if (!match) return;
    try {
      setMatchStatus(newStatus);
      await fetch(`/api/matches/${match.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      await fetchTournaments();
    } catch (err) {
      console.error("Failed to update status:", err);
    }
  };

  const handlePublishMatch = async () => {
    if (!tournament || !match) return;
    setPublishing(true);
    try {
      await fetch(`/api/overlay/${tournament.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentMatchId: match.id }),
      });
      await fetchTournaments();
      flashNotice("Match published live to OBS!");
    } catch (err) {
      console.error("Failed to publish match:", err);
    } finally {
      setPublishing(false);
    }
  };

  const handleAssignUma = async (charaId: number, outfitId?: number) => {
    if (!searchContext || !match) return;
    const teamId =
      searchContext.teamId ||
      (tournament?.teams ?? []).find((t) =>
        t.members?.some((m) => m.player?.id === searchContext.playerId)
      )?.id;
    if (!teamId) {
      alert("Could not determine the player's team.");
      return;
    }
    try {
      const res = await fetch("/api/uma/assign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          matchId: match.id,
          teamId,
          playerId: searchContext.playerId,
          charaId,
          outfitId,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        alert(json.error || "Failed to assign Uma.");
      }
      await fetchTournaments();
    } catch (err) {
      console.error("Failed to assign Uma:", err);
    } finally {
      setSearchModalOpen(false);
      setSearchContext(null);
    }
  };

  const handleRemoveUma = async (memberUmaId: string) => {
    if (!match) return;
    if (!window.confirm("Remove this Uma selection from the player?")) return;
    try {
      await fetch("/api/uma/remove", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberUmaId, matchId: match.id }),
      });
      await fetchTournaments();
    } catch (err) {
      console.error("Failed to remove Uma:", err);
    }
  };

  const handleUpdateGate = async (participantId: string, gateNumber: number | null) => {
    if (!participantId) return;
    try {
      const res = await fetch("/api/uma/gate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ participantId, gateNumber }),
      });
      const json = await res.json();
      if (!json.success) {
        alert(json.error || "Failed to update gate number.");
        return;
      }
      await fetchTournaments();
    } catch (err) {
      console.error("Failed to update gate:", err);
    }
  };

  const handleUpdateRunningStyle = async (participantId: string, runningStyle: string) => {
    if (!participantId) return;
    try {
      const res = await fetch("/api/uma/gate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          participantId,
          runningStyle: runningStyle || null,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        alert(json.error || "Failed to update running style.");
        return;
      }
      await fetchTournaments();
    } catch (err) {
      console.error("Failed to update running style:", err);
    }
  };

  const handleReorderParticipant = async (
    teamId: string,
    list: Participant[],
    index: number,
    direction: -1 | 1
  ) => {
    if (!match || index < 0) return;
    const target = index + direction;
    if (target < 0 || target >= list.length) return;
    const reordered = [...list];
    const tmp = reordered[index];
    reordered[index] = reordered[target];
    reordered[target] = tmp;
    const orders = reordered.map((p, i) => ({ participantId: p.id, order: i }));
    try {
      const res = await fetch("/api/uma/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ matchId: match.id, teamId, orders }),
      });
      const json = await res.json();
      if (!json.success) {
        alert(json.error || "Failed to reorder players.");
        return;
      }
      await fetchTournaments();
    } catch (err) {
      console.error("Failed to reorder players:", err);
    }
  };

  const handleAddPlayer = async (teamId: string) => {
    if (!newPlayerName.trim()) return;
    setSavingPlayer(true);
    try {
      await fetch("/api/players", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ teamId, name: newPlayerName.trim() }),
      });
      setNewPlayerName("");
      setAddingPlayerTeamId(null);
      await fetchTournaments();
    } catch (err) {
      console.error("Failed to add player:", err);
    } finally {
      setSavingPlayer(false);
    }
  };

  const handleAddTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tournament || !newTeamName.trim()) return;
    setSavingTeam(true);
    try {
      await fetch("/api/teams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tournamentId: tournament.id,
          name: newTeamName.trim(),
          color: newTeamColor,
          logoUrl: newTeamLogoUrl || null,
          order: (tournament.teams?.length || 0) + 1,
        }),
      });
      setNewTeamName("");
      setNewTeamLogoUrl(null);
      setIsAddingTeam(false);
      await fetchTournaments();
    } catch (err) {
      console.error("Failed to create team:", err);
    } finally {
      setSavingTeam(false);
    }
  };

  const handleCreateMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!group) return;
    try {
      const res = await fetch("/api/matches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          groupId: group.id,
          ...newMatchData,
          distance: Number(newMatchData.distance),
        }),
      });
      const json = await res.json();
      if (json.success) {
        setNewMatchModalOpen(false);
        await fetchTournaments();
        setSelectedMatchId(json.data.id);
        flashNotice("New match created.");
      }
    } catch (err) {
      console.error("Failed to create match:", err);
    }
  };

  const getWeatherIcon = (w?: string) => {
    switch (w?.toLowerCase()) {
      case "rainy":
        return <CloudRain className="w-4 h-4" style={{ color: "var(--theme-blue)" }} />;
      case "cloudy":
        return <Cloud className="w-4 h-4" style={{ color: "var(--theme-text-muted)" }} />;
      case "snowy":
        return <Snowflake className="w-4 h-4" style={{ color: "var(--theme-blue)" }} />;
      default:
        return <Sun className="w-4 h-4" style={{ color: "var(--theme-yellow)" }} />;
    }
  };

  const isCurrentMatchPublished = overlay?.currentMatchId === match?.id;

  const allTournamentPlayers: Player[] = [];
  (tournament?.teams ?? []).forEach((t) => {
    (t.members ?? []).forEach((m) => {
      if (m.player) allTournamentPlayers.push(m.player);
    });
  });

  if (!loaded) {
    return (
      <AdminShell loading>
        <div className="max-w-7xl mx-auto">
          <MatchesSkeleton />
        </div>
      </AdminShell>
    );
  }

  if (loadError && !tournament) {
    return (
      <AdminShell>
        <div className="max-w-7xl mx-auto">
          <ErrorState message={loadError} onRetry={() => void fetchTournaments()} />
        </div>
      </AdminShell>
    );
  }

  if (!tournament) {
    return (
      <AdminShell>
        <div
          className="max-w-7xl mx-auto rounded-2xl p-10 text-center space-y-3"
          style={{
            backgroundColor: "var(--theme-surface)",
            border: "1.5px dashed var(--theme-border)",
          }}
        >
          <p className="text-sm font-bold">
            Belum ada turnamen. Buat turnamen pertama untuk mulai mengatur pertandingan.
          </p>
          <Link
            href="/admin/tournaments"
            className="inline-flex px-4 py-2 rounded-lg text-xs font-extrabold"
            style={{
              backgroundColor: "var(--theme-primary-deep)",
              color: "var(--theme-primary-fg)",
            }}
          >
            Create Tournament
          </Link>
        </div>
      </AdminShell>
    );
  }

  return (
    <AdminShell
      tournament={tournament}
      currentGroup={group}
      currentMatch={match}
      overlayMode={overlay?.overlayMode}
      isMatchPublished={isCurrentMatchPublished}
      onPublishMatch={handlePublishMatch}
      publishing={publishing}
    >
      <div className="space-y-6 max-w-7xl mx-auto">
        {publishSuccess && (
          <div
            className="px-4 py-3 rounded-xl text-xs font-bold flex items-center gap-2 shadow-xs"
            style={{
              backgroundColor: "var(--theme-secondary)",
              border: "1px solid var(--theme-primary)",
              color: "var(--theme-primary-deep)",
            }}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{publishSuccess}</span>
          </div>
        )}

        {/* Navigation & Selection Bar */}
        <div
          className="rounded-xl p-4 flex flex-wrap items-center justify-between gap-4"
          style={{
            backgroundColor: "var(--theme-surface)",
            border: "1px solid var(--theme-border)",
          }}
        >
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span
                className="text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--theme-text-muted)" }}
              >
                Tournament:
              </span>
              <select
                value={tournament.id}
                onChange={(e) => {
                  setSelectedTournamentId(e.target.value);
                  const newT = tournaments.find((t) => t.id === e.target.value);
                  if (newT?.groups?.length) {
                    setSelectedGroupId(newT.groups[0].id);
                    if (newT.groups[0].matches?.length) {
                      setSelectedMatchId(newT.groups[0].matches[0].id);
                    }
                  }
                }}
                className="text-xs font-bold rounded-lg px-3 py-1.5 focus:outline-none"
                style={{
                  backgroundColor: "var(--theme-surface-muted)",
                  border: "1px solid var(--theme-border)",
                  color: "var(--theme-text)",
                }}
              >
                {tournaments.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.status})
                  </option>
                ))}
              </select>
            </div>

            {groups.length > 0 && (
              <div className="flex items-center gap-2">
                <span
                  className="text-xs font-bold uppercase tracking-wider"
                  style={{ color: "var(--theme-text-muted)" }}
                >
                  Group:
                </span>
                <select
                  value={group?.id ?? ""}
                  onChange={(e) => {
                    setSelectedGroupId(e.target.value);
                    const newG = groups.find((g) => g.id === e.target.value);
                    if (newG?.matches?.length) {
                      setSelectedMatchId(newG.matches[0].id);
                    }
                  }}
                  className="text-xs font-bold rounded-lg px-3 py-1.5 focus:outline-none"
                  style={{
                    backgroundColor: "var(--theme-surface-muted)",
                    border: "1px solid var(--theme-border)",
                    color: "var(--theme-text)",
                  }}
                >
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {matches.length > 0 && (
              <div className="flex items-center gap-2">
                <span
                  className="text-xs font-bold uppercase tracking-wider"
                  style={{ color: "var(--theme-text-muted)" }}
                >
                  Match:
                </span>
                <select
                  value={match?.id ?? ""}
                  onChange={(e) => setSelectedMatchId(e.target.value)}
                  className="font-mono text-xs font-bold rounded-lg px-3 py-1.5 focus:outline-none"
                  style={{
                    backgroundColor: "var(--theme-secondary)",
                    border: "1px solid var(--theme-primary)",
                    color: "var(--theme-primary-deep)",
                  }}
                >
                  {matches.map((m) => (
                    <option key={m.id} value={m.id}>
                      Match {m.matchNumber}: {m.title || `${m.raceType} ${m.distance}m`} ({m.status})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {allTournamentMatches.length > 1 && match && (
              <button
                type="button"
                onClick={() => {
                  const other = allTournamentMatches.find((m) => m.id !== match.id);
                  setDuplicateSourceMatchId(other?.id || "");
                  setDuplicateModalOpen(true);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                style={{
                  backgroundColor: "var(--theme-surface-muted)",
                  border: "1px solid var(--theme-border)",
                }}
                title="Copy reusable track & race configuration from another match"
              >
                <Copy className="w-3.5 h-3.5" style={{ color: "var(--theme-primary-deep)" }} />
                <span>Copy Config</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setQuickPreviewOpen(true)}
              disabled={!tournament}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
              style={{
                backgroundColor: "var(--theme-surface-muted)",
                border: "1px solid var(--theme-border)",
              }}
              title="Preview the current match overlay before publishing it to OBS"
            >
              <Eye className="w-3.5 h-3.5" style={{ color: "var(--theme-primary-deep)" }} />
              <span>Quick Preview</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setNewMatchData((prev) => ({
                  ...prev,
                  matchNumber: (matches.length || 0) + 1,
                }));
                setNewMatchModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
              style={{
                backgroundColor: "var(--theme-surface-muted)",
                border: "1px solid var(--theme-border)",
              }}
            >
              <Plus className="w-3.5 h-3.5" style={{ color: "var(--theme-primary-deep)" }} />
              <span>Add Match</span>
            </button>

            <button
              type="button"
              onClick={handlePublishMatch}
              disabled={publishing || isCurrentMatchPublished}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer disabled:cursor-default"
              style={
                isCurrentMatchPublished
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
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : isCurrentMatchPublished ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <Radio className="w-3.5 h-3.5" />
              )}
              <span>{isCurrentMatchPublished ? "Published to OBS" : "Publish to OBS"}</span>
            </button>
          </div>
        </div>

        {/* Section Workflow Tabs */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1"
          style={{ borderBottom: "1px solid var(--theme-border)" }}
        >
          {[
            { id: "overview" as const, label: "Match Overview", icon: Activity },
            {
              id: "sectionA" as const,
              label: "Section A — Tournament Info",
              icon: Trophy,
              isDirty: isSectionADirty,
            },
            {
              id: "sectionB" as const,
              label: "Section B — Track Info",
              icon: Flame,
              isDirty: isSectionBDirty,
            },
            {
              id: "sectionC" as const,
              label: `Section C — Participants & Uma (${allTournamentPlayers.length}/18)`,
              icon: Users,
            },
            { id: "results" as const, label: "Match Results", icon: ListOrdered },
            { id: "overlay" as const, label: "Overlay & Preview", icon: Eye },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                type="button"
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className="flex items-center gap-2 px-3.5 py-2 rounded-t-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                style={
                  isActive
                    ? {
                        backgroundColor: "var(--theme-secondary)",
                        color: "var(--theme-primary-deep)",
                        borderBottom: "2px solid var(--theme-primary-deep)",
                      }
                    : {
                        color: "var(--theme-text-muted)",
                        borderBottom: "2px solid transparent",
                      }
                }
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {tab.isDirty && (
                  <span
                    className="w-2 h-2 rounded-full animate-pulse"
                    style={{ backgroundColor: "var(--theme-yellow)" }}
                    title="Unsaved changes"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* ========================================================================= */}
        {/* TAB 1: OVERVIEW */}
        {/* ========================================================================= */}
        {activeTab === "overview" && match && (
          <div className="space-y-6">
            <SetupChecklist tournament={tournament} matchId={match.id} compact />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div
                className="lg:col-span-8 rounded-xl p-6 space-y-6"
                style={{
                  backgroundColor: "var(--theme-surface)",
                  border: "1px solid var(--theme-border)",
                }}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <span
                        className="px-2 py-0.5 rounded font-extrabold text-xs font-display"
                        style={{
                          backgroundColor: "var(--theme-primary-deep)",
                          color: "var(--theme-primary-fg)",
                        }}
                      >
                        MATCH {match.matchNumber}
                      </span>
                      <span
                        className="text-xs font-bold uppercase tracking-wider"
                        style={{ color: "var(--theme-primary-deep)" }}
                      >
                        {match.raceType} RACE
                      </span>
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase"
                        style={
                          match.status === "Live"
                            ? { backgroundColor: "var(--theme-coral)", color: "#FFFFFF" }
                            : {
                                backgroundColor: "var(--theme-surface-muted)",
                                border: "1px solid var(--theme-border)",
                                color: "var(--theme-text-muted)",
                              }
                        }
                      >
                        ● {match.status}
                      </span>
                      {isCurrentMatchPublished && (
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase flex items-center gap-1"
                          style={{
                            backgroundColor: "var(--theme-secondary)",
                            color: "var(--theme-primary-deep)",
                            border: "1px solid var(--theme-primary)",
                          }}
                        >
                          <CheckCircle2 className="w-3 h-3" /> Live On OBS
                        </span>
                      )}
                    </div>
                    <h2 className="text-xl font-black font-display">
                      {match.title || `Match ${match.matchNumber}`}
                    </h2>
                    <p className="text-xs mt-1" style={{ color: "var(--theme-text-muted)" }}>
                      {tournament.name} • {tournament.stage || "Group Stage"} • {group.name} •{" "}
                      <strong>{allTournamentPlayers.length} Players Registered</strong>
                    </p>
                  </div>

                  {/* Status Switcher */}
                  <div
                    className="flex items-center gap-1 p-1 rounded-lg"
                    style={{
                      backgroundColor: "var(--theme-surface-muted)",
                      border: "1px solid var(--theme-border)",
                    }}
                  >
                    {["Upcoming", "Live", "Completed"].map((st) => (
                      <button
                        type="button"
                        key={st}
                        onClick={() => handleUpdateStatus(st)}
                        className="px-2.5 py-1 rounded-md text-xs font-bold transition-all cursor-pointer"
                        style={
                          matchStatus === st
                            ? st === "Live"
                              ? { backgroundColor: "var(--theme-coral)", color: "#FFFFFF" }
                              : {
                                  backgroundColor: "var(--theme-primary-deep)",
                                  color: "var(--theme-primary-fg)",
                                }
                            : { color: "var(--theme-text-muted)" }
                        }
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Race Conditions Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    {
                      label: "Course & Distance",
                      val: `${match.trackName} ${match.distance}m`,
                      sub: match.surface,
                    },
                    {
                      label: "Weather",
                      val: match.weather,
                      sub: "Atmosphere",
                      icon: getWeatherIcon(match.weather),
                    },
                    {
                      label: "Track Condition",
                      val: match.trackCondition,
                      sub: "Surface State",
                    },
                    {
                      label: "Overlay Mode",
                      val: (overlay?.participantDisplayMode || "team").toUpperCase(),
                      sub: `Scene: ${(overlay?.overlayMode || "lobby").toUpperCase()}`,
                    },
                  ].map((box) => (
                    <div
                      key={box.label}
                      className="p-3 rounded-xl"
                      style={{
                        backgroundColor: "var(--theme-surface-muted)",
                        border: "1px solid var(--theme-border)",
                      }}
                    >
                      <span
                        className="text-[10px] font-bold uppercase tracking-wider block"
                        style={{ color: "var(--theme-text-muted)" }}
                      >
                        {box.label}
                      </span>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        {box.icon}
                        <span className="text-sm font-black font-display truncate">{box.val}</span>
                      </div>
                      <span
                        className="text-[11px] font-semibold block"
                        style={{ color: "var(--theme-primary-deep)" }}
                      >
                        {box.sub}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Quick Roster Summary */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5">
                      <Users className="w-4 h-4" style={{ color: "var(--theme-primary-deep)" }} />
                      <span>
                        Teams &amp; Uma Lineup ({tournament.teams?.length || 0} Teams,{" "}
                        {allTournamentPlayers.length}/18 Players)
                      </span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab("sectionC")}
                      className="text-xs font-bold flex items-center gap-1 cursor-pointer"
                      style={{ color: "var(--theme-primary-deep)" }}
                    >
                      <span>Manage Lineups &amp; Gates</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {(tournament.teams ?? []).map((team) => {
                      const players = team.members?.map((m) => m.player) ?? [];
                      return (
                        <div
                          key={team.id}
                          className="p-3.5 rounded-xl space-y-2.5"
                          style={{
                            backgroundColor: "var(--theme-surface-muted)",
                            borderTop: `3px solid ${team.color || "#246B4B"}`,
                            borderRight: "1px solid var(--theme-border)",
                            borderBottom: "1px solid var(--theme-border)",
                            borderLeft: "1px solid var(--theme-border)",
                          }}
                        >
                          <div
                            className="flex items-center justify-between pb-2"
                            style={{ borderBottom: "1px solid var(--theme-border)" }}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: team.color || "#246B4B" }}
                              />
                              <span className="text-xs font-black font-display truncate">
                                {team.name}
                              </span>
                            </div>
                            <span
                              className="text-[10px] font-bold shrink-0"
                              style={{ color: "var(--theme-text-muted)" }}
                            >
                              {players.length}P
                            </span>
                          </div>

                          <div className="space-y-2">
                            {players.map((p) => {
                              const uma = (match?.memberUmas ?? []).find(
                                (u) => u.playerId === p.id
                              );
                              const avatarImg =
                                uma?.outfit?.thumbImg || uma?.character?.thumbImg;
                              return (
                                <div
                                  key={p.id}
                                  className="flex items-center justify-between gap-2 text-xs"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <div
                                      className="w-7 h-7 rounded-md overflow-hidden shrink-0 relative flex items-center justify-center"
                                      style={{
                                        backgroundColor: "var(--theme-surface)",
                                        border: "1px solid var(--theme-border)",
                                      }}
                                    >
                                      {avatarImg ? (
                                        <Image
                                          src={avatarImg}
                                          alt={uma?.character.nameEn || "Uma"}
                                          width={28}
                                          height={28}
                                          className="w-full h-full object-cover"
                                        />
                                      ) : (
                                        <span
                                          className="text-[10px] font-bold"
                                          style={{ color: "var(--theme-text-muted)" }}
                                        >
                                          –
                                        </span>
                                      )}
                                    </div>
                                    <div className="min-w-0">
                                      <div className="font-bold truncate">{p.name}</div>
                                      <div
                                        className="text-[10px] truncate"
                                        style={{ color: "var(--theme-text-muted)" }}
                                      >
                                        {uma ? uma.character.nameEn : "Belum ada Uma"}
                                      </div>
                                    </div>
                                  </div>
                                  {uma?.gateNumber && (
                                    <span
                                      className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded"
                                      style={{
                                        backgroundColor: "var(--theme-secondary)",
                                        color: "var(--theme-primary-deep)",
                                      }}
                                    >
                                      G{uma.gateNumber}
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right Column: Live Preview & Quick Sources */}
              <div className="lg:col-span-4 space-y-6">
                <div
                  className="rounded-xl p-5 space-y-4"
                  style={{
                    backgroundColor: "var(--theme-surface)",
                    border: "1px solid var(--theme-border)",
                  }}
                >
                  <div
                    className="flex items-center justify-between pb-3"
                    style={{ borderBottom: "1px solid var(--theme-border)" }}
                  >
                    <div className="flex items-center gap-2">
                      <Radio className="w-4 h-4" style={{ color: "var(--theme-primary-deep)" }} />
                      <h3 className="text-xs font-black uppercase tracking-wider font-display">
                        OBS Broadcast Status
                      </h3>
                    </div>
                    <a
                      href={`/overlay/${tournament.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] font-bold flex items-center gap-1"
                      style={{ color: "var(--theme-primary-deep)" }}
                    >
                      <span>Popout</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  <OverlayPreviewFrame
                    src={`/overlay/${tournament.id}`}
                    canvasPreset={overlay?.canvasPreset || "1080p"}
                    badgeLabel={overlay?.overlayMode || "lobby"}
                    matchId={match.id}
                    title="Mini Overlay Preview"
                  />

                  <Link
                    href="/admin/overlay"
                    className="w-full py-2 rounded-lg text-xs font-extrabold text-center block"
                    style={{
                      backgroundColor: "var(--theme-primary-deep)",
                      color: "var(--theme-primary-fg)",
                    }}
                  >
                    Configure Display Mode &amp; Overlay →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 2: SECTION A — TOURNAMENT INFO */}
        {/* ========================================================================= */}
        {activeTab === "sectionA" && (
          <div
            className="max-w-3xl rounded-xl p-6 space-y-6"
            style={{
              backgroundColor: "var(--theme-surface)",
              border: "1px solid var(--theme-border)",
            }}
          >
            <div
              className="pb-4 flex items-start justify-between"
              style={{ borderBottom: "1px solid var(--theme-border)" }}
            >
              <div>
                <div className="flex items-center gap-2">
                  <Trophy className="w-5 h-5" style={{ color: "var(--theme-primary-deep)" }} />
                  <h2 className="text-base font-black uppercase tracking-wider font-display">
                    Section A — Tournament Information
                  </h2>
                </div>
                <p className="text-xs mt-1" style={{ color: "var(--theme-text-muted)" }}>
                  Configure tournament header values (Tournament Name, Day, Stage, Group Name, Match Number).
                </p>
              </div>
              {isSectionADirty && (
                <div
                  className="px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5"
                  style={{
                    backgroundColor: "#FEF3C7",
                    color: "#92400E",
                    border: "1px solid #F59E0B",
                  }}
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Unsaved Changes</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="text-xs font-bold block mb-1">Tournament Name</label>
                <input
                  type="text"
                  value={sectionAForm.tournamentName}
                  onChange={(e) =>
                    setSectionAForm({ ...sectionAForm, tournamentName: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg text-sm font-semibold focus:outline-none"
                  style={{
                    backgroundColor: "var(--theme-surface-muted)",
                    border: "1px solid var(--theme-border)",
                  }}
                />
              </div>

              <div>
                <label className="text-xs font-bold block mb-1">Tournament Day</label>
                <input
                  type="text"
                  value={sectionAForm.day}
                  onChange={(e) => setSectionAForm({ ...sectionAForm, day: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg text-sm font-semibold"
                  style={{
                    backgroundColor: "var(--theme-surface-muted)",
                    border: "1px solid var(--theme-border)",
                  }}
                />
              </div>

              <div>
                <label className="text-xs font-bold block mb-1">Tournament Stage</label>
                <input
                  type="text"
                  value={sectionAForm.stage}
                  onChange={(e) => setSectionAForm({ ...sectionAForm, stage: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg text-sm font-semibold"
                  style={{
                    backgroundColor: "var(--theme-surface-muted)",
                    border: "1px solid var(--theme-border)",
                  }}
                />
              </div>

              <div>
                <label className="text-xs font-bold block mb-1">Group Name</label>
                <input
                  type="text"
                  value={sectionAForm.groupName}
                  onChange={(e) => setSectionAForm({ ...sectionAForm, groupName: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg text-sm font-semibold"
                  style={{
                    backgroundColor: "var(--theme-surface-muted)",
                    border: "1px solid var(--theme-border)",
                  }}
                />
              </div>

              <div>
                <label className="text-xs font-bold block mb-1">Match Number</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={sectionAForm.matchNumber}
                  onChange={(e) =>
                    setSectionAForm({ ...sectionAForm, matchNumber: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-lg text-sm font-semibold"
                  style={{
                    backgroundColor: "var(--theme-surface-muted)",
                    border: "1px solid var(--theme-border)",
                  }}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="text-xs font-bold block mb-1">Match Display Title</label>
                <input
                  type="text"
                  value={sectionAForm.title}
                  onChange={(e) => setSectionAForm({ ...sectionAForm, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg text-sm font-semibold"
                  style={{
                    backgroundColor: "var(--theme-surface-muted)",
                    border: "1px solid var(--theme-border)",
                  }}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="text-xs font-bold block mb-1">
                  Player Limit per Match (1–18)
                </label>
                <input
                  type="number"
                  min={1}
                  max={18}
                  value={sectionAForm.maxPlayersPerMatch}
                  onChange={(e) =>
                    setSectionAForm({
                      ...sectionAForm,
                      maxPlayersPerMatch: Math.min(18, Math.max(1, Number(e.target.value) || 1)),
                    })
                  }
                  className="w-full sm:w-48 px-3 py-2 rounded-lg text-sm font-semibold"
                  style={{
                    backgroundColor: "var(--theme-surface-muted)",
                    border: "1px solid var(--theme-border)",
                  }}
                />
                <p className="text-[11px] mt-1" style={{ color: "var(--theme-text-muted)" }}>
                  Maximum number of players allowed in one match or team. The hard limit is 18.
                </p>
              </div>
            </div>

            <div
              className="flex items-center justify-between pt-4"
              style={{ borderTop: "1px solid var(--theme-border)" }}
            >
              <span className="text-xs" style={{ color: "var(--theme-text-muted)" }}>
                Changes sync immediately to OBS headers.
              </span>
              <button
                type="button"
                onClick={handleSaveSectionA}
                disabled={savingSection === "A"}
                className="flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs font-extrabold cursor-pointer"
                style={{
                  backgroundColor: "var(--theme-primary-deep)",
                  color: "var(--theme-primary-fg)",
                }}
              >
                {savingSection === "A" ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>Save Tournament Info</span>
              </button>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 3: SECTION B — TRACK INFORMATION */}
        {/* ========================================================================= */}
        {activeTab === "sectionB" && (
          <div
            className="max-w-3xl rounded-xl p-6 space-y-6"
            style={{
              backgroundColor: "var(--theme-surface)",
              border: "1px solid var(--theme-border)",
            }}
          >
            <div
              className="pb-4 flex flex-wrap items-start justify-between gap-3"
              style={{ borderBottom: "1px solid var(--theme-border)" }}
            >
              <div>
                <div className="flex items-center gap-2">
                  <Flame className="w-5 h-5" style={{ color: "var(--theme-primary-deep)" }} />
                  <h2 className="text-base font-black uppercase tracking-wider font-display">
                    Section B — Track Information
                  </h2>
                </div>
                <p className="text-xs mt-1" style={{ color: "var(--theme-text-muted)" }}>
                  Configure race type, course name, distance, surface, weather, and track conditions.
                </p>
              </div>

              <div className="flex items-center gap-2">
                {allTournamentMatches.length > 1 && match && (
                  <button
                    type="button"
                    onClick={() => {
                      const other = allTournamentMatches.find((m) => m.id !== match.id);
                      setDuplicateSourceMatchId(other?.id || "");
                      setDuplicateModalOpen(true);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                    style={{
                      backgroundColor: "var(--theme-surface-muted)",
                      border: "1px solid var(--theme-border)",
                    }}
                  >
                    <Copy className="w-3.5 h-3.5" style={{ color: "var(--theme-primary-deep)" }} />
                    <span>Duplicate from Another Match</span>
                  </button>
                )}

                {isSectionBDirty && (
                  <div
                    className="px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5"
                    style={{
                      backgroundColor: "#FEF3C7",
                      color: "#92400E",
                      border: "1px solid #F59E0B",
                    }}
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Unsaved</span>
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold block mb-1">Race Type</label>
                <select
                  value={sectionBForm.raceType}
                  onChange={(e) => setSectionBForm({ ...sectionBForm, raceType: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg text-sm font-semibold"
                  style={{
                    backgroundColor: "var(--theme-surface-muted)",
                    border: "1px solid var(--theme-border)",
                  }}
                >
                  <option value="Sprint">Sprint (1000m - 1400m)</option>
                  <option value="Mile">Mile (1600m)</option>
                  <option value="Medium">Medium (2000m - 2400m)</option>
                  <option value="Long">Long (2500m - 3600m)</option>
                  <option value="Dirt">Dirt</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold block mb-1">Track / Racecourse Name</label>
                <input
                  type="text"
                  value={sectionBForm.trackName}
                  onChange={(e) => setSectionBForm({ ...sectionBForm, trackName: e.target.value })}
                  placeholder="e.g. Hanshin, Tokyo, Kyoto"
                  className="w-full px-3 py-2 rounded-lg text-sm font-semibold"
                  style={{
                    backgroundColor: "var(--theme-surface-muted)",
                    border: "1px solid var(--theme-border)",
                  }}
                />
              </div>

              <div>
                <label className="text-xs font-bold block mb-1">Distance (Meters)</label>
                <input
                  type="number"
                  step={100}
                  value={sectionBForm.distance}
                  onChange={(e) =>
                    setSectionBForm({ ...sectionBForm, distance: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-lg text-sm font-semibold"
                  style={{
                    backgroundColor: "var(--theme-surface-muted)",
                    border: "1px solid var(--theme-border)",
                  }}
                />
              </div>

              <div>
                <label className="text-xs font-bold block mb-1">Track Surface</label>
                <select
                  value={sectionBForm.surface}
                  onChange={(e) => setSectionBForm({ ...sectionBForm, surface: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg text-sm font-semibold"
                  style={{
                    backgroundColor: "var(--theme-surface-muted)",
                    border: "1px solid var(--theme-border)",
                  }}
                >
                  <option value="Turf">Turf</option>
                  <option value="Dirt">Dirt</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold block mb-1">Weather</label>
                <select
                  value={sectionBForm.weather}
                  onChange={(e) => setSectionBForm({ ...sectionBForm, weather: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg text-sm font-semibold"
                  style={{
                    backgroundColor: "var(--theme-surface-muted)",
                    border: "1px solid var(--theme-border)",
                  }}
                >
                  <option value="Sunny">Sunny (Fine)</option>
                  <option value="Cloudy">Cloudy</option>
                  <option value="Rainy">Rainy</option>
                  <option value="Snowy">Snowy</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold block mb-1">Track Condition</label>
                <select
                  value={sectionBForm.trackCondition}
                  onChange={(e) =>
                    setSectionBForm({ ...sectionBForm, trackCondition: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg text-sm font-semibold"
                  style={{
                    backgroundColor: "var(--theme-surface-muted)",
                    border: "1px solid var(--theme-border)",
                  }}
                >
                  <option value="Firm">Firm</option>
                  <option value="Good">Good</option>
                  <option value="Yielding">Yielding</option>
                  <option value="Soft">Soft</option>
                  <option value="Heavy">Heavy</option>
                  <option value="Bad">Bad</option>
                </select>
              </div>
            </div>

            <div
              className="flex items-center justify-between pt-4"
              style={{ borderTop: "1px solid var(--theme-border)" }}
            >
              <span className="text-xs" style={{ color: "var(--theme-text-muted)" }}>
                Changes apply immediately to Track Details overlay.
              </span>
              <button
                type="button"
                onClick={handleSaveSectionB}
                disabled={savingSection === "B"}
                className="flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs font-extrabold cursor-pointer"
                style={{
                  backgroundColor: "var(--theme-primary-deep)",
                  color: "var(--theme-primary-fg)",
                }}
              >
                {savingSection === "B" ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>Save Track Info</span>
              </button>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 4: SECTION C — PARTICIPANTS & UMA (1 UMA PER PLAYER, UP TO 18 PLAYERS) */}
        {/* ========================================================================= */}
        {activeTab === "sectionC" && (
          <div className="space-y-6">
            <div
              className="rounded-xl p-5 flex flex-wrap items-center justify-between gap-4"
              style={{
                backgroundColor: "var(--theme-surface)",
                border: "1px solid var(--theme-border)",
              }}
            >
              <div>
                <div className="flex items-center gap-2">
                  <Users className="w-5 h-5" style={{ color: "var(--theme-primary-deep)" }} />
                  <h2 className="text-base font-black uppercase tracking-wider font-display">
                    Section C — Participants, Uma, Gates &amp; Running Styles
                  </h2>
                </div>
                <p className="text-xs mt-1" style={{ color: "var(--theme-text-muted)" }}>
                  Each player brings exactly 1 Uma per match (up to 18 players). Set gate number (1–18) and running strategy displayed on the participant card.
                </p>
              </div>

              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="text-xs font-bold" style={{ color: "var(--theme-text-muted)" }}>
                  Total Players:{" "}
                  <strong style={{ color: "var(--theme-primary-deep)" }}>
                    {allTournamentPlayers.length} / 18
                  </strong>
                </span>

                <button
                  type="button"
                  onClick={() => setIsAddingTeam(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                  style={{
                    backgroundColor: "var(--theme-surface-muted)",
                    border: "1px solid var(--theme-border)",
                  }}
                >
                  <Plus className="w-3.5 h-3.5" style={{ color: "var(--theme-primary-deep)" }} />
                  <span>Add Team</span>
                </button>

                <button
                  type="button"
                  onClick={() => setQuickPreviewOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                  style={{
                    backgroundColor: "var(--theme-secondary)",
                    color: "var(--theme-primary-deep)",
                    border: "1px solid var(--theme-primary)",
                  }}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Preview Overlay</span>
                </button>
              </div>
            </div>

            {isAddingTeam && (
              <form
                onSubmit={handleAddTeam}
                className="p-4 rounded-xl space-y-3"
                style={{
                  backgroundColor: "var(--theme-secondary)",
                  border: "1px solid var(--theme-primary)",
                }}
              >
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs font-black uppercase tracking-wider font-display">
                    Create Team:
                  </span>
                  <input
                    type="text"
                    value={newTeamName}
                    onChange={(e) => setNewTeamName(e.target.value)}
                    placeholder="Team Name (e.g. Team Spica)"
                    className="px-3 py-1.5 rounded-lg text-xs focus:outline-none"
                    style={{
                      backgroundColor: "var(--theme-surface)",
                      border: "1px solid var(--theme-border)",
                    }}
                    required
                  />
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold">Color:</span>
                    <input
                      type="color"
                      value={newTeamColor}
                      onChange={(e) => setNewTeamColor(e.target.value)}
                      className="w-7 h-7 rounded border cursor-pointer bg-transparent"
                    />
                  </div>
                  <div className="flex items-center gap-2 ml-auto">
                    <button
                      type="button"
                      onClick={() => setIsAddingTeam(false)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                      style={{
                        backgroundColor: "var(--theme-surface)",
                        border: "1px solid var(--theme-border)",
                      }}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingTeam}
                      className="px-4 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer"
                      style={{
                        backgroundColor: "var(--theme-primary-deep)",
                        color: "var(--theme-primary-fg)",
                      }}
                    >
                      {savingTeam ? "Creating..." : "Save Team"}
                    </button>
                  </div>
                </div>
                <TeamLogoUpload value={newTeamLogoUrl} onChange={setNewTeamLogoUrl} />
              </form>
            )}

            {(tournament?.teams ?? []).length === 0 ? (
              <div
                className="p-8 rounded-2xl text-center space-y-2.5"
                style={{
                  backgroundColor: "var(--theme-surface)",
                  border: "1.5px dashed var(--theme-border)",
                }}
              >
                <p className="text-sm font-bold">
                  Belum ada peserta. Tambahkan tim dan player untuk mulai membuat lineup.
                </p>
                <button
                  type="button"
                  onClick={() => setIsAddingTeam(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer"
                  style={{
                    backgroundColor: "var(--theme-primary-deep)",
                    color: "var(--theme-primary-fg)",
                  }}
                >
                  <Plus className="w-4 h-4" />
                  <span>Add First Team</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {(tournament?.teams ?? []).map((team) => {
                  const members = team.members ?? [];
                  return (
                    <div
                      key={team.id}
                      className="rounded-xl overflow-hidden flex flex-col"
                      style={{
                        backgroundColor: "var(--theme-surface)",
                        borderTop: `4px solid ${team.color || "#246B4B"}`,
                        borderRight: "1px solid var(--theme-border)",
                        borderBottom: "1px solid var(--theme-border)",
                        borderLeft: "1px solid var(--theme-border)",
                      }}
                    >
                      <div
                        className="px-4 py-3 flex items-center justify-between"
                        style={{
                          backgroundColor: "var(--theme-surface-muted)",
                          borderBottom: "1px solid var(--theme-border)",
                        }}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: team.color || "#246B4B" }}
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
                          <h3 className="text-sm font-black font-display truncate">{team.name}</h3>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className="text-[10px] font-mono font-bold uppercase"
                            style={{ color: "var(--theme-text-muted)" }}
                          >
                            {members.length}P
                          </span>
                          <button
                            type="button"
                            onClick={() => setEditingTeam(team)}
                            className="p-1 rounded-lg cursor-pointer"
                            style={{
                              backgroundColor: "var(--theme-surface)",
                              border: "1px solid var(--theme-border)",
                              color: "var(--theme-primary-deep)",
                            }}
                            title="Edit Team"
                          >
                            <Edit2 className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setAddingPlayerTeamId(team.id)}
                            className="px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                            style={{
                              backgroundColor: "var(--theme-surface)",
                              border: "1px solid var(--theme-border)",
                              color: "var(--theme-primary-deep)",
                            }}
                          >
                            <UserPlus className="w-3 h-3" />
                            <span>Add Player</span>
                          </button>
                        </div>
                      </div>

                      {addingPlayerTeamId === team.id && (
                        <div
                          className="p-3 flex items-center gap-2"
                          style={{
                            backgroundColor: "var(--theme-secondary)",
                            borderBottom: "1px solid var(--theme-border)",
                          }}
                        >
                          <input
                            type="text"
                            value={newPlayerName}
                            onChange={(e) => setNewPlayerName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                void handleAddPlayer(team.id);
                              }
                            }}
                            placeholder="Player / Trainer Name"
                            className="flex-1 px-2.5 py-1.5 rounded-lg text-xs focus:outline-none"
                            style={{
                              backgroundColor: "var(--theme-surface)",
                              border: "1px solid var(--theme-border)",
                            }}
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => handleAddPlayer(team.id)}
                            disabled={savingPlayer || !newPlayerName.trim()}
                            className="px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer disabled:opacity-40"
                            style={{
                              backgroundColor: "var(--theme-primary-deep)",
                              color: "var(--theme-primary-fg)",
                            }}
                          >
                            {savingPlayer ? "..." : "Add"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setAddingPlayerTeamId(null)}
                            className="p-1 cursor-pointer"
                            style={{ color: "var(--theme-text-muted)" }}
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      )}

                      <div className="p-3.5 space-y-3 flex-1">
                        {members.length === 0 ? (
                          <div
                            className="py-6 px-3 rounded-xl text-center text-xs space-y-2"
                            style={{
                              backgroundColor: "var(--theme-surface-muted)",
                              border: "1px dashed var(--theme-border)",
                              color: "var(--theme-text-muted)",
                            }}
                          >
                            <p>Belum ada peserta. Tambahkan player untuk mulai membuat lineup.</p>
                            <button
                              type="button"
                              onClick={() => setAddingPlayerTeamId(team.id)}
                              className="px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer"
                              style={{
                                backgroundColor: "var(--theme-primary-deep)",
                                color: "var(--theme-primary-fg)",
                              }}
                            >
                              + Add Player
                            </button>
                          </div>
                        ) : (
                          members.map((member) => {
                            const player = member.player;
                            const umas = (match?.memberUmas ?? [])
                              .filter((u) => u.playerId === player.id)
                              .sort((a, b) => a.selectionOrder - b.selectionOrder);
                            const count = umas.length;
                            const participant = (match?.participants ?? []).find(
                              (p) => p.playerId === player.id
                            );
                            const teamParticipants = (match?.participants ?? [])
                              .filter((p) => p.teamId === team.id)
                              .sort((a, b) => a.order - b.order);
                            const participantIndex = participant
                              ? teamParticipants.findIndex((p) => p.id === participant.id)
                              : -1;

                            return (
                              <div
                                key={member.id}
                                className="p-3 rounded-xl space-y-2.5"
                                style={{
                                  backgroundColor: "var(--theme-surface-muted)",
                                  border: "1px solid var(--theme-border)",
                                }}
                              >
                                <div
                                  className="flex items-center justify-between pb-2"
                                  style={{ borderBottom: "1px solid var(--theme-border)" }}
                                >
                                  <div>
                                    <span className="text-xs font-black font-display block">
                                      {player.name}
                                    </span>
                                    <span
                                      className="text-[10px]"
                                      style={{ color: "var(--theme-text-muted)" }}
                                    >
                                      Slot {member.order + 1}
                                    </span>
                                  </div>
                                  <span
                                    className="text-[10px] font-bold px-2 py-0.5 rounded-full font-mono"
                                    style={
                                      count === 1
                                        ? {
                                            backgroundColor: "var(--theme-secondary)",
                                            color: "var(--theme-primary-deep)",
                                            border: "1px solid var(--theme-primary)",
                                          }
                                        : {
                                            backgroundColor: "var(--theme-surface)",
                                            color: "var(--theme-text-muted)",
                                            border: "1px solid var(--theme-border)",
                                          }
                                    }
                                  >
                                    {count === 1 ? "1 Uma Ready" : "No Uma"}
                                  </span>
                                </div>

                                {umas.map((uma, slotIdx) => {
                                  const avatarImg =
                                    uma.outfit?.thumbImg || uma.character?.thumbImg;
                                  const outfitLabel =
                                    uma.outfit?.outfitName || uma.outfit?.titleEn;
                                  const autoStyle = normalizeRunningStyle(
                                    uma.outfit?.runningStyle
                                  );

                                  return (
                                    <div key={uma.id} className="space-y-2">
                                      <div
                                        className="p-2 rounded-lg flex items-center justify-between gap-2"
                                        style={{
                                          backgroundColor: "var(--theme-surface)",
                                          border: "1px solid var(--theme-border)",
                                        }}
                                      >
                                        <div className="flex items-center gap-2.5 min-w-0">
                                          <div
                                            className="w-10 h-10 rounded-lg relative shrink-0 overflow-hidden"
                                            style={{
                                              backgroundColor: "var(--theme-surface-muted)",
                                              border: "1px solid var(--theme-border)",
                                            }}
                                          >
                                            {avatarImg ? (
                                              <Image
                                                src={avatarImg}
                                                alt={uma.character.nameEn}
                                                width={40}
                                                height={40}
                                                className="w-full h-full object-cover"
                                              />
                                            ) : null}
                                          </div>
                                          <div className="min-w-0">
                                            <div className="text-xs font-extrabold truncate font-display">
                                              {uma.character.nameEn}
                                            </div>
                                            {outfitLabel && (
                                              <span
                                                className="inline-block px-1.5 py-0.5 rounded text-[9px] font-bold uppercase truncate max-w-[140px]"
                                                style={{
                                                  backgroundColor: "var(--theme-secondary)",
                                                  color: "var(--theme-primary-deep)",
                                                }}
                                              >
                                                {outfitLabel}
                                              </span>
                                            )}
                                          </div>
                                        </div>

                                        <div className="flex items-center gap-1 shrink-0">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleReorderParticipant(
                                                team.id,
                                                teamParticipants,
                                                participantIndex,
                                                -1
                                              )
                                            }
                                            disabled={participantIndex <= 0}
                                            className="p-1 disabled:opacity-30 cursor-pointer"
                                            style={{ color: "var(--theme-text-muted)" }}
                                            title="Move Up"
                                          >
                                            <ArrowUp className="w-3 h-3" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleReorderParticipant(
                                                team.id,
                                                teamParticipants,
                                                participantIndex,
                                                1
                                              )
                                            }
                                            disabled={
                                              participantIndex < 0 ||
                                              participantIndex >= teamParticipants.length - 1
                                            }
                                            className="p-1 disabled:opacity-30 cursor-pointer"
                                            style={{ color: "var(--theme-text-muted)" }}
                                            title="Move Down"
                                          >
                                            <ArrowDown className="w-3 h-3" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setSearchContext({
                                                teamId: team.id,
                                                playerId: player.id,
                                                playerName: player.name,
                                                slotNumber: slotIdx + 1,
                                                currentUmaName: `${uma.character.nameEn} (${
                                                  outfitLabel || "Original"
                                                })`,
                                              });
                                              setSearchModalOpen(true);
                                            }}
                                            className="p-1 cursor-pointer"
                                            style={{ color: "var(--theme-primary-deep)" }}
                                            title="Replace Character or Outfit"
                                          >
                                            <Edit2 className="w-3 h-3" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => handleRemoveUma(uma.id)}
                                            className="p-1 cursor-pointer"
                                            style={{ color: "var(--theme-coral)" }}
                                            title="Remove Uma"
                                          >
                                            <Trash2 className="w-3 h-3" />
                                          </button>
                                        </div>
                                      </div>

                                      {/* Gate & Running Style Inline Row */}
                                      <div className="grid grid-cols-2 gap-2">
                                        <div
                                          className="flex items-center justify-between px-2 py-1 rounded-lg"
                                          style={{
                                            backgroundColor: "var(--theme-surface)",
                                            border: "1px solid var(--theme-border)",
                                          }}
                                        >
                                          <span
                                            className="text-[10px] font-bold"
                                            style={{ color: "var(--theme-text-muted)" }}
                                          >
                                            Gate (1–18):
                                          </span>
                                          <input
                                            key={`gate-${uma.id}-${uma.gateNumber ?? "empty"}`}
                                            type="number"
                                            min={1}
                                            max={18}
                                            defaultValue={uma.gateNumber ?? ""}
                                            onBlur={(e) => {
                                              const raw = e.target.value.trim();
                                              const val = raw ? Number(raw) : null;
                                              if (val !== null && (Number.isNaN(val) || val < 1 || val > 18)) {
                                                alert("Gate number must be between 1 and 18.");
                                                e.target.value = uma.gateNumber ? String(uma.gateNumber) : "";
                                                return;
                                              }
                                              if (val !== (uma.gateNumber ?? null)) {
                                                void handleUpdateGate(uma.participantId ?? "", val);
                                              }
                                            }}
                                            className="w-10 text-right font-mono text-xs font-extrabold bg-transparent focus:outline-none"
                                            style={{ color: "var(--theme-primary-deep)" }}
                                            placeholder="–"
                                          />
                                        </div>

                                        <select
                                          value={uma.runningStyle ?? ""}
                                          onChange={(e) =>
                                            handleUpdateRunningStyle(
                                              uma.participantId ?? "",
                                              e.target.value
                                            )
                                          }
                                          title="Select the running strategy displayed on the participant card."
                                          className="px-2 py-1 rounded-lg text-[11px] font-bold focus:outline-none"
                                          style={{
                                            backgroundColor: "var(--theme-surface)",
                                            border: "1px solid var(--theme-border)",
                                            color: "var(--theme-text)",
                                          }}
                                        >
                                          {RUNNING_STYLE_OPTIONS.map((opt) => (
                                            <option key={opt.value} value={opt.value}>
                                              {opt.value === ""
                                                ? autoStyle
                                                  ? `Auto (${autoStyle.label})`
                                                  : "Running Style: Auto"
                                                : opt.label}
                                            </option>
                                          ))}
                                        </select>
                                      </div>
                                    </div>
                                  );
                                })}

                                {count === 0 && (
                                  <div className="space-y-1.5">
                                    <p
                                      className="text-[11px]"
                                      style={{ color: "var(--theme-text-muted)" }}
                                    >
                                      Peserta ini belum memiliki Uma. Pilih karakter dan outfit sebelum menyimpan lineup.
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSearchContext({
                                          teamId: team.id,
                                          playerId: player.id,
                                          playerName: player.name,
                                          slotNumber: 1,
                                        });
                                        setSearchModalOpen(true);
                                      }}
                                      className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-extrabold cursor-pointer"
                                      style={{
                                        backgroundColor: "var(--theme-secondary)",
                                        color: "var(--theme-primary-deep)",
                                        border: "1px dashed var(--theme-primary)",
                                      }}
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                      <span>Assign Uma &amp; Outfit</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 5: MATCH RESULTS */}
        {/* ========================================================================= */}
        {activeTab === "results" && match && (
          <div
            className="max-w-4xl rounded-xl p-6 space-y-5"
            style={{
              backgroundColor: "var(--theme-surface)",
              border: "1px solid var(--theme-border)",
            }}
          >
            <div
              className="flex items-center justify-between pb-4"
              style={{ borderBottom: "1px solid var(--theme-border)" }}
            >
              <div>
                <div className="flex items-center gap-2">
                  <ListOrdered className="w-5 h-5" style={{ color: "var(--theme-primary-deep)" }} />
                  <h2 className="text-base font-black uppercase tracking-wider font-display">
                    Match Finish Order &amp; Results
                  </h2>
                </div>
                <p className="text-xs mt-1" style={{ color: "var(--theme-text-muted)" }}>
                  Recorded finish positions &amp; team scores displayed on Result Mode overlay.
                </p>
              </div>

              <span
                className="px-2.5 py-1 rounded-lg text-xs font-bold"
                style={{
                  backgroundColor: "var(--theme-secondary)",
                  color: "var(--theme-primary-deep)",
                  border: "1px solid var(--theme-primary)",
                }}
              >
                Match {match.matchNumber} ({match.status})
              </span>
            </div>

            {match.results?.length > 0 ? (
              <div
                className="rounded-xl overflow-hidden"
                style={{ border: "1px solid var(--theme-border)" }}
              >
                <table className="w-full text-left text-xs">
                  <thead
                    style={{
                      backgroundColor: "var(--theme-surface-muted)",
                      borderBottom: "1px solid var(--theme-border)",
                      color: "var(--theme-text-muted)",
                    }}
                  >
                    <tr>
                      <th className="py-2.5 px-4 font-bold">Rank</th>
                      <th className="py-2.5 px-4 font-bold">Uma Musume</th>
                      <th className="py-2.5 px-4 font-bold">Player</th>
                      <th className="py-2.5 px-4 font-bold text-right">Points</th>
                    </tr>
                  </thead>
                  <tbody>
                    {match.results.map((res) => {
                      const pos = res.rank ?? res.position ?? 0;
                      return (
                        <tr
                          key={res.id}
                          style={{ borderBottom: "1px solid var(--theme-border)" }}
                        >
                          <td className="py-2.5 px-4 font-mono font-black">#{pos}</td>
                          <td className="py-2.5 px-4">
                            <div className="flex items-center gap-2">
                              {res.character?.thumbImg && (
                                <Image
                                  src={res.character.thumbImg}
                                  alt={res.character.nameEn}
                                  width={24}
                                  height={24}
                                  className="w-6 h-6 rounded object-cover"
                                />
                              )}
                              <span className="font-bold">
                                {res.character?.nameEn || "Uma Runner"}
                              </span>
                            </div>
                          </td>
                          <td className="py-2.5 px-4 font-semibold">{res.player.name}</td>
                          <td
                            className="py-2.5 px-4 text-right font-mono font-extrabold"
                            style={{ color: "var(--theme-primary-deep)" }}
                          >
                            +{res.points} pts
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div
                className="p-8 text-center rounded-xl text-xs space-y-1.5"
                style={{
                  backgroundColor: "var(--theme-surface-muted)",
                  border: "1px dashed var(--theme-border)",
                  color: "var(--theme-text-muted)",
                }}
              >
                <p className="font-bold">No race results recorded for Match {match.matchNumber} yet.</p>
                <p>Results appear here and on the Result Mode overlay once recorded.</p>
              </div>
            )}
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 6: OVERLAY QUICK CONTROLS & LIVE PREVIEW */}
        {/* ========================================================================= */}
        {activeTab === "overlay" && tournament && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div
              className="lg:col-span-5 rounded-xl p-5 space-y-4"
              style={{
                backgroundColor: "var(--theme-surface)",
                border: "1px solid var(--theme-border)",
              }}
            >
              <div
                className="flex items-center justify-between pb-3"
                style={{ borderBottom: "1px solid var(--theme-border)" }}
              >
                <div className="flex items-center gap-2">
                  <Radio className="w-4 h-4" style={{ color: "var(--theme-primary-deep)" }} />
                  <h3 className="text-xs font-black uppercase tracking-wider font-display">
                    Quick Scene &amp; Mode Switcher
                  </h3>
                </div>
                <Link
                  href="/admin/overlay"
                  className="text-xs font-bold"
                  style={{ color: "var(--theme-primary-deep)" }}
                >
                  Full Settings →
                </Link>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {[
                  { id: "lobby", label: "Lobby Mode", desc: "Pre-race compact lineup" },
                  { id: "spotlight", label: "Uma Spotlight", desc: "Multi-Uma showcase" },
                  { id: "live", label: "Live Race", desc: "Transparent race HUD" },
                  { id: "result", label: "Result Mode", desc: "Rankings & scores" },
                  { id: "profile", label: "Profile Card", desc: "Single character bio" },
                ].map((m) => {
                  const isActive = overlay?.overlayMode === m.id;
                  return (
                    <button
                      type="button"
                      key={m.id}
                      onClick={async () => {
                        await fetch(`/api/overlay/${tournament.id}`, {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ overlayMode: m.id }),
                        });
                        await fetchTournaments();
                      }}
                      className="p-3 rounded-xl text-left transition-colors cursor-pointer"
                      style={{
                        backgroundColor: isActive
                          ? "var(--theme-primary-deep)"
                          : "var(--theme-surface-muted)",
                        color: isActive ? "var(--theme-primary-fg)" : "var(--theme-text)",
                        border: isActive
                          ? "1px solid var(--theme-primary-deep)"
                          : "1px solid var(--theme-border)",
                      }}
                    >
                      <span className="text-xs font-extrabold font-display block">{m.label}</span>
                      <span className="text-[10px] opacity-75 block">{m.desc}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                {(["individual", "team"] as const).map((dm) => {
                  const isActive = (overlay?.participantDisplayMode || "team") === dm;
                  return (
                    <button
                      key={dm}
                      type="button"
                      onClick={async () => {
                        await fetch(`/api/overlay/${tournament.id}`, {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ participantDisplayMode: dm }),
                        });
                        await fetchTournaments();
                      }}
                      className="px-3 py-2 rounded-lg text-xs font-extrabold capitalize cursor-pointer"
                      style={{
                        backgroundColor: isActive
                          ? "var(--theme-secondary)"
                          : "var(--theme-surface-muted)",
                        color: isActive ? "var(--theme-primary-deep)" : "var(--theme-text)",
                        border: isActive
                          ? "1.5px solid var(--theme-primary-deep)"
                          : "1px solid var(--theme-border)",
                      }}
                    >
                      {dm} Mode
                    </button>
                  );
                })}
              </div>

              <MatchControlSpotlightDeck
                tournamentId={tournament.id}
                currentOverlayMode={overlay?.overlayMode || "lobby"}
                activeSpotlightConfigId={
                  (overlay as { activeSpotlightConfigId?: string | null } | undefined)
                    ?.activeSpotlightConfigId
                }
                onOverlayChanged={async () => {
                  await fetchTournaments();
                }}
              />
            </div>

            <div
              className="lg:col-span-7 rounded-xl p-5 space-y-3"
              style={{
                backgroundColor: "var(--theme-surface)",
                border: "1px solid var(--theme-border)",
              }}
            >
              <div
                className="flex items-center justify-between pb-3"
                style={{ borderBottom: "1px solid var(--theme-border)" }}
              >
                <div className="flex items-center gap-2">
                  <Eye className="w-4 h-4" style={{ color: "var(--theme-primary-deep)" }} />
                  <h3 className="text-xs font-black uppercase tracking-wider font-display">
                    Live OBS Preview
                  </h3>
                </div>
                <a
                  href={`/overlay/${tournament.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-bold flex items-center gap-1"
                  style={{ color: "var(--theme-primary-deep)" }}
                >
                  <span>Open Standalone</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              <OverlayPreviewFrame
                src={`/overlay/${tournament.id}`}
                canvasPreset={overlay?.canvasPreset || "1080p"}
                badgeLabel={overlay?.overlayMode || "lobby"}
                matchId={match?.id}
                title="OBS Overlay Preview"
              />
            </div>
          </div>
        )}

        {/* Modal: Quick Overlay Preview */}
        {quickPreviewOpen && tournament && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4">
            <div
              className="w-full max-w-4xl rounded-2xl overflow-hidden shadow-2xl"
              style={{
                backgroundColor: "var(--theme-surface)",
                border: "1.5px solid var(--theme-border)",
              }}
            >
              <div
                className="px-5 py-3.5 flex items-center justify-between"
                style={{
                  backgroundColor: "var(--theme-secondary)",
                  borderBottom: "1px solid var(--theme-border)",
                }}
              >
                <div>
                  <h3 className="text-sm font-black font-display">Quick OBS Overlay Preview</h3>
                  <p className="text-[11px]" style={{ color: "var(--theme-text-muted)" }}>
                    Preview the current match overlay before publishing it to OBS.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href="/admin/overlay"
                    className="px-3 py-1.5 rounded-lg text-xs font-bold"
                    style={{
                      backgroundColor: "var(--theme-surface)",
                      border: "1px solid var(--theme-border)",
                      color: "var(--theme-primary-deep)",
                    }}
                  >
                    Overlay Settings
                  </Link>
                  <button
                    type="button"
                    onClick={() => setQuickPreviewOpen(false)}
                    className="p-1.5 cursor-pointer"
                    style={{ color: "var(--theme-text-muted)" }}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="p-5 space-y-3">
                <OverlayPreviewFrame
                  src={`/overlay/${tournament.id}`}
                  canvasPreset={overlay?.canvasPreset || "1080p"}
                  badgeLabel={`${overlay?.participantDisplayMode || "team"} · ${
                    overlay?.overlayMode || "lobby"
                  }`}
                  matchId={match?.id}
                  title="Quick Match Control Preview"
                />
              </div>
            </div>
          </div>
        )}

        {/* Modal: Duplicate Match Track/Race Config */}
        {duplicateModalOpen && match && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4">
            <div
              className="w-full max-w-md rounded-2xl p-5 shadow-2xl space-y-4"
              style={{
                backgroundColor: "var(--theme-surface)",
                border: "1.5px solid var(--theme-border)",
              }}
            >
              <div
                className="flex items-center justify-between pb-3"
                style={{ borderBottom: "1px solid var(--theme-border)" }}
              >
                <h3 className="text-sm font-black font-display">Duplicate Match Configuration</h3>
                <button
                  type="button"
                  onClick={() => setDuplicateModalOpen(false)}
                  className="p-1 cursor-pointer"
                  style={{ color: "var(--theme-text-muted)" }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs" style={{ color: "var(--theme-text-muted)" }}>
                Copy reusable track settings (race type, course, distance, surface, weather, track condition) into{" "}
                <strong>Match {match.matchNumber}</strong>. Participants, results, and published status are NOT copied.
              </p>

              <div>
                <label className="text-xs font-bold block mb-1">Source Match</label>
                <select
                  value={duplicateSourceMatchId}
                  onChange={(e) => setDuplicateSourceMatchId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg text-xs font-bold"
                  style={{
                    backgroundColor: "var(--theme-surface-muted)",
                    border: "1px solid var(--theme-border)",
                  }}
                >
                  {allTournamentMatches
                    .filter((m) => m.id !== match.id)
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.groupName} · Match {m.matchNumber}: {m.trackName} {m.distance}m (
                        {m.raceType}, {m.weather})
                      </option>
                    ))}
                </select>
              </div>

              <div
                className="flex items-center justify-end gap-2 pt-3"
                style={{ borderTop: "1px solid var(--theme-border)" }}
              >
                <button
                  type="button"
                  onClick={() => setDuplicateModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                  style={{
                    backgroundColor: "var(--theme-surface-muted)",
                    border: "1px solid var(--theme-border)",
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={duplicating || !duplicateSourceMatchId}
                  onClick={handleDuplicateConfigFromMatch}
                  className="px-4 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer disabled:opacity-40"
                  style={{
                    backgroundColor: "var(--theme-primary-deep)",
                    color: "var(--theme-primary-fg)",
                  }}
                >
                  {duplicating ? "Copying..." : "Copy Configuration"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Add New Match */}
        {newMatchModalOpen && group && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4">
            <div
              className="w-full max-w-lg rounded-2xl p-5 shadow-2xl space-y-4"
              style={{
                backgroundColor: "var(--theme-surface)",
                border: "1.5px solid var(--theme-border)",
              }}
            >
              <div
                className="flex items-center justify-between pb-3"
                style={{ borderBottom: "1px solid var(--theme-border)" }}
              >
                <h3 className="text-sm font-black font-display uppercase tracking-wider">
                  Create Match in {group.name}
                </h3>
                <button
                  type="button"
                  onClick={() => setNewMatchModalOpen(false)}
                  className="p-1 cursor-pointer"
                  style={{ color: "var(--theme-text-muted)" }}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateMatch} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold block mb-1">Match Number</label>
                    <input
                      type="number"
                      min={1}
                      value={newMatchData.matchNumber}
                      onChange={(e) =>
                        setNewMatchData({ ...newMatchData, matchNumber: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 rounded-lg text-xs"
                      style={{
                        backgroundColor: "var(--theme-surface-muted)",
                        border: "1px solid var(--theme-border)",
                      }}
                      required
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold block mb-1">Race Type</label>
                    <select
                      value={newMatchData.raceType}
                      onChange={(e) =>
                        setNewMatchData({ ...newMatchData, raceType: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg text-xs"
                      style={{
                        backgroundColor: "var(--theme-surface-muted)",
                        border: "1px solid var(--theme-border)",
                      }}
                    >
                      <option value="Sprint">Sprint</option>
                      <option value="Mile">Mile</option>
                      <option value="Medium">Medium</option>
                      <option value="Long">Long</option>
                      <option value="Dirt">Dirt</option>
                    </select>
                  </div>

                  <div className="col-span-2">
                    <label className="text-xs font-bold block mb-1">Match Title (Optional)</label>
                    <input
                      type="text"
                      value={newMatchData.title}
                      onChange={(e) =>
                        setNewMatchData({ ...newMatchData, title: e.target.value })
                      }
                      placeholder="e.g. Satsuki Sho Trials"
                      className="w-full px-3 py-2 rounded-lg text-xs"
                      style={{
                        backgroundColor: "var(--theme-surface-muted)",
                        border: "1px solid var(--theme-border)",
                      }}
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold block mb-1">Track Name</label>
                    <input
                      type="text"
                      value={newMatchData.trackName}
                      onChange={(e) =>
                        setNewMatchData({ ...newMatchData, trackName: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg text-xs"
                      style={{
                        backgroundColor: "var(--theme-surface-muted)",
                        border: "1px solid var(--theme-border)",
                      }}
                      required
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold block mb-1">Distance (m)</label>
                    <input
                      type="number"
                      step={100}
                      value={newMatchData.distance}
                      onChange={(e) =>
                        setNewMatchData({ ...newMatchData, distance: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 rounded-lg text-xs"
                      style={{
                        backgroundColor: "var(--theme-surface-muted)",
                        border: "1px solid var(--theme-border)",
                      }}
                      required
                    />
                  </div>
                </div>

                <div
                  className="flex items-center justify-end gap-2 pt-3"
                  style={{ borderTop: "1px solid var(--theme-border)" }}
                >
                  <button
                    type="button"
                    onClick={() => setNewMatchModalOpen(false)}
                    className="px-4 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                    style={{
                      backgroundColor: "var(--theme-surface-muted)",
                      border: "1px solid var(--theme-border)",
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer"
                    style={{
                      backgroundColor: "var(--theme-primary-deep)",
                      color: "var(--theme-primary-fg)",
                    }}
                  >
                    Create Match
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Uma Search Modal */}
        {searchContext && (
          <UmaSearchModal
            isOpen={searchModalOpen}
            onClose={() => {
              setSearchModalOpen(false);
              setSearchContext(null);
            }}
            onSelect={handleAssignUma}
            playerName={searchContext.playerName}
            slotNumber={searchContext.slotNumber}
            currentUmaName={searchContext.currentUmaName}
          />
        )}
        {/* Edit Team Modal */}
        <EditTeamModal
          team={editingTeam}
          onClose={() => setEditingTeam(null)}
          onSaved={async () => {
            await fetchTournaments();
            flashNotice("Perubahan tim berhasil disimpan.");
          }}
        />
      </div>
    </AdminShell>
  );
}

