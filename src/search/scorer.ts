import {
  INDIAN_STATE_CODES,
  RANKING_TIERS,
  STATUS_ORDER,
  maxEditDistanceForLength,
} from "../config/ranking";
import type {
  CompanyRecord,
  HighlightSpan,
  IndexedNameEntry,
  MatchReason,
  ParsedQuery,
  RankingTier,
  Ratio,
  SearchResult,
} from "../contracts/search";
import { boundedDamerauLevenshtein, computeEditRatio } from "./distance";
import { areVariantTokens } from "./normalize";

type TokenMatchKind = "exact" | "prefix" | "synonym" | "typo";

interface TokenAlignment {
  kind: TokenMatchKind;
  targetIndex: number;
  editDistance: number;
  denomLength: number;
}

interface ScoredInternal {
  result: SearchResult;
  isFormer: boolean;
  matchedNormalizedLength: number;
  normalizedCin: string;
  identityClusterKey: string;
}

function mergeSpans(spans: readonly HighlightSpan[]): HighlightSpan[] {
  if (spans.length <= 1) {
    return spans.map(([start, end]) => [start, end]);
  }
  const sorted = [...spans].sort((a, b) => {
    if (a[0] !== b[0]) return a[0] - b[0];
    return a[1] - b[1];
  });
  const merged: HighlightSpan[] = [[sorted[0][0], sorted[0][1]]];
  for (let i = 1; i < sorted.length; i += 1) {
    const prev = merged[merged.length - 1];
    const curr = sorted[i];
    if (curr[0] <= prev[1]) {
      if (curr[1] > prev[1]) {
        prev[1] = curr[1];
      }
    } else {
      merged.push([curr[0], curr[1]]);
    }
  }
  return merged;
}

function entryFullHighlightSpans(entry: IndexedNameEntry): HighlightSpan[] {
  return mergeSpans(entry.tokenSpans.map((span) => [span.start, span.end]));
}

function spanEnvelope(
  spans: readonly HighlightSpan[]
): [number, number] | undefined {
  if (spans.length === 0) {
    return undefined;
  }
  return [spans[0][0], spans[spans.length - 1][1]];
}

function isStateMatch(
  record: CompanyRecord,
  detectedStateCodes: readonly string[]
): boolean {
  if (detectedStateCodes.length === 0) {
    return false;
  }
  return detectedStateCodes.includes(record.display.stateCode);
}

function computeLlpinPrefixDisplayEnd(
  displayCin: string,
  canonicalPrefixLength: number
): number {
  let seen = 0;
  for (let i = 0; i < displayCin.length; i += 1) {
    if (displayCin[i] !== "-") {
      seen += 1;
      if (seen === canonicalPrefixLength) {
        return i + 1;
      }
    }
  }
  return displayCin.length;
}

function findBestTokenAlignment(
  queryToken: string,
  entryTokens: readonly string[],
  usedIndices: ReadonlySet<number>
): TokenAlignment | null {
  // 1. Exact literal match
  for (let i = 0; i < entryTokens.length; i += 1) {
    if (!usedIndices.has(i) && entryTokens[i] === queryToken) {
      return {
        kind: "exact",
        targetIndex: i,
        editDistance: 0,
        denomLength: Math.max(1, queryToken.length),
      };
    }
  }

  // 2. Prefix match (query token is a literal prefix of entry token)
  let bestPrefixIdx = -1;
  let bestPrefixLen = Number.POSITIVE_INFINITY;
  for (let i = 0; i < entryTokens.length; i += 1) {
    const candidate = entryTokens[i];
    if (
      !usedIndices.has(i) &&
      candidate.startsWith(queryToken) &&
      candidate.length < bestPrefixLen
    ) {
      bestPrefixIdx = i;
      bestPrefixLen = candidate.length;
    }
  }
  if (bestPrefixIdx >= 0) {
    return {
      kind: "prefix",
      targetIndex: bestPrefixIdx,
      editDistance: 0,
      denomLength: Math.max(1, bestPrefixLen),
    };
  }

  // 3. Explicit transliteration / abbreviation variant match (Tier 8)
  for (let i = 0; i < entryTokens.length; i += 1) {
    if (!usedIndices.has(i) && areVariantTokens(queryToken, entryTokens[i])) {
      return {
        kind: "synonym",
        targetIndex: i,
        editDistance: 0,
        denomLength: Math.max(1, Math.max(queryToken.length, entryTokens[i].length)),
      };
    }
  }

  // 4. Bounded Damerau-Levenshtein typo rescue (Tier 7)
  let bestTypo: TokenAlignment | null = null;
  for (let i = 0; i < entryTokens.length; i += 1) {
    if (usedIndices.has(i)) {
      continue;
    }
    const candidate = entryTokens[i];
    const maxDist = maxEditDistanceForLength(
      Math.min(queryToken.length, candidate.length)
    );
    if (maxDist <= 0 || Math.abs(queryToken.length - candidate.length) > maxDist) {
      continue;
    }
    const dist = boundedDamerauLevenshtein(queryToken, candidate, maxDist);
    if (dist !== null && dist > 0) {
      if (
        bestTypo === null ||
        dist < bestTypo.editDistance ||
        (dist === bestTypo.editDistance && candidate.length < bestTypo.denomLength)
      ) {
        bestTypo = {
          kind: "typo",
          targetIndex: i,
          editDistance: dist,
          denomLength: Math.max(1, Math.max(queryToken.length, candidate.length)),
        };
      }
    }
  }

  return bestTypo;
}

