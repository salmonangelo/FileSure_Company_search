import { maxEditDistanceForLength } from "../config/ranking";
import type { Ratio } from "../contracts/search";

let scratchCapacity = 64;
let scratchPrevPrev = new Int32Array(scratchCapacity);
let scratchPrev = new Int32Array(scratchCapacity);
let scratchCurr = new Int32Array(scratchCapacity);

function ensureScratchBuffers(width: number): void {
  if (width > scratchCapacity) {
    scratchCapacity = Math.max(width, scratchCapacity * 2);
    scratchPrevPrev = new Int32Array(scratchCapacity);
    scratchPrev = new Int32Array(scratchCapacity);
    scratchCurr = new Int32Array(scratchCapacity);
  }
}

/**
 * Bounded optimal-string-alignment (OSA) Damerau-Levenshtein distance
 * with transposition cost 1 and early exit once row minimum exceeds maxDistance.
 *
 * Uses a diagonal band of width 2 * maxDistance + 1 and reusable Int32Array
 * scratch rows so runtime is O(min(lenA, lenB) * maxDistance) with zero
 * per-call heap allocations. Returns null if the distance exceeds maxDistance.
 */
export function boundedDamerauLevenshtein(
  a: string,
  b: string,
  maxDistance: number = maxEditDistanceForLength(Math.min(a.length, b.length))
): number | null {
  if (maxDistance < 0) {
    return null;
  }
  if (a === b) {
    return 0;
  }
  const lenA = a.length;
  const lenB = b.length;
  if (Math.abs(lenA - lenB) > maxDistance) {
    return null;
  }
  if (maxDistance === 0) {
    return null;
  }
  if (lenA === 0) {
    return lenB <= maxDistance ? lenB : null;
  }
  if (lenB === 0) {
    return lenA <= maxDistance ? lenA : null;
  }

  const inf = maxDistance + 1;
  const width = lenB + 1;
  ensureScratchBuffers(width);

  let prevPrev = scratchPrevPrev;
  let prev = scratchPrev;
  let curr = scratchCurr;

  for (let j = 0; j < width; j += 1) {
    prev[j] = j <= maxDistance ? j : inf;
    prevPrev[j] = inf;
  }

  for (let i = 1; i <= lenA; i += 1) {
    const lo = Math.max(1, i - maxDistance);
    const hi = Math.min(lenB, i + maxDistance);

    // Clear band boundaries so out-of-band reads always see inf.
    if (lo - 1 >= 0) {
      curr[lo - 1] = inf;
    }
    if (lo === 1) {
      curr[0] = i;
    }
    if (hi + 1 <= lenB) {
      curr[hi + 1] = inf;
    }

    let rowMin = inf;
    const chA = a.charCodeAt(i - 1);

    for (let j = lo; j <= hi; j += 1) {
      const chB = b.charCodeAt(j - 1);
      const subCost = chA === chB ? 0 : 1;

      let best = prev[j - 1] + subCost;
      const del = prev[j] + 1;
      if (del < best) best = del;
      const ins = curr[j - 1] + 1;
      if (ins < best) best = ins;

      if (
        i >= 2 &&
        j >= 2 &&
        chA === b.charCodeAt(j - 2) &&
        a.charCodeAt(i - 2) === chB
      ) {
        const trans = prevPrev[j - 2] + 1;
        if (trans < best) best = trans;
      }

      curr[j] = best;
      if (best < rowMin) {
        rowMin = best;
      }
    }

    if (rowMin > maxDistance) {
      return null;
    }

    const rotated = prevPrev;
    prevPrev = prev;
    prev = curr;
    curr = rotated;
  }

  const finalDistance = prev[lenB];
  return finalDistance <= maxDistance ? finalDistance : null;
}

/**
 * Convenience wrapper returning the distance if within
 * maxEditDistanceForLength(Math.min(a.length, b.length)), otherwise null.
 */
export function isWithinEditDistance(
  a: string,
  b: string,
  maxDistance?: number
): number | null {
  const limit =
    maxDistance ?? maxEditDistanceForLength(Math.min(a.length, b.length));
  return boundedDamerauLevenshtein(a, b, limit);
}

/**
 * Represents normalized edit distance as an exact integer ratio for
 * float-free tie-breaking.
 */
export function computeEditRatio(
  editDistance: number,
  denominatorLength: number
): Ratio {
  return {
    num: Math.max(0, editDistance),
    den: Math.max(1, denominatorLength),
  };
}
