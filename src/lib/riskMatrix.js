// src/lib/riskMatrix.js
//
// The risk matrix is built from diagonal bands. Every cell on the same diagonal
// (same "likelihood step + severity step") has the same risk level, and the
// level never goes down as you move up (more likely) or right (more severe).
//
// matrix[row][col] = risk level key
// Rows run from most likely (row 0) to least likely, columns from least to most severe.
// rankOf(key) returns the level's rank (higher = more risk).

// Diagonal number of a cell: 0 in the bottom-left corner, highest in the top-right
const diagOf = (rows, r, c) => rows - 1 - r + c;

/** One level key per diagonal (the highest found on it), forced to never go down. */
function bandsOf(matrix, rankOf) {
  const rows = matrix.length;
  const cols = matrix[0]?.length ?? 0;
  const bands = Array(rows + cols - 1).fill(null);
  matrix.forEach((cells, r) =>
    cells.forEach((key, c) => {
      const d = diagOf(rows, r, c);
      if (bands[d] === null || rankOf(key) > rankOf(bands[d])) bands[d] = key;
    })
  );
  for (let d = 1; d < bands.length; d++) {
    if (rankOf(bands[d]) < rankOf(bands[d - 1])) bands[d] = bands[d - 1];
  }
  return bands;
}

function fromBands(rows, cols, bands) {
  return Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => bands[diagOf(rows, r, c)]));
}

function changed(before, after) {
  return after.flatMap((cells, r) => cells.map((k, c) => (k !== before[r][c] ? `${r}-${c}` : null)).filter(Boolean));
}

/**
 * Sets one cell. Its whole diagonal gets the same level, diagonals towards
 * the top-right are raised to at least it, and diagonals towards the
 * bottom-left are lowered to at most it.
 * Returns { matrix, adjusted } where adjusted lists the other "row-col" cells that changed.
 */
export function setCellDiagonal(matrix, row, col, key, rankOf) {
  const rows = matrix.length;
  const cols = matrix[0].length;
  const bands = bandsOf(matrix, rankOf);
  const d0 = diagOf(rows, row, col);
  const target = rankOf(key);

  bands[d0] = key;
  for (let d = d0 + 1; d < bands.length; d++) if (rankOf(bands[d]) < target) bands[d] = key;
  for (let d = d0 - 1; d >= 0; d--) if (rankOf(bands[d]) > target) bands[d] = key;

  const next = fromBands(rows, cols, bands);
  return { matrix: next, adjusted: changed(matrix, next).filter((k) => k !== `${row}-${col}`) };
}

/** True if every diagonal has one level and the levels never go down towards the top-right. */
export function isDiagonal(matrix, rankOf) {
  if (!matrix.length) return true;
  const next = fromBands(matrix.length, matrix[0].length, bandsOf(matrix, rankOf));
  return changed(matrix, next).length === 0;
}

/** Rebuilds the matrix as clean diagonal bands, using the highest level found on each diagonal. */
export function makeDiagonal(matrix, rankOf) {
  if (!matrix.length) return matrix;
  return fromBands(matrix.length, matrix[0].length, bandsOf(matrix, rankOf));
}

/** New least-likely row at the bottom that keeps the diagonals (everything shifts one step). */
export function addRowBelow(matrix) {
  const last = matrix.at(-1);
  return [...matrix, [last[0], ...last.slice(0, -1)]];
}

/** New most-severe column on the right that keeps the diagonals. */
export function addColumnRight(matrix) {
  return matrix.map((cells, r) => [...cells, r === 0 ? cells.at(-1) : matrix[r - 1].at(-1)]);
}
