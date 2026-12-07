/**
 * Responsive 1-18 participant layout calculator for RealTimePositionBoard.
 *
 * Rules:
 *  - 1-9 players -> 1 single clean column
 *  - 10-18 players -> 2 balanced columns (e.g. 10 -> 5+5, 11 -> 6+5, 18 -> 9+9)
 *  - Dynamically adjusts row height, column width, font sizes, and badge capacity
 *    so all 18 runners remain visible in OBS Browser Source without scrolling or clipping.
 */

export interface PositionBoardLayout {
  count: number;
  columns: 1 | 2;
  rowsPerCol: number;
  colWidth: number;
  colGap: number;
  rowHeight: number;
  rowGap: number;
  rowStride: number;
  innerWidth: number;
  boardWidth: number;
  listHeight: number;
  estimatedTotalHeight: number;
  rankFontPx: number;
  idFontPx: number;
  nameFontPx: number;
  maxStatusBadges: number;
}

export interface EntryPosition {
  colIndex: 0 | 1;
  rowIndex: number;
  x: number;
  y: number;
}

export function computePositionBoardLayout(
  count: number,
  opts?: { is720p?: boolean; compact?: boolean; isVertical?: boolean },
): PositionBoardLayout {
  const safeCount = Math.max(0, Math.min(18, Math.floor(count)));
  const columns: 1 | 2 = safeCount >= 10 ? 2 : 1;
  const rowsPerCol = columns === 2 ? Math.ceil(safeCount / 2) : safeCount;
  const isCompact = Boolean(opts?.is720p || opts?.compact);

  let colWidth: number;
  let colGap: number;
  let rowHeight: number;
  let rowGap: number;
  let rankFontPx: number;
  let idFontPx: number;
  let nameFontPx: number;
  let maxStatusBadges: number;

  if (columns === 1) {
    colWidth = isCompact ? 248 : safeCount <= 6 ? 286 : 274;
    colGap = 0;
    rowHeight = isCompact
      ? safeCount <= 6
        ? 36
        : 33
      : safeCount <= 6
        ? 42
        : 38;
    rowGap = isCompact ? 5 : 6;
    rankFontPx = isCompact ? 11 : 12;
    idFontPx = isCompact ? 12 : 13;
    nameFontPx = isCompact ? 10 : 11;
    maxStatusBadges = 3;
  } else {
    colWidth = isCompact ? 196 : 234;
    colGap = isCompact ? 16 : 20;
    rowHeight = isCompact ? 32 : 36;
    rowGap = isCompact ? 5 : 6;
    rankFontPx = isCompact ? 10 : 11;
    idFontPx = isCompact ? 11 : 12;
    nameFontPx = isCompact ? 9 : 10;
    maxStatusBadges = 2;
  }

  const rowStride = rowHeight + rowGap;
  const innerWidth = columns * colWidth + (columns - 1) * colGap;
  const boardWidth = innerWidth + 28; // 10px left + 18px right gutter for pop-out status emblems
  const listHeight = rowsPerCol > 0 ? rowsPerCol * rowStride - rowGap : 0;
  const estimatedTotalHeight = listHeight + (isCompact ? 96 : 108);

  return {
    count: safeCount,
    columns,
    rowsPerCol,
    colWidth,
    colGap,
    rowHeight,
    rowGap,
    rowStride,
    innerWidth,
    boardWidth,
    listHeight,
    estimatedTotalHeight,
    rankFontPx,
    idFontPx,
    nameFontPx,
    maxStatusBadges,
  };
}

export function computeEntryPosition(
  rankIndex: number,
  layout: PositionBoardLayout,
): EntryPosition {
  const colIndex: 0 | 1 =
    layout.columns === 2 && rankIndex >= layout.rowsPerCol ? 1 : 0;
  const rowIndex = colIndex === 0 ? rankIndex : rankIndex - layout.rowsPerCol;
  const x = colIndex * (layout.colWidth + layout.colGap);
  const y = rowIndex * layout.rowStride;
  return { colIndex, rowIndex, x, y };
}
