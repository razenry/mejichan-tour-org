import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { TournamentUpdateSchema } from "@/lib/validations";
import { realtimeHub } from "@/lib/events";
import { assertTournamentAccess } from "@/lib/auth";
import { generateOpaqueToken } from "@/lib/security/password";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const access = await assertTournamentAccess(req, id);
    if (!access.ok) return access.response;

    const raw = await prisma.tournament.findUnique({
      where: { id },
      include: {
        groups: {
          orderBy: { order: "asc" },
          include: {
            matches: {
              orderBy: { matchNumber: "asc" },
              include: {
                matchTeams: {
                  orderBy: { order: "asc" },
                  include: {
                    team: {
                      include: {
                        members: {
                          orderBy: { order: "asc" },
                          include: { player: true },
                        },
                      },
                    },
                  },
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
                    outfit: {
                      include: {
                        outfitSkills: { include: { skill: true } },
                      },
                    },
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
            members: {
              orderBy: { order: "asc" },
              include: { player: true },
            },
          },
        },
        overlaySettings: {
          include: {
            currentMatch: {
              include: {
                group: true,
                matchTeams: {
                  orderBy: { order: "asc" },
                  include: {
                    team: {
                      include: {
                        members: {
                          orderBy: { order: "asc" },
                          include: { player: true },
                        },
                      },
                    },
                  },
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
                  include: {
                    player: true,
                    character: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!raw) {
      return NextResponse.json({ success: false, error: "Tournament not found" }, { status: 404 });
    }

    const tournament = {
      ...raw,
      groups: raw.groups.map((g) => ({
        ...g,
        matches: g.matches.map((m) => ({
          ...m,
          results: m.matchResults,
        })),
      })),
    };

    return NextResponse.json({ success: true, data: tournament });
  } catch (error) {
    console.error("Error fetching tournament:", error);
    return NextResponse.json({ success: false, error: "Failed to fetch tournament" }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const access = await assertTournamentAccess(req, id);
    if (!access.ok) return access.response;

    const body = await req.json();
    const rotateOverlayKey = Boolean(
      body && typeof body === "object" && (body as Record<string, unknown>).rotateOverlayKey === true,
    );
    const validated = TournamentUpdateSchema.parse(body);

    const tournament = await prisma.tournament.update({
      where: { id },
      data: {
        ...validated,
        ...(rotateOverlayKey ? { overlayAccessKey: generateOpaqueToken(24) } : {}),
        maxPlayersPerMatch:
          validated.maxPlayersPerMatch !== undefined
            ? Math.min(validated.maxPlayersPerMatch, 18)
            : undefined,
        maxPlayersPerTeam:
          validated.maxPlayersPerTeam !== undefined
            ? Math.min(validated.maxPlayersPerTeam, 18)
            : undefined,
      },
      include: {
        overlaySettings: true,
      },
    });

    realtimeHub.broadcast(id, "tournament_updated", tournament);

    return NextResponse.json({ success: true, data: tournament });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Error updating tournament";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const access = await assertTournamentAccess(req, id);
    if (!access.ok) return access.response;

    await prisma.tournament.delete({
      where: { id },
    });

    realtimeHub.broadcast(id, "tournament_deleted", { id });

    return NextResponse.json({ success: true, message: "Tournament deleted" });
  } catch (error) {
    console.error("Error deleting tournament:", error);
    return NextResponse.json({ success: false, error: "Failed to delete tournament" }, { status: 500 });
  }
}
