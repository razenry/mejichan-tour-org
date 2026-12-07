import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AssignUmaSchema } from "@/lib/validations";
import { getOrFetchCharacterDetail, getCharacterOutfits } from "@/lib/umapyoi";
import { realtimeHub } from "@/lib/events";
import { assertMatchAccess } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const validated = AssignUmaSchema.parse(body);

    const access = await assertMatchAccess(req, validated.matchId);
    if (!access.ok) return access.response;

    const character = await getOrFetchCharacterDetail(validated.charaId);

    let matchedOutfitId: string | null = null;
    const outfits = await getCharacterOutfits(validated.charaId);
    if (validated.outfitId) {
      const found = outfits.find((o) => o.outfitId === validated.outfitId);
      if (found) matchedOutfitId = found.id;
    } else if (outfits.length > 0) {
      matchedOutfitId = outfits[0].id;
    }

    const match = await prisma.match.findUnique({
      where: { id: validated.matchId },
      include: {
        group: { include: { tournament: true } },
        participants: true,
      },
    });

    if (!match) {
      return NextResponse.json({ success: false, error: "Match not found" }, { status: 404 });
    }

    const maxPlayersPerMatch = Math.min(match.group.tournament.maxPlayersPerMatch ?? 18, 18);
    const maxPlayersPerTeam = Math.min(match.group.tournament.maxPlayersPerTeam ?? 18, 18);

    const team = await prisma.team.findFirst({
      where: { id: validated.teamId, tournamentId: match.group.tournamentId },
    });
    if (!team) {
      return NextResponse.json(
        { success: false, error: "Team does not belong to this tournament" },
        { status: 400 }
      );
    }

    const isOnTeam = await prisma.teamMember.findUnique({
      where: { teamId_playerId: { teamId: validated.teamId, playerId: validated.playerId } },
    });
    if (!isOnTeam) {
      return NextResponse.json(
        { success: false, error: "Player is not a member of this team" },
        { status: 400 }
      );
    }

    const existingParticipant = await prisma.matchParticipant.findUnique({
      where: { matchId_playerId: { matchId: validated.matchId, playerId: validated.playerId } },
    });

    if (!existingParticipant) {
      const teamCount = match.participants.filter((p) => p.teamId === validated.teamId).length;
      if (teamCount >= maxPlayersPerTeam) {
        return NextResponse.json(
          { success: false, error: `Maximum ${maxPlayersPerTeam} players per team.` },
          { status: 400 }
        );
      }
      if (match.participants.length >= maxPlayersPerMatch) {
        return NextResponse.json(
          { success: false, error: `Maximum ${maxPlayersPerMatch} players per match.` },
          { status: 400 }
        );
      }
    }

    if (validated.gateNumber != null) {
      const clash = await prisma.matchParticipant.findFirst({
        where: {
          matchId: validated.matchId,
          gateNumber: validated.gateNumber,
          NOT: existingParticipant ? { id: existingParticipant.id } : undefined,
        },
      });
      if (clash) {
        return NextResponse.json(
          { success: false, error: `Gate ${validated.gateNumber} is already assigned in this match.` },
          { status: 400 }
        );
      }
    }

    const duplicate = await prisma.memberUma.findFirst({
      where: {
        matchId: validated.matchId,
        characterId: character.id,
        outfitId: matchedOutfitId,
        NOT: { playerId: validated.playerId },
      },
    });
    if (duplicate) {
      return NextResponse.json(
        {
          success: false,
          error: "This character/outfit is already selected by another player in this match.",
        },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const participant = existingParticipant
        ? await tx.matchParticipant.update({
            where: { id: existingParticipant.id },
            data: {
              teamId: validated.teamId,
              gateNumber:
                validated.gateNumber !== undefined ? validated.gateNumber : undefined,
            },
          })
        : await tx.matchParticipant.create({
            data: {
              matchId: validated.matchId,
              teamId: validated.teamId,
              playerId: validated.playerId,
              order: match.participants.length,
              gateNumber: validated.gateNumber ?? null,
            },
          });

      const memberUma = await tx.memberUma.upsert({
        where: { participantId: participant.id },
        update: {
          characterId: character.id,
          outfitId: matchedOutfitId,
          gateNumber: participant.gateNumber ?? null,
          runningStyle:
            validated.runningStyle !== undefined ? validated.runningStyle : undefined,
        },
        create: {
          matchId: validated.matchId,
          participantId: participant.id,
          playerId: validated.playerId,
          characterId: character.id,
          outfitId: matchedOutfitId,
          selectionOrder: 1,
          gateNumber: participant.gateNumber ?? null,
          runningStyle: validated.runningStyle ?? null,
        },
        include: { character: true, outfit: true, player: true },
      });

      return { participant, memberUma };
    });

    realtimeHub.broadcast(match.group.tournamentId, "uma_assigned", {
      matchId: validated.matchId,
      playerId: validated.playerId,
      ...result,
    });

    return NextResponse.json({ success: true, data: result.memberUma });
  } catch (error: unknown) {
    console.error("Error assigning Uma:", error);
    const message = error instanceof Error ? error.message : "Error assigning Uma";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
