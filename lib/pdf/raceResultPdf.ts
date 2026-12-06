import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export interface RaceResultArchivePdfEntry {
  participantNumber: number;
  gate?: number | null;
  playerName: string;
  umaName: string;
  teamName?: string | null;
  finalPosition: number;
  telemetryRank?: number | null;
  note?: string | null;
}

export interface RaceResultArchivePdfInput {
  id: string;
  tournamentName: string;
  raceNumber: number;
  raceTitle?: string | null;
  trackName?: string | null;
  raceType?: string | null;
  distance?: number | null;
  weather?: string | null;
  trackCondition?: string | null;
  raceDate: Date | string;
  recordedBy: string;
  committeeNotes?: string | null;
  entries: RaceResultArchivePdfEntry[];
  createdAt?: Date | string;
}

/**
 * Strip unsupported glyphs outside WinAnsi so pdf-lib standard fonts never fail
 * on CJK or special symbols while keeping Latin/ASCII characters intact.
 */
function safePdfText(raw?: string | null, fallback = "-"): string {
  const s = (raw ?? "").trim();
  if (!s) return fallback;
  const cleaned = s
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || fallback;
}

function truncateToFit(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return `${text.slice(0, Math.max(1, maxChars - 3))}...`;
}

function formatOrdinalPos(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

function formatPdfDateTime(d: Date | string): string {
  const date = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return "-";
  return date.toISOString().replace("T", " ").slice(0, 16) + " UTC";
}

/**
 * Generates an A4 broadcast-styled Race Result Documentation PDF strictly from
 * persisted `RaceResultArchive` data (supports 1..18 participants cleanly on 1 page).
 */
export async function generateRaceResultPdf(
  archive: RaceResultArchivePdfInput,
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(
    `${safePdfText(archive.tournamentName, "Tournament")} - Race ${archive.raceNumber} Documentation`,
  );
  doc.setAuthor(safePdfText(archive.recordedBy, "Committee"));
  doc.setSubject("Official Race Documentation Archive");

  const page = doc.addPage([595.28, 841.89]); // A4 portrait
  const { width, height } = page.getSize();
  const marginX = 34;
  const contentWidth = width - marginX * 2;

  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  // Palette matching Broadcast Dark + Gold identity
  const bgDark = rgb(9 / 255, 8 / 255, 13 / 255);
  const surfaceDark = rgb(24 / 255, 22 / 255, 36 / 255);
  const gold = rgb(250 / 255, 204 / 255, 21 / 255);
  const textLight = rgb(1, 1, 1);
  const textMutedLight = rgb(0.75, 0.77, 0.82);
  const textDark = rgb(0.11, 0.12, 0.16);
  const textMutedDark = rgb(0.38, 0.41, 0.48);
  const borderLight = rgb(0.84, 0.86, 0.9);
  const rowAltBg = rgb(0.96, 0.97, 0.985);
  const firstRowBg = rgb(254 / 255, 249 / 255, 195 / 255);

  // 1. Header Banner
  const headerH = 82;
  page.drawRectangle({
    x: 0,
    y: height - headerH,
    width,
    height: headerH,
    color: bgDark,
  });
  page.drawRectangle({
    x: 0,
    y: height - headerH,
    width,
    height: 3.5,
    color: gold,
  });

  page.drawText("RACE RESULT DOCUMENTATION ARCHIVE", {
    x: marginX,
    y: height - 24,
    size: 8.5,
    font: fontBold,
    color: gold,
  });

  page.drawText(
    truncateToFit(safePdfText(archive.tournamentName, "UMA MUSUME LEAGUE"), 48),
    {
      x: marginX,
      y: height - 46,
      size: 18,
      font: fontBold,
      color: textLight,
    },
  );

  const raceHeading = archive.raceTitle
    ? `Race #${archive.raceNumber} — ${safePdfText(archive.raceTitle)}`
    : `Race #${archive.raceNumber}`;
  page.drawText(truncateToFit(raceHeading, 64), {
    x: marginX,
    y: height - 66,
    size: 10.5,
    font: fontRegular,
    color: textMutedLight,
  });

  // Right badge
  const badgeText = `ARCHIVED: ${safePdfText(archive.recordedBy, "OPERATOR").toUpperCase()}`;
  const badgeW = Math.min(185, fontBold.widthOfTextAtSize(badgeText, 8) + 18);
  page.drawRectangle({
    x: width - marginX - badgeW,
    y: height - 46,
    width: badgeW,
    height: 20,
    color: surfaceDark,
    borderColor: gold,
    borderWidth: 1,
  });
  page.drawText(truncateToFit(badgeText, 28), {
    x: width - marginX - badgeW + 9,
    y: height - 39,
    size: 8,
    font: fontBold,
    color: gold,
  });

  // 2. Race Metadata Grid
  const metaTop = height - headerH - 14;
  const metaH = 54;
  page.drawRectangle({
    x: marginX,
    y: metaTop - metaH,
    width: contentWidth,
    height: metaH,
    color: rowAltBg,
    borderColor: borderLight,
    borderWidth: 1,
  });

  const trackSummary = [
    safePdfText(archive.trackName, "Unspecified Track"),
    archive.raceType ? safePdfText(archive.raceType) : null,
    archive.distance ? `${archive.distance}m` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const condSummary = [
    archive.weather ? safePdfText(archive.weather) : null,
    archive.trackCondition ? safePdfText(archive.trackCondition) : null,
  ]
    .filter(Boolean)
    .join(" / ") || "-";
  const dateSummary = formatPdfDateTime(archive.raceDate);

  const metaCols = [
    { label: "TRACK & DISTANCE", value: trackSummary, x: marginX + 12 },
    { label: "WEATHER / GOING", value: condSummary, x: marginX + 215 },
    { label: "RACE DATE & TIME", value: dateSummary, x: marginX + 368 },
  ];
  for (const col of metaCols) {
    page.drawText(col.label, {
      x: col.x,
      y: metaTop - 16,
      size: 7.5,
      font: fontBold,
      color: textMutedDark,
    });
    page.drawText(truncateToFit(col.value, 32), {
      x: col.x,
      y: metaTop - 33,
      size: 9.5,
      font: fontBold,
      color: textDark,
    });
  }
  page.drawText(`Total Runners Recorded: ${archive.entries.length}`, {
    x: marginX + 12,
    y: metaTop - 47,
    size: 7.5,
    font: fontRegular,
    color: textMutedDark,
  });

  // 3. Finisher Results Table (1..18 rows guaranteed to fit without clipping)
  const tableTop = metaTop - metaH - 14;
  const rowHeight = archive.entries.length > 12 ? 23.5 : 26;
  const tableHeaderH = 24;

  page.drawRectangle({
    x: marginX,
    y: tableTop - tableHeaderH,
    width: contentWidth,
    height: tableHeaderH,
    color: surfaceDark,
  });

  const colX = {
    pos: marginX + 10,
    no: marginX + 54,
    player: marginX + 94,
    uma: marginX + 224,
    team: marginX + 362,
    note: marginX + 436,
  };

  const headers: Array<[string, number]> = [
    ["POS", colX.pos],
    ["NO.", colX.no],
    ["PLAYER NAME", colX.player],
    ["UMA MUSUME", colX.uma],
    ["TEAM", colX.team],
    ["NOTE", colX.note],
  ];
  for (const [title, x] of headers) {
    page.drawText(title, {
      x,
      y: tableTop - 15.5,
      size: 8,
      font: fontBold,
      color: gold,
    });
  }

  const sortedEntries = [...archive.entries]
    .sort((a, b) => a.finalPosition - b.finalPosition || a.participantNumber - b.participantNumber)
    .slice(0, 18);

  let cursorY = tableTop - tableHeaderH;
  sortedEntries.forEach((entry, idx) => {
    const rowBottom = cursorY - rowHeight;
    const isFirst = entry.finalPosition === 1;
    const bgColor = isFirst ? firstRowBg : idx % 2 === 1 ? rowAltBg : textLight;

    page.drawRectangle({
      x: marginX,
      y: rowBottom,
      width: contentWidth,
      height: rowHeight,
      color: bgColor,
      borderColor: borderLight,
      borderWidth: 0.6,
    });

    const textY = rowBottom + rowHeight / 2 - 3.5;
    const noStr = String(entry.participantNumber).padStart(2, "0");

    page.drawText(formatOrdinalPos(entry.finalPosition), {
      x: colX.pos,
      y: textY,
      size: 9,
      font: fontBold,
      color: textDark,
    });
    page.drawText(noStr, {
      x: colX.no,
      y: textY,
      size: 9,
      font: fontBold,
      color: textDark,
    });
    page.drawText(truncateToFit(safePdfText(entry.playerName), 22), {
      x: colX.player,
      y: textY,
      size: 9,
      font: isFirst ? fontBold : fontRegular,
      color: textDark,
    });
    page.drawText(truncateToFit(safePdfText(entry.umaName), 24), {
      x: colX.uma,
      y: textY,
      size: 9,
      font: fontBold,
      color: textDark,
    });
    page.drawText(truncateToFit(safePdfText(entry.teamName, "-"), 12), {
      x: colX.team,
      y: textY,
      size: 8.5,
      font: fontRegular,
      color: textMutedDark,
    });
    page.drawText(truncateToFit(safePdfText(entry.note, "-"), 16), {
      x: colX.note,
      y: textY,
      size: 8,
      font: fontRegular,
      color: textMutedDark,
    });

    cursorY = rowBottom;
  });

  // 4. Committee Notes Box
  const notesTop = Math.max(108, cursorY - 14);
  const notesH = 54;
  page.drawRectangle({
    x: marginX,
    y: notesTop - notesH,
    width: contentWidth,
    height: notesH,
    color: rowAltBg,
    borderColor: borderLight,
    borderWidth: 1,
  });
  page.drawText("COMMITTEE NOTES / CATATAN PANITIA", {
    x: marginX + 10,
    y: notesTop - 15,
    size: 8,
    font: fontBold,
    color: textMutedDark,
  });

  const noteStr = safePdfText(
    archive.committeeNotes,
    "Tidak ada catatan tambahan panitia.",
  );
  // Wrap notes cleanly up to 2 lines
  const line1 = noteStr.slice(0, 96);
  const line2 = noteStr.length > 96 ? truncateToFit(noteStr.slice(96).trim(), 96) : "";
  page.drawText(line1, {
    x: marginX + 10,
    y: notesTop - 30,
    size: 8.5,
    font: fontRegular,
    color: textDark,
  });
  if (line2) {
    page.drawText(line2, {
      x: marginX + 10,
      y: notesTop - 42,
      size: 8.5,
      font: fontRegular,
      color: textDark,
    });
  }

  // 5. Documentation Footer
  const footerY = 30;
  page.drawLine({
    start: { x: marginX, y: footerY + 14 },
    end: { x: width - marginX, y: footerY + 14 },
    thickness: 0.75,
    color: borderLight,
  });
  page.drawText(
    "Dokumen ini merupakan arsip catatan hasil pertandingan resmi yang dicatat secara manual oleh panitia.",
    {
      x: marginX,
      y: footerY + 3,
      size: 7.5,
      font: fontRegular,
      color: textMutedDark,
    },
  );
  page.drawText(
    `Archive ID: ${archive.id} | Saved: ${formatPdfDateTime(archive.createdAt ?? archive.raceDate)}`,
    {
      x: marginX,
      y: footerY - 8,
      size: 7,
      font: fontRegular,
      color: textMutedDark,
    },
  );

  return doc.save();
}