function tierFromTokenKinds(kinds: readonly TokenMatchKind[]): RankingTier {
  // Weakest token match governs the tier so lower tiers never impersonate higher tiers.
  if (kinds.includes("synonym")) {
    return RANKING_TIERS.SYNONYM_MATCH;
  }
  if (kinds.includes("typo")) {
    return RANKING_TIERS.TYPO_RESCUE;
  }
  if (kinds.includes("prefix")) {
    return RANKING_TIERS.PREFIX_MATCH;
  }
  return RANKING_TIERS.ALL_TOKENS;
}

function matchTypeForTier(tier: RankingTier): MatchReason["matchType"] {
  switch (tier) {
    case 1:
      return "cin_exact";
    case 2:
      return "cin_prefix";
    case 3:
      return "name_exact";
    case 4:
      return "former_name_exact";
    case 5:
      return "all_tokens";
    case 6:
      return "prefix_match";
    case 7:
      return "typo_rescue";
    case 8:
      return "synonym_match";
  }
}

function isStateIndicatorToken(
  token: string,
  detectedStateCodes: readonly string[]
): boolean {
  if (detectedStateCodes.length === 0) {
    return false;
  }
  const upper = token.toUpperCase();
  if (upper.length === 2 && detectedStateCodes.includes(upper)) {
    return true;
  }
  // Full state name words matching common single/multi-word Indian state tokens
  // are only exempt when the record's own stateCode matches detectedStateCodes.
  return STATE_TOKEN_TO_CODES.get(token)?.some((code) =>
    detectedStateCodes.includes(code)
  ) ?? false;
}

const STATE_TOKEN_TO_CODES: ReadonlyMap<string, readonly string[]> = (() => {
  const map = new Map<string, Set<string>>();
  for (const [code, name] of Object.entries(INDIAN_STATE_CODES)) {
    const words = name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(/\s+/);
    for (const word of words) {
      if (word.length === 0 || word === "and") {
        continue;
      }
      let set = map.get(word);
      if (!set) {
        set = new Set<string>();
        map.set(word, set);
      }
      set.add(code);
    }
  }
  const frozen = new Map<string, readonly string[]>();
  for (const [word, codes] of map.entries()) {
    frozen.set(word, [...codes]);
  }
  return frozen;
})();

