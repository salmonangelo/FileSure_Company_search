import {
  MIN_CIN_PREFIX,
  RANKING_TIERS,
  SUGGESTION_LIMIT,
  maxEditDistanceForLength,
} from "../config/ranking";
import type {
  ParsedQuery,
  RecoveryState,
  SearchSuggestion,
} from "../contracts/search";
import {
  type SearchIndex,
  findFuzzyTokens,
  gatherCandidates,
  getTokenFrequency,
  hasExactToken,
} from "./candidates";
import { parseQuery } from "./queryParser";
import { scoreAndRank } from "./scorer";

function buildCinPrefixSuggestions(
  index: SearchIndex,
  parsedQuery: ParsedQuery
): SearchSuggestion[] {
  if (parsedQuery.normalizedCin.length === 0) {
    return [];
  }

  const cin = parsedQuery.normalizedCin;
  const suggestions: SearchSuggestion[] = [];
  const seen = new Set<string>();

  for (
    let prefixLen = Math.min(cin.length - 1, 20);
    prefixLen >= MIN_CIN_PREFIX && suggestions.length < SUGGESTION_LIMIT;
    prefixLen -= 1
  ) {
    const prefix = cin.slice(0, prefixLen);
    const ids = index.cinPrefixIndex[prefix];
    if (!ids || ids.length === 0) {
      continue;
    }

    for (const id of ids) {
      if (suggestions.length >= SUGGESTION_LIMIT) {
        break;
      }
      const record = index.recordsById.get(id);
      if (!record || seen.has(record.display.cin)) {
        continue;
      }
      seen.add(record.display.cin);
      suggestions.push({
        label: `${record.display.name} (${record.display.cin})`,
        query: record.display.cin,
        reason: `Closest identifier prefix "${prefix}"`,
        companyCin: record.display.cin,
        tier: RANKING_TIERS.CIN_PREFIX,
      });
    }

    if (suggestions.length > 0) {
      break;
    }
  }

  return suggestions;
}

function buildFuzzyTokenSuggestions(
  index: SearchIndex,
  parsedQuery: ParsedQuery
): SearchSuggestion[] {
  if (parsedQuery.tokens.length === 0) {
    return [];
  }

  const suggestions: SearchSuggestion[] = [];
  const seenQueries = new Set<string>([parsedQuery.normalizedName]);

  for (let i = 0; i < parsedQuery.tokens.length; i += 1) {
    if (suggestions.length >= SUGGESTION_LIMIT) {
      break;
    }
    const token = parsedQuery.tokens[i];
    if (hasExactToken(index, token)) {
      continue;
    }

    const relaxedLimit = Math.min(3, maxEditDistanceForLength(token.length) + 1);
    const fuzzyTokens = findFuzzyTokens(index, token, relaxedLimit, 5);

    for (const match of fuzzyTokens) {
      if (suggestions.length >= SUGGESTION_LIMIT) {
        break;
      }
      const replaced = [...parsedQuery.tokens];
      replaced[i] = match.token;
      const candidateQuery = replaced.join(" ");
      if (seenQueries.has(candidateQuery)) {
        continue;
      }

      const reparsed = parseQuery(candidateQuery);
      const hits = scoreAndRank(gatherCandidates(index, reparsed), reparsed);
      if (hits.length === 0) {
        continue;
      }

      seenQueries.add(candidateQuery);
      suggestions.push({
        label: candidateQuery,
        query: candidateQuery,
        reason: `Close spelling for "${token}" -> "${match.token}" (${hits.length} match${hits.length === 1 ? "" : "es"})`,
        companyCin: hits[0].company.cin,
        tier: hits[0].tier,
      });
    }
  }

  return suggestions;
}

function buildTokenDropSuggestions(
  index: SearchIndex,
  parsedQuery: ParsedQuery
): SearchSuggestion[] {
  if (parsedQuery.tokens.length < 2) {
    return [];
  }

  // Prefer dropping tokens with 0 corpus occurrences first, then highest frequency.
  const rankedIndices = parsedQuery.tokens
    .map((token, idx) => ({
      token,
      idx,
      freq: getTokenFrequency(index, token),
    }))
    .sort((a, b) => {
      if (a.freq === 0 && b.freq !== 0) return -1;
      if (b.freq === 0 && a.freq !== 0) return 1;
      if (b.freq !== a.freq) return b.freq - a.freq;
      return a.idx - b.idx;
    });

  const suggestions: SearchSuggestion[] = [];
  const seenQueries = new Set<string>([parsedQuery.normalizedName]);

  for (const item of rankedIndices) {
    if (suggestions.length >= SUGGESTION_LIMIT) {
      break;
    }
    const reducedTokens = parsedQuery.tokens.filter(
      (_, idx) => idx !== item.idx
    );
    const candidateQuery = reducedTokens.join(" ");
    if (candidateQuery.length === 0 || seenQueries.has(candidateQuery)) {
      continue;
    }

    const reparsed = parseQuery(candidateQuery);
    const hits = scoreAndRank(gatherCandidates(index, reparsed), reparsed);
    if (hits.length === 0) {
      continue;
    }

    seenQueries.add(candidateQuery);
    suggestions.push({
      label: candidateQuery,
      query: candidateQuery,
      reason: `Removed "${item.token}" (${hits.length} match${hits.length === 1 ? "" : "es"})`,
      companyCin: hits[0].company.cin,
      tier: hits[0].tier,
    });
  }

  return suggestions;
}

