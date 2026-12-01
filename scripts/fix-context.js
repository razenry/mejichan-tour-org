const fs = require("fs");

const p = "app/admin/matches/page.tsx";
let s = fs.readFileSync(p, "utf8");
const applied = [];
const missing = [];

// 1. Add teamId to the search context state type.
if (/const \[Context, setContext\] = useState<\{[\s\S]{0,80}teamId: string;/.test(s)) {
  applied.push("state-teamId-already");
} else if (s.includes("const [Context, setContext] = useState<{\n    playerId: string;")) {
  s = s.replace(
    "const [Context, setContext] = useState<{\n    playerId: string;",
    "const [Context, setContext] = useState<{\n    teamId: string;\n    playerId: string;"
  );
  applied.push("state-teamId");
} else {
  missing.push("state-teamId");
}

// 2. Insert teamId into every setContext({...}) literal that lacks it.
let inserts = 0;
s = s.replace(/setContext\(\{\n(\s+)playerId: player\.id,/g, (m, ind) => {
  inserts += 1;
  return `setContext({\n${ind}teamId: team.id,\n${ind}playerId: player.id,`;
});
applied.push(`setContext-teamId-x${inserts}`);
if (inserts === 0) missing.push("setContext-teamId");

fs.writeFileSync(p, s);
console.log(JSON.stringify({ applied, missing }, null, 2));