function evaluateNameEntry(
  record: CompanyRecord,
  entry: IndexedNameEntry,
  parsedQuery: ParsedQuery,
  isFormer: boolean,
  formerIndex: number | undefined,
  stateMatch: boolean
): ScoredInternal | null {
  if (
    parsedQuery.tokens.length === 0 ||
    parsedQuery.normalizedName.length === 0
  ) {
    return null;
  }

  const matchedField: MatchReason["matchedField"] = isFormer
    ? "formerName"
    : "currentName";

  // Exact legal / core name or collapsed match (Tier 3 current, Tier 4 former)
  const isExactName =
    entry.normalized === parsedQuery.normalizedName ||
    (parsedQuery.collapsedName.length > 0 &&
      entry.collapsed === parsedQuery.collapsedName);

  if (isExactName) {
    const tier: RankingTier = isFormer
      ? RANKING_TIERS.FORMER_NAME_EXACT
      : RANKING_TIERS.NAME_EXACT;
    const spans = entryFullHighlightSpans(entry);
    const envelope = spanEnvelope(spans);
    const suffixNote =
      parsedQuery.strippedSuffixes.length > 0
        ? " (legal suffix normalized)"
        : "";

    const reason: MatchReason = {
      matchType: isFormer ? "former_name_exact" : "name_exact",
      matchedField,
      matchedText: entry.raw,
      ...(envelope ? { resultSpan: envelope } : {}),
    };

    const result: SearchResult = {
      company: record.display,
      tier,
      reason,
      explanation: isFormer
        ? `Exact former name match: "${entry.raw}"${suffixNote}`
        : `Exact legal name match${suffixNote}`,
      highlightSpans: isFormer ? [] : spans,
      ...(isFormer
        ? { formerHighlightSpans: spans, matchedFormerIndex: formerIndex }
        : {}),
      nearTwinCount: 1,
      coverage: { num: 1, den: 1 },
      editRatio: computeEditRatio(0, Math.max(1, parsedQuery.collapsedName.length)),
      stateMatch,
    };

    return {
      result,
      isFormer,
      matchedNormalizedLength: entry.normalized.length,
      normalizedCin: record.normalizedCin,
      identityClusterKey: record.identityClusterKey,
    };
  }

  // Fast O(1) rejection: each required non-state query token consumes a distinct
  // entry token, so entries shorter than the required count can never match.
  if (!stateMatch && parsedQuery.tokens.length > entry.tokens.length) {
    return null;
  }

  // Token-level evaluation (Tiers 5, 6, 7, 8)
  const usedTargetIndices = new Set<number>();
  const matchedKinds: TokenMatchKind[] = [];
  const matchedSpans: HighlightSpan[] = [];
  const variantPairs: string[] = [];
  const typoPairs: string[] = [];
  let totalEditDistance = 0;
  let totalDenomLength = 0;
  let nameMatchedCount = 0;
  let stateExplainedTokens = 0;

  for (const qTok of parsedQuery.tokens) {
    const alignment = findBestTokenAlignment(
      qTok,
      entry.tokens,
      usedTargetIndices
    );
    if (!alignment) {
      // Early-exit on the first unmatched non-state token to avoid wasted fuzzy scans.
      if (stateMatch && isStateIndicatorToken(qTok, parsedQuery.detectedStateCodes)) {
        stateExplainedTokens += 1;
        continue;
      }
      return null;
    }

    usedTargetIndices.add(alignment.targetIndex);
    matchedKinds.push(alignment.kind);
    nameMatchedCount += 1;
    totalEditDistance += alignment.editDistance;
    totalDenomLength += alignment.denomLength;

    const span = entry.tokenSpans[alignment.targetIndex];
    if (span) {
      matchedSpans.push([span.start, span.end]);
    }

    if (alignment.kind === "synonym") {
      variantPairs.push(`"${qTok}" -> "${entry.tokens[alignment.targetIndex]}"`);
    } else if (alignment.kind === "typo") {
      typoPairs.push(`"${qTok}" ~ "${entry.tokens[alignment.targetIndex]}"`);
    }
  }

  if (nameMatchedCount === 0) {
    return null;
  }

  const tier = tierFromTokenKinds(matchedKinds);
  const matchType = matchTypeForTier(tier);
  const mergedSpans = mergeSpans(matchedSpans);
  const envelope = spanEnvelope(mergedSpans);

  const coverage: Ratio = {
    num: nameMatchedCount + stateExplainedTokens,
    den: Math.max(1, parsedQuery.tokens.length),
  };
  const editRatio = computeEditRatio(totalEditDistance, Math.max(1, totalDenomLength));

  let explanation: string;
  if (tier === RANKING_TIERS.ALL_TOKENS) {
    explanation = isFormer
      ? `All tokens matched former name "${entry.raw}"`
      : "All query tokens matched legal name";
  } else if (tier === RANKING_TIERS.PREFIX_MATCH) {
    explanation = isFormer
      ? `Prefix match in former name "${entry.raw}"`
      : "Prefix token match in legal name";
  } else if (tier === RANKING_TIERS.TYPO_RESCUE) {
    const detail = typoPairs.length > 0 ? ` (${typoPairs.join(", ")})` : "";
    explanation = isFormer
      ? `Typo-tolerant match in former name "${entry.raw}"${detail}`
      : `Typo-tolerant match${detail}`;
  } else {
    const detail = variantPairs.length > 0 ? ` (${variantPairs.join(", ")})` : "";
    explanation = isFormer
      ? `Variant match in former name "${entry.raw}"${detail}`
      : `Variant / synonym match${detail}`;
  }

  const reason: MatchReason = {
    matchType,
    matchedField,
    matchedText: entry.raw,
    ...(envelope ? { resultSpan: envelope } : {}),
    ...(totalEditDistance > 0 ? { editDistance: totalEditDistance } : {}),
  };

  const result: SearchResult = {
    company: record.display,
    tier,
    reason,
    explanation,
    highlightSpans: isFormer ? [] : mergedSpans,
    ...(isFormer
      ? { formerHighlightSpans: mergedSpans, matchedFormerIndex: formerIndex }
      : {}),
    nearTwinCount: 1,
    coverage,
    editRatio,
    stateMatch,
  };

  return {
    result,
    isFormer,
    matchedNormalizedLength: entry.normalized.length,
    normalizedCin: record.normalizedCin,
    identityClusterKey: record.identityClusterKey,
  };
}

