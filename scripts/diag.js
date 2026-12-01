const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

(async () => {
  const tournaments = await prisma.tournament.findMany({
    include: {
      teams: true,
      groups: { include: { matches: true } },
    },
  });

  const out = tournaments.map((t) => ({
    id: t.id,
    name: t.name,
    teamTournamentIds: t.teams.map((tm) => tm.tournamentId),
    teams: t.teams.map((tm) => ({ id: tm.id, name: tm.name, tournamentId: tm.tournamentId })),
    matches: t.groups.flatMap((g) =>
      g.matches.map((m) => ({ id: m.id, groupId: m.groupId, groupTournamentId: g.tournamentId }))
    ),
  }));

  console.log(JSON.stringify(out, null, 2));
  await prisma.$disconnect();
})().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
