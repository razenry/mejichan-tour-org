const fs = require("fs");
const s = fs.readFileSync("app/admin/matches/page.tsx", "utf8");

const checks = {
  contextTeamId: /const \[Context, setContext\] = useState<\{[\s\S]{0,120}teamId: string;/.test(s),
  handleReorderParticipant: s.includes("const handleReorderParticipant"),
  teamParticipantsDef: s.includes("const teamParticipants"),
  participantIndexDef: s.includes("const participantIndex"),
  gateParticipant: s.includes("handleUpdateGate(uma.participantId"),
  gateHandlerParticipant: s.includes("const handleUpdateGate = async (participantId"),
  assignTeamId: s.includes("teamId: searchContext.teamId"),
  noOldMax: !s.includes("maxUmaPerPlayer"),
  badgeOne: s.includes('count === 1 ? "1 Uma" : "No Uma"'),
  addCond: s.includes("{count === 0 && ("),
  addLabel: s.includes("Assign Uma"),
};

const failed = Object.entries(checks).filter(([, v]) => !v).map(([k]) => k);
console.log(JSON.stringify({ checks, failed }, null, 2));
process.exit(failed.length === 0 ? 0 : 1);