function compareRatiosDesc(a: Ratio, b: Ratio): number {
  const lhs = a.num * b.den;
  const rhs = b.num * a.den;
  if (lhs !== rhs) {
    return rhs - lhs;
  }
  return 0;
}

function compareRatiosAsc(a: Ratio, b: Ratio): number {
  const lhs = a.num * b.den;
  const rhs = b.num * a.den;
  if (lhs !== rhs) {
    return lhs - rhs;
  }
  return 0;
}

function compareAsciiAsc(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/**
 * Deterministic comparator enforcing strict 8-tier dominance followed by
 * the 7-level integer-exact tie-breaker (zero floats, zero localeCompare):
 *   1. Higher token coverage (cross-multiplied integer ratio)
 *   2. Lower normalized edit distance (cross-multiplied integer ratio)
 *   3. currentName before formerName
 *   4. STATUS_ORDER (Active < Dormant < Under Liquidation < Amalgamated < Strike Off)
 *   5. stateMatch true first
 *   6. Shorter matched normalized name length
 *   7. normalizedCin ASCII ascending
 */
export function compareScoredResults(
  a: ScoredInternal,
  b: ScoredInternal
): number {
  if (a.result.tier !== b.result.tier) {
    return a.result.tier - b.result.tier;
  }

  const coverageDiff = compareRatiosDesc(a.result.coverage, b.result.coverage);
  if (coverageDiff !== 0) {
    return coverageDiff;
  }

  const editDiff = compareRatiosAsc(a.result.editRatio, b.result.editRatio);
  if (editDiff !== 0) {
    return editDiff;
  }

  const fieldOrderDiff = (a.isFormer ? 1 : 0) - (b.isFormer ? 1 : 0);
  if (fieldOrderDiff !== 0) {
    return fieldOrderDiff;
  }

  const statusDiff =
    STATUS_ORDER[a.result.company.status] -
    STATUS_ORDER[b.result.company.status];
  if (statusDiff !== 0) {
    return statusDiff;
  }

  const stateDiff =
    (a.result.stateMatch ? 0 : 1) - (b.result.stateMatch ? 0 : 1);
  if (stateDiff !== 0) {
    return stateDiff;
  }

  const lengthDiff = a.matchedNormalizedLength - b.matchedNormalizedLength;
  if (lengthDiff !== 0) {
    return lengthDiff;
  }

  return compareAsciiAsc(a.normalizedCin, b.normalizedCin);
}

/**
 * Scores a single CompanyRecord against a ParsedQuery, returning the highest-
 * ranked matching field (CIN/LLPIN, current name, or former name).
 */
export function scoreCandidate(
  record: CompanyRecord,
  parsedQuery: ParsedQuery
): ScoredInternal | null {
  const stateMatch = isStateMatch(record, parsedQuery.detectedStateCodes);

  if (parsedQuery.normalizedCin.length > 0) {
    const idField: MatchReason["matchedField"] =
      record.display.entityKind === "llp" ? "llpin" : "cin";
    const idLabel = idField === "llpin" ? "LLPIN" : "CIN";

    if (
      parsedQuery.isExactCinShape &&
      record.normalizedCin === parsedQuery.normalizedCin
    ) {
      const reason: MatchReason = {
        matchType: "cin_exact",
        matchedField: idField,
        matchedText: record.display.cin,
        resultSpan: [0, record.display.cin.length],
      };

      const result: SearchResult = {
        company: record.display,
        tier: RANKING_TIERS.CIN_EXACT,
        reason,
        explanation: `Exact ${idLabel} match: ${record.display.cin}`,
        highlightSpans: [],
        nearTwinCount: 1,
        coverage: { num: 1, den: 1 },
        editRatio: computeEditRatio(0, Math.max(1, parsedQuery.normalizedCin.length)),
        stateMatch,
      };

      return {
        result,
        isFormer: false,
        matchedNormalizedLength: record.currentName.normalized.length,
        normalizedCin: record.normalizedCin,
        identityClusterKey: record.identityClusterKey,
      };
    }

    if (
      parsedQuery.isCinPrefixShape &&
      record.normalizedCin.startsWith(parsedQuery.normalizedCin)
    ) {
      const prefixEnd =
        idField === "llpin"
          ? computeLlpinPrefixDisplayEnd(
              record.display.cin,
              parsedQuery.normalizedCin.length
            )
          : parsedQuery.normalizedCin.length;

      const reason: MatchReason = {
        matchType: "cin_prefix",
        matchedField: idField,
        matchedText: record.display.cin.slice(0, prefixEnd),
        resultSpan: [0, prefixEnd],
      };

      const result: SearchResult = {
        company: record.display,
        tier: RANKING_TIERS.CIN_PREFIX,
        reason,
        explanation: `${idLabel} prefix match: starts with "${record.display.cin.slice(0, prefixEnd)}"`,
        highlightSpans: [],
        nearTwinCount: 1,
        coverage: {
          num: parsedQuery.normalizedCin.length,
          den: Math.max(1, record.normalizedCin.length),
        },
        editRatio: computeEditRatio(0, Math.max(1, parsedQuery.normalizedCin.length)),
        stateMatch,
      };

      return {
        result,
        isFormer: false,
        matchedNormalizedLength: record.currentName.normalized.length,
        normalizedCin: record.normalizedCin,
        identityClusterKey: record.identityClusterKey,
      };
    }
  }

  if (parsedQuery.mode === "identifier" || parsedQuery.tokens.length === 0) {
    return null;
  }

  let best: ScoredInternal | null = evaluateNameEntry(
    record,
    record.currentName,
    parsedQuery,
    false,
    undefined,
    stateMatch
  );

  for (let i = 0; i < record.formerNamesIndexed.length; i += 1) {
    const formerScored = evaluateNameEntry(
      record,
      record.formerNamesIndexed[i],
      parsedQuery,
      true,
      i,
      stateMatch
    );
    if (
      formerScored !== null &&
      (best === null || compareScoredResults(formerScored, best) < 0)
    ) {
      best = formerScored;
    }
  }

  return best;
}

/**
 * Updates nearTwinCount on each SearchResult to reflect how many results in
 * the provided result set share the same identityClusterKey.
 */
export function annotateNearTwinCounts(
  results: readonly SearchResult[],
  clusterKeyByCin: ReadonlyMap<string, string>
): SearchResult[] {
  const counts = new Map<string, number>();
  for (const item of results) {
    const key = clusterKeyByCin.get(item.company.cin) ?? item.company.name;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return results.map((item) => {
    const key = clusterKeyByCin.get(item.company.cin) ?? item.company.name;
    const count = counts.get(key) ?? 1;
    if (item.nearTwinCount === count) {
      return item;
    }
    return {
      ...item,
      nearTwinCount: count,
    };
  });
}

/**
 * Scores, ranks, and annotates nearTwinCount across all candidate records.
 */
export function scoreAndRank(
  candidates: readonly CompanyRecord[],
  parsedQuery: ParsedQuery
): SearchResult[] {
  const scored: ScoredInternal[] = [];
  const clusterKeyByCin = new Map<string, string>();

  for (const record of candidates) {
    const match = scoreCandidate(record, parsedQuery);
    if (match !== null) {
      scored.push(match);
      clusterKeyByCin.set(record.display.cin, record.identityClusterKey);
    }
  }

  scored.sort(compareScoredResults);
  return annotateNearTwinCounts(
    scored.map((item) => item.result),
    clusterKeyByCin
  );
}