/**
 * Generates up to SUGGESTION_LIMIT deterministic recovery suggestions using
 * CIN prefix hints, relaxed Damerau-Levenshtein replacements, and token drops.
 */
export function buildSuggestions(
  index: SearchIndex,
  parsedQuery: ParsedQuery
): SearchSuggestion[] {
  const collected: SearchSuggestion[] = [];
  const seen = new Set<string>();

  const pushUnique = (items: readonly SearchSuggestion[]): void => {
    for (const item of items) {
      if (collected.length >= SUGGESTION_LIMIT) {
        return;
      }
      const key = item.query.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        collected.push(item);
      }
    }
  };

  if (parsedQuery.normalizedCin.length > 0) {
    pushUnique(buildCinPrefixSuggestions(index, parsedQuery));
  }
  pushUnique(buildFuzzyTokenSuggestions(index, parsedQuery));
  pushUnique(buildTokenDropSuggestions(index, parsedQuery));

  return collected;
}

/**
 * Builds the RecoveryState describing whether results matched normally, the
 * query was empty, active filters hid matches, clickable suggestions exist, or
 * no matches could be recovered.
 */
export function buildRecoveryState(params: {
  index: SearchIndex;
  parsedQuery: ParsedQuery;
  filteredCount: number;
  unfilteredCount: number;
  activeFilterCount: number;
}): RecoveryState {
  const {
    index,
    parsedQuery,
    filteredCount,
    unfilteredCount,
    activeFilterCount,
  } = params;

  if (parsedQuery.mode === "empty") {
    const isSymbolOnly = parsedQuery.sanitized.length > 0;
    if (isSymbolOnly) {
      return {
        kind: "no_matches",
        message:
          "No searchable letters or numbers found. Try a company name, former name, CIN, or LLPIN.",
        unfilteredResultCount: 0,
        activeFilterCount,
        suggestions: [],
        canClearFilters: false,
      };
    }
    return {
      kind: "empty_query",
      message: "Search by company name, former name, CIN, or LLPIN.",
      unfilteredResultCount: 0,
      activeFilterCount,
      suggestions: [],
      canClearFilters: false,
    };
  }

  if (filteredCount > 0) {
    return {
      kind: "none",
      message: "",
      unfilteredResultCount: unfilteredCount,
      activeFilterCount,
      suggestions: [],
      canClearFilters: false,
    };
  }

  if (unfilteredCount > 0 && filteredCount === 0) {
    return {
      kind: "filter_constrained",
      message: `${unfilteredCount} matching compan${unfilteredCount === 1 ? "y is" : "ies are"} hidden by ${activeFilterCount} active filter${activeFilterCount === 1 ? "" : "s"}. Clear filters to view all matches.`,
      unfilteredResultCount: unfilteredCount,
      activeFilterCount,
      suggestions: [],
      canClearFilters: true,
    };
  }

  const suggestions = buildSuggestions(index, parsedQuery);
  if (suggestions.length > 0) {
    return {
      kind: "did_you_mean",
      message: `No exact matches for "${parsedQuery.sanitized}". Did you mean one of these?`,
      unfilteredResultCount: 0,
      activeFilterCount,
      suggestions,
      canClearFilters: false,
    };
  }

  if (parsedQuery.warnings.some((w) => w.code === "suffix_only_query")) {
    return {
      kind: "no_matches",
      message:
        "Add a company name word before the legal suffix (e.g., Pvt Ltd) to search.",
      unfilteredResultCount: 0,
      activeFilterCount,
      suggestions: [],
      canClearFilters: false,
    };
  }

  if (parsedQuery.warnings.some((w) => w.code === "cin_prefix_too_short")) {
    return {
      kind: "no_matches",
      message: `Enter at least ${MIN_CIN_PREFIX} characters to search by CIN or LLPIN prefix.`,
      unfilteredResultCount: 0,
      activeFilterCount,
      suggestions: [],
      canClearFilters: false,
    };
  }

  return {
    kind: "no_matches",
    message: `No companies matched "${parsedQuery.sanitized}". Try a shorter name, a former name, or a CIN prefix.`,
    unfilteredResultCount: 0,
    activeFilterCount,
    suggestions: [],
    canClearFilters: false,
  };
}
