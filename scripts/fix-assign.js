const fs = require("fs");

const p = "app/admin/matches/page.tsx";
let s = fs.readFileSync(p, "utf8");
const applied = [];
const missing = [];

// 1. Guard now derives the team from the player's team membership.
const guard = "    if (!Context || !match) return;\n    try {\n      await fetch(\"/api/uma/assign\", {";
if (s.includes(guard)) {
  s = s.replace(
    guard,
    `    if (!Context || !match) return;
    const teamId = (tournament?.teams ?? [])
      .find((t) => t.members?.some((m) => m.player?.id === searchContext.playerId))
      ?.id;
    if (!teamId) {
      alert("Could not determine the player's team.");
      return;
    }
    try {
      await fetch("/api/uma/assign", {`
  );
  applied.push("derive-teamId");
} else {
  missing.push("derive-teamId");
}

// 2. Payload uses the derived teamId.
if (s.includes("          teamId: searchContext.teamId,\n")) {
  s = s.replace("          teamId: searchContext.teamId,\n", "          teamId,\n");
  applied.push("payload-teamId");
} else {
  missing.push("payload-teamId");
}

fs.writeFileSync(p, s);
console.log(JSON.stringify({ applied, missing }, null, 2));
