import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { TournamentSchema } from "@/lib/validations";
import { realtimeHub } from "@/lib/events";
import { requireUser } from "@/lib/auth";
import { generateOpaqueToken } from "@/lib/security/password";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;

  try {
    const compact = req.nextUrl.searchParams.get("compact") === "1";
    const ownerWhere =
      auth.user.role === "SUPER_ADMIN" ? undefined : { ownerId: auth.user.id };

    if (compact) {
      const compactTournaments = await prisma.tournament.findMany({
        where: ownerWhere,
        orderBy: { createdAt: "desc" },
        include: {
          groups: {
            orderBy: { order: "asc" },
            include: {
              matches: {
                orderBy: { matchNumber: "asc" },
              },
            },
          },
          teams: {
            orderBy: { order: "asc" },
            include: {
              members: { orderBy: { order: "asc" }, include: { player: true } },
            },
          },
          overlaySettings: {
            include: { currentMatch: true },
          },
        },
      });
      return NextResponse.json({ success: true, data: compactTournaments });
    }

    const rawTournaments = await prisma.tournament.findMany({
      where: ownerWhere,
      orderBy: { createdAt: "desc" },
      include: {
        groups: {
          orderBy: { order: "asc" },
          include: {
            matches: {
              orderBy: { matchNumber: "asc" },
              include: {
                matchTeams: {
                  orderBy: { order: "asc" },
                  include: { team: true },
                },
                participants: {
                  orderBy: { order: "asc" },
                  include: {
                    player: true,
                    team: true,
                    uma: { include: { character: true, outfit: true } },
                  },
                },
                memberUmas: {
                  orderBy: { selectionOrder: "asc" },
                  include: {
                    character: true,
                    outfit: true,
                    player: true,
                  },
                },
                matchResults: {
                  orderBy: { rank: "asc" },
                  include: { player: true, character: true },
                },
              },
            },
          },
        },
        teams: {
          orderBy: { order: "asc" },
          include: {
            members: { orderBy: { order: "asc" }, include: { player: true } },
          },
        },
        overlaySettings: {
          include: { currentMatch: true },
        },
      },
    });

    const tournaments = rawTournaments.map((t) => ({
      ...t,
      groups: t.groups.map((g) => ({
        ...g,
        matches: g.matches.map((m) => ({
          ...m,
          results: m.matchResults,
        })),
      })),
    }));

    return NextResponse.json({ success: true, data: tournaments });
  } catch (error) {
    console.error("Error fetching tournaments:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch tournaments" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const validated = TournamentSchema.parse(body);

    const tournament = await prisma.tournament.create({
      data: {
        ownerId: auth.user.id,
        overlayAccessKey: generateOpaqueToken(24),
        name: validated.name,
        day: validated.day || "Day 1",
        stage: validated.stage || "Group Stage",
        status: validated.status,
        maxPlayersPerMatch: Math.min(validated.maxPlayersPerMatch ?? 18, 18),
        maxPlayersPerTeam: Math.min(validated.maxPlayersPerTeam ?? 18, 18),
        overlaySettings: {
          create: {
            overlayMode: "idle",
            overlayThemePreset: "broadcast-dark",
            showRosterPanel: true,
            showEventHeader: true,
            showTournamentHeader: true,
            showTrackInfo: true,
            showGateNumbers: true,
          },
        },
        groups: {
          create: {
            name: "Group A",
            order: 1,
            matches: {
              create: {
                matchNumber: 1,
                title: "Match 1",
                status: "Upcoming",
                raceType: "Medium",
                trackName: "Tokyo",
                distance: 2400,
                surface: "Turf",
                weather: "Sunny",
                trackCondition: "Good",
              },
            },
          },
        },
      },
      include: { groups: { include: { matches: true } }, overlaySettings: true },
    });

    realtimeHub.broadcast(tournament.id, "tournament_created", tournament);

    return NextResponse.json({ success: true, data: tournament }, { status: 201 });
  } catch (error: unknown) {
    console.error("Error creating tournament:", error);
    const message = error instanceof Error ? error.message : "Validation or server error";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
