// src/lib/riskMatrix.js
//
// Keeps the risk matrix consistent ("diagonal"): risk never goes DOWN when
// probability or severity goes UP.
//
// matrix[row][col] = risk level key
// Rows run from most likely (row 0) to least likely, columns from least to most severe,
// so "riskier" means up (smaller row) and to the right (bigger col).
// rankOf(key) returns the level's rank (higher = more risk).

/**
 * Sets one cell and adjusts the rest so the matrix stays consistent:
 * - cells more likely AND more severe are raised to at least the new level
 * - cells less likely AND less severe are lowered to at most the new level
 * Returns { matrix, adjusted } where adjusted is a list of "row-col" keys that changed.
 */
export function setCellDiagonal(matrix, row, col, key, rankOf) {
  const target = rankOf(key);
  const adjusted = [];
  const next = matrix.map((cells, r) =>
    cells.map((cur, c) => {
      if (r === row && c === col) return key;
      const rank = rankOf(cur);
      const riskier = r <= row && c >= col; // more likely and more severe
      const safer = r >= row && c <= col; // less likely and less severe
      if ((riskier && rank < target) || (safer && rank > target)) {
        adjusted.push(`${r}-${c}`);
        return key;
      }
      return cur;
    })
  );
  return { matrix: next, adjusted };
}

/** True if no cell is lower than the cell below it or to its left. */
export function isDiagonal(matrix, rankOf) {
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix[r].length; c++) {
      const v = rankOf(matrix[r][c]);
      if (c > 0 && rankOf(matrix[r][c - 1]) > v) return false;
      if (r + 1 < matrix.length && rankOf(matrix[r + 1][c]) > v) return false;
    }
  }
  return true;
}

/**
 * Fixes a matrix that isn't consistent by raising each cell to the highest
 * level found below it or to its left. Never lowers a cell.
 */
export function makeDiagonal(matrix, rankOf) {
  const next = matrix.map((cells) => [...cells]);
  for (let r = next.length - 1; r >= 0; r--) {
    for (let c = 0; c < next[r].length; c++) {
      let best = next[r][c];
      if (c > 0 && rankOf(next[r][c - 1]) > rankOf(best)) best = next[r][c - 1];
      if (r + 1 < next.length && rankOf(next[r + 1][c]) > rankOf(best)) best = next[r + 1][c];
      next[r][c] = best;
    }
  }
  return next;
}
