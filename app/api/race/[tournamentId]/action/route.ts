import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { assertTournamentAccess } from "@/lib/auth";
import { realtimeHub } from "@/lib/events";
import { prisma } from "@/lib/prisma";
import { raceSessionStore } from "@/lib/race-engine/sessionStore";
import {
  confirmOfficialResultInDb,
  correctOfficialResultInDb,
  syncRoomRosterToMatchParticipants,
} from "@/lib/race-engine/repository";
import type { RoomParticipant } from "@/lib/telemetry/schema";
import { normalizeScoringRules } from "@/lib/race-engine/results";
import {
  BigThreeSlotSchema,
  PresentationModeSchema,
  ScoringRulesSchema,
} from "@/lib/validations";

const ActionSchema = z.discriminatedUnion("action", [
  // Hybrid Room / Spectator controls
  z.object({
    action: z.literal("confirm_room"),
    matchId: z.string().min(1),
    publishLobby: z.boolean().optional().default(true),
  }),
  z.object({ action: z.literal("cancel_room") }),
  z.object({
    action: z.literal("reassign_room"),
    matchId: z.string().min(1),
  }),
  z.object({ action: z.literal("retry_room_detection") }),
  z.object({
    action: z.literal("sync_room_participants"),
    matchId: z.string().min(1),
  }),

  // Presentation & Spotlight controls (strictly decoupled from GameState)
  z.object({
    action: z.literal("set_presentation_mode"),
    overlayMode: PresentationModeSchema,
    currentMatchId: z.string().optional().nullable(),
    idleAnnouncement: z.string().max(240).optional().nullable(),
    idleShowStandings: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("set_pre_race_big_three"),
    matchId: z.string().optional().nullable(),
    roomId: z.string().optional().nullable(),
    selectionMethod: z
      .enum(["manual", "random", "seeded", "rating", "stats", "balanced"])
      .default("manual"),
    entries: z.array(BigThreeSlotSchema).min(1).max(3),
    publish: z.boolean().optional().default(false),
    revealStep: z.number().int().min(0).max(3).optional().nullable(),
  }),
  z.object({
    action: z.literal("set_big_three_step"),
    step: z.number().int().min(0).max(3).nullable(),
    publish: z.boolean().optional().default(false),
  }),
  z.object({
    action: z.literal("set_profile_focus"),
    focusedUmaKey: z.string().max(160).nullable(),
    publish: z.boolean().optional().default(false),
  }),
  z.object({
    action: z.literal("set_result_focus"),
    focusedResultRank: z.number().int().min(1).max(18).nullable(),
    publish: z.boolean().optional().default(false),
  }),

  // Editable tournament point rules (never mutates historical confirmed results)
  z.object({
    action: z.literal("update_scoring_rules"),
    scoringRules: ScoringRulesSchema,
  }),

  // Live Race controls
  z.object({ action: z.literal("confirm_mapping"), matchId: z.string().min(1).optional() }),
  z.object({ action: z.literal("mark_countdown") }),
  z.object({ action: z.literal("invalidate"), reason: z.string().trim().min(3).max(200) }),
  z.object({ action: z.literal("reset") }),
  z.object({
    action: z.literal("check_stale"),
    staleAfterMs: z.number().int().min(500).max(60000).optional(),
  }),

  // Official Result confirmation & auditable corrections
  z.object({
    action: z.literal("confirm_result"),
    matchId: z.string().min(1),
    order: z.array(z.string().min(1)).min(1).max(18),
    origin: z.enum(["telemetry_confirmed", "manual"]).default("telemetry_confirmed"),
  }),
  z.object({
    action: z.literal("correct_result"),
    matchId: z.string().min(1),
    newOrder: z.array(z.string().min(1)).min(1).max(18),
    reason: z.string().trim().min(3).max(300),
  }),
]);

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ tournamentId: string }> },
) {
  const { tournamentId } = await params;
  const access = await assertTournamentAccess(req, tournamentId);
  if (!access.ok) return access.response;
  const auth = { ok: true as const, actor: access.user.username };

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = ActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: parsed.error.issues[0]?.message ?? "Invalid action" },
      { status: 400 },
    );
  }

  const nowMs = Date.now();
  const data = parsed.data;

  switch (data.action) {
    case "confirm_room": {
      const res = await raceSessionStore.dispatch(
        tournamentId,
        {
          type: "operator_confirm_room",
          atMs: nowMs,
          matchId: data.matchId,
          actor: auth.actor,
        },
        { matchId: data.matchId },
      );
      if (res.state.room && res.state.room.participants.length > 0) {
        const activeRoster =
          res.state.room.rosterLocked && res.state.room.lockedRoster
            ? res.state.room.lockedRoster
            : res.state.room.participants;
        await syncRoomRosterToMatchParticipants({
          tournamentId,
          matchId: data.matchId,
          participants: activeRoster,
        });
      }
      const prevOverlay = await prisma.overlaySettings.findUnique({
        where: { tournamentId },
        select: { currentMatchId: true },
      });
      const matchSwitched = Boolean(
        prevOverlay?.currentMatchId && prevOverlay.currentMatchId !== data.matchId,
      );
      await prisma.overlaySettings.upsert({
        where: { tournamentId },
        update: {
          currentMatchId: data.matchId,
          ...(data.publishLobby ? { overlayMode: "lobby" } : {}),
          ...(matchSwitched
            ? {
                preRaceBigThree: Prisma.JsonNull,
                bigThreeRevealStep: null,
                focusedUmaKey: null,
                focusedResultRank: null,
              }
            : {}),
        },
        create: {
          tournamentId,
          currentMatchId: data.matchId,
          overlayMode: data.publishLobby ? "lobby" : "idle",
        },
      });
      realtimeHub.broadcast(tournamentId, "overlay_updated", {
        currentMatchId: data.matchId,
        overlayMode: data.publishLobby ? "lobby" : undefined,
      });
      return NextResponse.json({ success: true, data: res.state });
    }

    case "sync_room_participants": {
      const liveRoom = raceSessionStore.getState(tournamentId).room;
      let roster: RoomParticipant[] = liveRoom
        ? liveRoom.rosterLocked && liveRoom.lockedRoster
          ? liveRoom.lockedRoster
          : liveRoom.participants
        : [];
      if (roster.length === 0) {
        const dbRoom = await prisma.roomSession.findFirst({
          where: {
            tournamentId,
            confirmedAt: { not: null },
            confirmationStatus: { not: "CANCELLED" },
            OR: [{ matchId: data.matchId }, { matchId: null }],
          },
          orderBy: [{ confirmedAt: "desc" }, { updatedAt: "desc" }],
        });
        if (dbRoom) {
          const raw = (dbRoom.lockedRaceRoster ?? dbRoom.rosterSnapshot) as unknown;
          if (Array.isArray(raw)) roster = raw as RoomParticipant[];
        }
      }
      if (roster.length === 0) {
        return NextResponse.json(
          { success: false, error: "No confirmed Mejichan room roster available to sync." },
          { status: 400 },
        );
      }
      const synced = await syncRoomRosterToMatchParticipants({
        tournamentId,
        matchId: data.matchId,
        participants: roster,
      });
      realtimeHub.broadcast(tournamentId, "overlay_updated", { currentMatchId: data.matchId });
      return NextResponse.json({ success: true, data: synced });
    }

    case "cancel_room": {
      const res = await raceSessionStore.dispatch(tournamentId, {
        type: "operator_cancel_room",
        atMs: nowMs,
        actor: auth.actor,
      });
      return NextResponse.json({ success: true, data: res.state });
    }

    case "reassign_room": {
      const res = await raceSessionStore.dispatch(
        tournamentId,
        {
          type: "operator_reassign_room",
          atMs: nowMs,
          matchId: data.matchId,
          actor: auth.actor,
        },
        { matchId: data.matchId },
      );
      const prevOverlayForReassign = await prisma.overlaySettings.findUnique({
        where: { tournamentId },
        select: { currentMatchId: true },
      });
      const reassignedToNewMatch = Boolean(
        prevOverlayForReassign?.currentMatchId &&
          prevOverlayForReassign.currentMatchId !== data.matchId,
      );
      await prisma.overlaySettings.upsert({
        where: { tournamentId },
        update: {
          currentMatchId: data.matchId,
          ...(reassignedToNewMatch
            ? {
                preRaceBigThree: Prisma.JsonNull,
                bigThreeRevealStep: null,
                focusedUmaKey: null,
                focusedResultRank: null,
              }
            : {}),
        },
        create: { tournamentId, currentMatchId: data.matchId, overlayMode: "lobby" },
      });
      realtimeHub.broadcast(tournamentId, "overlay_updated", { currentMatchId: data.matchId });
      return NextResponse.json({ success: true, data: res.state });
    }

    case "retry_room_detection": {
      const res = await raceSessionStore.dispatch(tournamentId, {
        type: "operator_retry_room_detection",
        atMs: nowMs,
      });
      return NextResponse.json({ success: true, data: res.state });
    }

    case "set_presentation_mode": {
      const prevOverlay = await prisma.overlaySettings.findUnique({
        where: { tournamentId },
        select: { currentMatchId: true },
      });
      const switchedMatch = Boolean(
        data.currentMatchId &&
          prevOverlay?.currentMatchId &&
          prevOverlay.currentMatchId !== data.currentMatchId,
      );
      const updated = await prisma.overlaySettings.upsert({
        where: { tournamentId },
        update: {
          overlayMode: data.overlayMode,
          ...(data.currentMatchId !== undefined ? { currentMatchId: data.currentMatchId } : {}),
          ...(switchedMatch
            ? {
                preRaceBigThree: Prisma.JsonNull,
                bigThreeRevealStep: null,
                focusedUmaKey: null,
                focusedResultRank: null,
              }
            : {}),
          ...(data.idleAnnouncement !== undefined
            ? { idleAnnouncement: data.idleAnnouncement }
            : {}),
          ...(data.idleShowStandings !== undefined
            ? { idleShowStandings: data.idleShowStandings }
            : {}),
        },
        create: {
          tournamentId,
          overlayMode: data.overlayMode,
          currentMatchId: data.currentMatchId ?? null,
          idleAnnouncement: data.idleAnnouncement ?? null,
          idleShowStandings: data.idleShowStandings ?? true,
        },
      });
      if (data.currentMatchId) {
        raceSessionStore.setMatchId(tournamentId, data.currentMatchId);
      }
      realtimeHub.broadcast(tournamentId, "overlay_updated", {
        overlayMode: updated.overlayMode,
        currentMatchId: updated.currentMatchId,
      });
      return NextResponse.json({ success: true, data: updated });
    }

    case "set_pre_race_big_three": {
      const payload = {
        matchId: data.matchId ?? null,
        roomId: data.roomId ?? null,
        selectionMethod: data.selectionMethod,
        selectedAt: new Date(nowMs).toISOString(),
        confirmedBy: auth.actor,
        entries: data.entries,
      };
      const updated = await prisma.overlaySettings.upsert({
        where: { tournamentId },
        update: {
          preRaceBigThree: payload as unknown as Prisma.InputJsonValue,
          ...(data.revealStep !== undefined ? { bigThreeRevealStep: data.revealStep } : {}),
          ...(data.publish ? { overlayMode: "pre_race_spotlight" } : {}),
        },
        create: {
          tournamentId,
          preRaceBigThree: payload as unknown as Prisma.InputJsonValue,
          bigThreeRevealStep: data.revealStep ?? null,
          overlayMode: data.publish ? "pre_race_spotlight" : "lobby",
        },
      });
      realtimeHub.broadcast(tournamentId, "overlay_updated", {
        overlayMode: updated.overlayMode,
        preRaceBigThree: payload,
        bigThreeRevealStep: updated.bigThreeRevealStep,
      });
      return NextResponse.json({ success: true, data: payload });
    }

    case "set_big_three_step": {
      const updated = await prisma.overlaySettings.upsert({
        where: { tournamentId },
        update: {
          bigThreeRevealStep: data.step,
          ...(data.publish ? { overlayMode: "pre_race_spotlight" } : {}),
        },
        create: {
          tournamentId,
          bigThreeRevealStep: data.step,
          overlayMode: data.publish ? "pre_race_spotlight" : "lobby",
        },
      });
      realtimeHub.broadcast(tournamentId, "overlay_updated", {
        overlayMode: updated.overlayMode,
        bigThreeRevealStep: updated.bigThreeRevealStep,
      });
      return NextResponse.json({ success: true, data: updated });
    }

    case "set_profile_focus": {
      const updated = await prisma.overlaySettings.upsert({
        where: { tournamentId },
        update: {
          focusedUmaKey: data.focusedUmaKey,
          ...(data.publish ? { overlayMode: "profile" } : {}),
        },
        create: {
          tournamentId,
          focusedUmaKey: data.focusedUmaKey,
          overlayMode: data.publish ? "profile" : "idle",
        },
      });
      realtimeHub.broadcast(tournamentId, "overlay_updated", {
        overlayMode: updated.overlayMode,
        focusedUmaKey: updated.focusedUmaKey,
      });
      return NextResponse.json({ success: true, data: updated });
    }

    case "set_result_focus": {
      const updated = await prisma.overlaySettings.upsert({
        where: { tournamentId },
        update: {
          focusedResultRank: data.focusedResultRank,
          ...(data.publish ? { overlayMode: "result" } : {}),
        },
        create: {
          tournamentId,
          focusedResultRank: data.focusedResultRank,
          overlayMode: data.publish ? "result" : "idle",
        },
      });
      realtimeHub.broadcast(tournamentId, "overlay_updated", {
        overlayMode: updated.overlayMode,
        focusedResultRank: updated.focusedResultRank,
      });
      return NextResponse.json({ success: true, data: updated });
    }

    case "update_scoring_rules": {
      const existing = await prisma.tournament.findUnique({
        where: { id: tournamentId },
        select: { scoringRules: true },
      });
      const prev = normalizeScoringRules(existing?.scoringRules);
      const nextRules = normalizeScoringRules({
        ...data.scoringRules,
        version: (prev.version ?? 1) + 1,
      });
      await prisma.tournament.update({
        where: { id: tournamentId },
        data: { scoringRules: nextRules as unknown as Prisma.InputJsonValue },
      });
      realtimeHub.broadcast(tournamentId, "scoring_rules_updated", nextRules);
      return NextResponse.json({ success: true, data: nextRules });
    }

    case "confirm_mapping": {
      const res = await raceSessionStore.dispatch(
        tournamentId,
        { type: "operator_confirm_mapping", atMs: nowMs },
        { matchId: data.matchId },
      );
      return NextResponse.json({ success: true, data: res.state });
    }
    case "mark_countdown": {
      const res = await raceSessionStore.dispatch(tournamentId, {
        type: "operator_mark_countdown",
        atMs: nowMs,
      });
      return NextResponse.json({ success: true, data: res.state });
    }
    case "invalidate": {
      const res = await raceSessionStore.dispatch(tournamentId, {
        type: "operator_invalidate",
        atMs: nowMs,
        reason: data.reason,
      });
      return NextResponse.json({ success: true, data: res.state });
    }
    case "reset": {
      const res = await raceSessionStore.dispatch(tournamentId, {
        type: "operator_reset",
        atMs: nowMs,
      });
      return NextResponse.json({ success: true, data: res.state });
    }
    case "check_stale": {
      const res = await raceSessionStore.checkStale(tournamentId, data.staleAfterMs);
      return NextResponse.json({ success: true, data: res.state });
    }
    case "confirm_result": {
      const out = await confirmOfficialResultInDb({
        tournamentId,
        matchId: data.matchId,
        order: data.order,
        origin: data.origin,
        actor: auth.actor,
      });
      if (!out.ok) {
        return NextResponse.json({ success: false, error: out.error }, { status: 400 });
      }
      await prisma.match.update({
        where: { id: data.matchId },
        data: { status: "Completed" },
      });
      // NOTE: Deliberately do NOT auto-switch overlayMode here! Post-Result scene transition is strictly manual.
      realtimeHub.broadcast(tournamentId, "results_updated", {
        matchId: data.matchId,
        version: out.result.version,
      });
      return NextResponse.json({ success: true, data: out.result });
    }
    case "correct_result": {
      const out = await correctOfficialResultInDb({
        tournamentId,
        matchId: data.matchId,
        newOrder: data.newOrder,
        reason: data.reason,
        actor: auth.actor,
      });
      if (!out.ok) {
        return NextResponse.json({ success: false, error: out.error }, { status: 400 });
      }
      realtimeHub.broadcast(tournamentId, "results_updated", {
        matchId: data.matchId,
        version: out.result.version,
      });
      return NextResponse.json({ success: true, data: out.result, correction: out.correction });
    }
  }
}
