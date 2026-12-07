import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AddParticipantSchema } from "@/lib/validations";
import { realtimeHub } from "@/lib/events";
import { assertMatchAccess, assertTournamentAccess } from "@/lib/auth";

// Adds a player (existing team member) as a participant in a match.
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const validated = AddParticipantSchema.parse(body);

    const access = await assertMatchAccess(req, validated.matchId);
    if (!access.ok) return access.response;

    const match = await prisma.match.findUnique({
      where: { id: validated.matchId },
      include: { group: { include: { tournament: true } }, participants: true },
    });
    if (!match) {
      return NextResponse.json({ success: false, error: "Match not found" }, { status: 404 });
    }

    const team = await prisma.team.findFirst({
      where: { id: validated.teamId, tournamentId: match.group.tournamentId },
    });
    if (!team) {
      return NextResponse.json(
        { success: false, error: "Team does not belong to this tournament" },
        { status: 400 }
      );
    }

    const membership = await prisma.teamMember.findUnique({
      where: {
        teamId_playerId: { teamId: validated.teamId, playerId: validated.playerId },
      },
    });
    if (!membership) {
      return NextResponse.json(
        { success: false, error: "Player is not a member of this team" },
        { status: 400 }
      );
    }

    const maxPlayersPerTeam = Math.min(
      match.group.tournament.maxPlayersPerTeam ?? 18,
      18
    );
    const maxPlayersPerMatch = Math.min(
      match.group.tournament.maxPlayersPerMatch ?? 18,
      18
    );

    const existing = await prisma.matchParticipant.findUnique({
      where: {
        matchId_playerId: { matchId: validated.matchId, playerId: validated.playerId },
      },
    });
    if (existing) {
      return NextResponse.json(
        { success: false, error: "Player is already participating in this match" },
        { status: 400 }
      );
    }

    const teamParticipantsCount = match.participants.filter(
      (p) => p.teamId === validated.teamId
    ).length;
    if (teamParticipantsCount >= maxPlayersPerTeam) {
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

    if (validated.gateNumber != null) {
      const clash = await prisma.matchParticipant.findFirst({
        where: { matchId: validated.matchId, gateNumber: validated.gateNumber },
      });
      if (clash) {
        return NextResponse.json(
          { success: false, error: `Gate ${validated.gateNumber} is already assigned.` },
          { status: 400 }
        );
      }
    }

    const participant = await prisma.matchParticipant.create({
      data: {
        matchId: validated.matchId,
        teamId: validated.teamId,
        playerId: validated.playerId,
        order: match.participants.length,
        gateNumber: validated.gateNumber ?? null,
      },
      include: { player: true, team: true },
    });

    realtimeHub.broadcast(match.group.tournamentId, "participant_added", participant);

    return NextResponse.json({ success: true, data: participant }, { status: 201 });
  } catch (error: unknown) {
    console.error("Error adding participant:", error);
    const message = error instanceof Error ? error.message : "Error adding participant";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const participantId = searchParams.get("id");

    if (!participantId) {
      return NextResponse.json(
        { success: false, error: "Participant ID is required" },
        { status: 400 }
      );
    }

    const participant = await prisma.matchParticipant.findUnique({
      where: { id: participantId },
      include: { match: { include: { group: true } } },
    });

    if (!participant) {
      return NextResponse.json(
        { success: false, error: "Participant not found" },
        { status: 404 }
      );
    }

    const access = await assertTournamentAccess(req, participant.match.group.tournamentId);
    if (!access.ok) return access.response;

    await prisma.matchParticipant.delete({ where: { id: participantId } });

    realtimeHub.broadcast(participant.match.group.tournamentId, "participant_removed", {
      participantId,
    });

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    console.error("Error removing participant:", error);
    const message = error instanceof Error ? error.message : "Error removing participant";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
