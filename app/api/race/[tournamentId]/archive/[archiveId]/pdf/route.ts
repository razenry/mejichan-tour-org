import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  generateRaceResultPdf,
  type RaceResultArchivePdfEntry,
} from "@/lib/pdf/raceResultPdf";
import { assertTournamentAccess } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ tournamentId: string; archiveId: string }> },
) {
  try {
    const { tournamentId, archiveId } = await params;
    const access = await assertTournamentAccess(req, tournamentId);
    if (!access.ok) return access.response;

    const archive = await prisma.raceResultArchive.findFirst({
      where: { id: archiveId, tournamentId },
      include: { tournament: { select: { name: true } } },
    });

    if (!archive) {
      return NextResponse.json(
        { success: false, error: "Race result archive not found" },
        { status: 404 },
      );
    }

    const entries = Array.isArray(archive.entries)
      ? (archive.entries as unknown as RaceResultArchivePdfEntry[])
      : [];

    const pdfBytes = await generateRaceResultPdf({
      id: archive.id,
      tournamentName: archive.tournament.name,
      raceNumber: archive.raceNumber,
      raceTitle: archive.raceTitle,
      trackName: archive.trackName,
      raceType: archive.raceType,
      distance: archive.distance,
      weather: archive.weather,
      trackCondition: archive.trackCondition,
      raceDate: archive.raceDate,
      recordedBy: archive.recordedBy,
      committeeNotes: archive.committeeNotes,
      entries,
      createdAt: archive.createdAt,
    });

    const filename = `race-${archive.raceNumber}-result-${archive.id.slice(-6)}.pdf`;

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Failed to generate race result PDF:", error);
    return NextResponse.json(
      { success: false, error: "Failed to generate PDF document" },
      { status: 500 },
    );
  }
}
