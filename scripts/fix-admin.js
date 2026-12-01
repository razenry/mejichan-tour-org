const fs = require("fs");

const file = "app/admin/matches/page.tsx";
let src = fs.readFileSync(file, "utf8");
const report = { applied: [], missing: [] };

function sub(name, from, to) {
  if (typeof from === "string") {
    if (!src.includes(from)) {
      report.missing.push(name);
      return;
    }
    src = src.split(from).join(to);
    report.applied.push(name);
    return;
  }
  if (!from.test(src)) {
    report.missing.push(name);
    return;
  }
  src = src.replace(from, to);
  report.applied.push(name);
}

// 1. Rename legacy tournament field everywhere (identifiers and state keys).
sub("rename-max", "maxUmaPerPlayer", "maxPlayersPerMatch");

// 2. Label text.
sub("label", "Max Uma per Player", "Max Players per Match");

// 3. Assign payload: send teamId instead of selectionOrder.
sub(
  "assign-payload",
  "          playerId: searchContext.playerId,\n          charaId,\n          outfitId,\n          selectionOrder: searchContext.slotNumber,",
  "          teamId: searchContext.teamId,\n          playerId: searchContext.playerId,\n          charaId,\n          outfitId,"
);

// 4. Search context gains teamId.
sub(
  "context-team",
  "const [Context, setContext] = useState<{\n    playerId: string;",
  "const [Context, setContext] = useState<{\n    teamId: string;\n    playerId: string;"
);

// 5. Gate handler -> participant based, plus participant reorder handler.
sub(
  "gate-handler",
  /  \/\/ Update Gate Number\n  const handleUpdateGate = async \(memberUmaId: string, gateNumber: number \| null\) => \{[\s\S]*?\n  \};/,
  `  // Update Gate Number (participant-based)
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

  // Reorder players (participants) within a team in this match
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
  };`
);

// 6. Section C per-player scope: participant lookups.
sub(
  "sectionc-scope",
  "                          const count = umas.length;\n                          const maxUma = tournament?.maxPlayersPerMatch ?? 3;\n                          const atLimit = count >= maxUma;",
  `                          const count = umas.length;
                          const maxUma = tournament?.maxPlayersPerMatch ?? 18;
                          const participant = (match?.participants ?? []).find(
                            (p) => p.playerId === player.id
                          );
                          const teamParticipants = (match?.participants ?? [])
                            .filter((p) => p.teamId === team.id)
                            .sort((a, b) => a.order - b.order);
                          const participantIndex = participant
                            ? teamParticipants.findIndex((p) => p.id === participant.id)
                            : -1;
                          const atLimit = count >= 1;`
);

// 7. setContext calls gain teamId.
sub(
  "ctx-replace",
  "setContext({\n                                              playerId: player.id,",
  "setContext({\n                                              teamId: team.id,\n                                              playerId: player.id,"
);
sub(
  "ctx-add",
  "setContext({\n                                        playerId: player.id,\n                                        playerName: player.name,\n                                        slotNumber: count + 1,",
  "setContext({\n                                        teamId: team.id,\n                                        playerId: player.id,\n                                        playerName: player.name,\n                                        slotNumber: 1,"
);

// 8. Add button only when the player has no Uma.
sub("add-cond", "{count < maxUma && (", "{count === 0 && (");
sub("add-label", "Add Uma {count + 1}", "Assign Uma");

// 9. Badge wording.
sub("badge-text", "{count} Uma Selected", `{count === 1 ? "1 Uma" : "No Uma"}`);
sub("badge-suffix", `\n                                  <span className="text-zinc-500"> / {maxUma}</span>`, "");

// 10. Overview preview: dynamic slots instead of three fixed ones.
sub("overview-slots", "{[0, 1, 2].map((idx) => {", "{umas.map((uma, idx) => {");
sub("overview-count-branch", "umas.length === 3", "umas.length === 1");
sub("overview-count-text", "{umas.length} / 3 Uma", "{umas.length} Uma");

// 11. Match interface gains participants.
sub(
  "match-participants",
  "  matchTeams: MatchTeam[];\n  memberUmas: MemberUma[];",
  "  matchTeams: MatchTeam[];\n  participants?: Participant[];\n  memberUmas: MemberUma[];"
);

// 12. Participant interface before Match.
sub(
  "participant-interface",
  "interface Match {\n  id: string;",
  "interface Participant {\n  id: string;\n  matchId: string;\n  teamId: string;\n  playerId: string;\n  order: number;\n  gateNumber: number | null;\n}\n\ninterface Match {\n  id: string;"
);

// 13. Gate input passes participantId.
sub("gate-input", "handleUpdateGate(uma.id, val);", "handleUpdateGate(uma.participantId ?? \"\", val);");

// 14. Reorder buttons -> participant reorder.
sub(
  "reorder-up",
  "onClick={() => handleReorderUma(player.id, uma.id, \"up\")}\n                                          disabled={slotIdx === 0}",
  "onClick={() => handleReorderParticipant(team.id, teamParticipants, participantIndex, -1)}\n                                          disabled={participantIndex <= 0}"
);
sub(
  "reorder-down",
  "onClick={() => handleReorderUma(player.id, uma.id, \"down\")}\n                                          disabled={slotIdx === count - 1}",
  "onClick={() => handleReorderParticipant(team.id, teamParticipants, participantIndex, 1)}\n                                          disabled={participantIndex < 0 || participantIndex >= teamParticipants.length - 1}"
);

fs.writeFileSync(file, src);
console.log(JSON.stringify(report));
