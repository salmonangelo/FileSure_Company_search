import type { CompanySearchAdapter } from "../contracts/search";
import { LocalSearchAdapter } from "./adapters/LocalSearchAdapter";

export {
  ApiSearchAdapter,
  ApiSearchNotImplementedError,
  type ApiSearchAdapterOptions,
} from "./adapters/ApiSearchAdapter";
export {
  LocalSearchAdapter,
  createLocalSearchAdapter,
  type CorpusLoader,
} from "./adapters/LocalSearchAdapter";
export {
  buildSearchIndex,
  findFuzzyTokens,
  findPrefixTokens,
  gatherCandidates,
  getTokenFrequency,
  hasExactToken,
  type FuzzyTokenMatch,
  type SearchIndex,
} from "./candidates";
export {
  boundedDamerauLevenshtein,
  computeEditRatio,
  isWithinEditDistance,
} from "./distance";
export {
  applyFilters,
  computeFacetCounts,
  countActiveFilters,
  createEmptyFilters,
  facetCountsFromDefinitions,
  matchesFilters,
  normalizeFilters,
  type FacetDimension,
} from "./facets";
export {
  CIN_EXACT_REGEX,
  LLPIN_CANONICAL_REGEX,
  LLPIN_INPUT_REGEX,
  analyzeIdentifier,
  canonicalizeIdentifier,
  formatLlpinDisplay,
  isCinPrefixShape,
  isExactCinShape,
  isExactIdentifierShape,
  isExactLlpinShape,
  isLlpinPrefixShape,
  isValidCin,
  isValidLlpin,
  parseCin,
  parseIdentifier,
  parseLlpin,
  type IdentifierAnalysis,
  type ParsedCin,
  type ParsedIdentifier,
  type ParsedLlpin,
} from "./identifiers";
export {
  areTransliterationTokens,
  areVariantTokens,
  buildSkeletonToken,
  buildTrigrams,
  computeIdentityClusterKey,
  createIndexedNameEntry,
  expandTokenVariants,
  expandTokens,
  getTokenSynonyms,
  normalizeName,
  type NormalizedNameResult,
} from "./normalize";
export { parseQuery } from "./queryParser";
export { buildRecoveryState, buildSuggestions } from "./recovery";
export {
  annotateNearTwinCounts,
  compareScoredResults,
  scoreAndRank,
  scoreCandidate,
} from "./scorer";

/**
 * Default adapter factory used by the UI and hooks.
 *
 * Swap to the remote API in one line once `https://api.filesure.in/v1` is live:
 *   import { ApiSearchAdapter } from "./adapters/ApiSearchAdapter";
 *   return new ApiSearchAdapter();
 */
export function createSearchAdapter(): CompanySearchAdapter {
  return new LocalSearchAdapter();
}
