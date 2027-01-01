import { RANKING_TIERS, STATUS_ORDER } from "../../config/ranking";
import type {
  CompanyDisplay,
  CompanySearchAdapter,
  CorpusFile,
  FacetDefinitions,
  SearchQueryInput,
  SearchResponse,
  SearchResult,
} from "../../contracts/search";
import { type SearchIndex, buildSearchIndex, gatherCandidates } from "../candidates";
import {
  applyFilters,
  computeFacetCounts,
  countActiveFilters,
  facetCountsFromDefinitions,
  normalizeFilters,
} from "../facets";
import { canonicalizeIdentifier } from "../identifiers";
import { parseQuery } from "../queryParser";
import { buildRecoveryState } from "../recovery";
import { annotateNearTwinCounts, scoreAndRank } from "../scorer";

export type CorpusLoader = () => Promise<CorpusFile>;

let defaultCorpusPromise: Promise<CorpusFile> | null = null;

async function loadGeneratedCorpus(): Promise<CorpusFile> {
  if (defaultCorpusPromise === null) {
    defaultCorpusPromise = import("../../generated/companies.corpus.json").then(
      (mod) => {
        const corpus = (mod.default ?? mod) as unknown as CorpusFile;
        return corpus;
      }
    );
  }
  return defaultCorpusPromise;
}

function nowMs(): number {
  if (
    typeof globalThis.performance !== "undefined" &&
    typeof globalThis.performance.now === "function"
  ) {
    return globalThis.performance.now();
  }
  return Date.now();
}

function buildBrowseResults(index: SearchIndex): SearchResult[] {
  const sortedRecords = [...index.corpus.records].sort((a, b) => {
    const statusDiff =
      STATUS_ORDER[a.display.status] - STATUS_ORDER[b.display.status];
    if (statusDiff !== 0) {
      return statusDiff;
    }
    if (a.normalizedCin < b.normalizedCin) return -1;
    if (a.normalizedCin > b.normalizedCin) return 1;
    return 0;
  });

  return sortedRecords.map((record) => ({
    company: record.display,
    tier: RANKING_TIERS.ALL_TOKENS,
    reason: {
      matchType: "all_tokens",
      matchedField: "currentName",
      matchedText: record.display.name,
    },
    explanation: "Matched active filters",
    highlightSpans: [],
    nearTwinCount: 1,
    coverage: { num: 0, den: 1 },
    editRatio: { num: 0, den: 1 },
    stateMatch: false,
  }));
}

function paginateResults(
  results: readonly SearchResult[],
  input: SearchQueryInput
): SearchResult[] {
  const offset =
    typeof input.offset === "number" && Number.isFinite(input.offset)
      ? Math.max(0, Math.trunc(input.offset))
      : 0;
  const limit =
    typeof input.limit === "number" && Number.isFinite(input.limit)
      ? Math.max(0, Math.trunc(input.limit))
      : results.length;
  return results.slice(offset, offset + limit);
}

function applyNearTwinAnnotation(
  index: SearchIndex,
  results: readonly SearchResult[]
): SearchResult[] {
  const clusterKeyByCin = new Map<string, string>();
  for (const item of results) {
    const rec = index.recordsByCin.get(
      canonicalizeIdentifier(item.company.cin)
    );
    if (rec) {
      clusterKeyByCin.set(item.company.cin, rec.identityClusterKey);
    }
  }
  return annotateNearTwinCounts(results, clusterKeyByCin);
}

/**
 * In-memory CompanySearchAdapter backed by a CorpusFile.
 * Lazily loads `src/generated/companies.corpus.json` once when constructed
 * without an explicit corpus or loader.
 */
export class LocalSearchAdapter implements CompanySearchAdapter {
  private readonly loader: CorpusLoader;
  private indexPromise: Promise<SearchIndex> | null = null;

  constructor(corpusOrLoader?: CorpusFile | CorpusLoader) {
    if (typeof corpusOrLoader === "function") {
      this.loader = corpusOrLoader;
    } else if (corpusOrLoader !== undefined) {
      const provided = corpusOrLoader;
      this.loader = async () => provided;
      this.indexPromise = Promise.resolve(buildSearchIndex(provided));
    } else {
      this.loader = loadGeneratedCorpus;
    }
  }

  private getIndex(): Promise<SearchIndex> {
    if (this.indexPromise === null) {
      this.indexPromise = this.loader().then((corpus) =>
        buildSearchIndex(corpus)
      );
    }
    return this.indexPromise;
  }

  async search(input: SearchQueryInput): Promise<SearchResponse> {
    const startMs = nowMs();
    const index = await this.getIndex();
    const query = input.query ?? "";
    const parsedQuery = parseQuery(query);
    const appliedFilters = normalizeFilters(input.filters);
    const activeFilterCount = countActiveFilters(appliedFilters);
    const facetDefinitions = index.corpus.facets;

    if (parsedQuery.mode === "empty") {
      const isSymbolOnly = parsedQuery.sanitized.length > 0;

      // Truly empty query with active filters: browse the full corpus through
      // the active filter dimensions with deterministic STATUS_ORDER + CIN sort.
      if (!isSymbolOnly && activeFilterCount > 0) {
        const browseResults = buildBrowseResults(index);
        const facetCounts = computeFacetCounts(
          browseResults,
          appliedFilters,
          facetDefinitions
        );
        const filteredResults = applyNearTwinAnnotation(
          index,
          applyFilters(browseResults, appliedFilters)
        );
        const warnings = [...parsedQuery.warnings];
        if (browseResults.length > 0 && filteredResults.length === 0) {
          warnings.push({
            code: "zero_results_after_filters",
            message: `${browseResults.length} match${browseResults.length === 1 ? " was" : "es were"} excluded by the active filters.`,
          });
        }
        const recovery =
          filteredResults.length > 0
            ? {
                kind: "none" as const,
                message: "",
                unfilteredResultCount: browseResults.length,
                activeFilterCount,
                suggestions: [],
                canClearFilters: false,
              }
            : {
                kind: "filter_constrained" as const,
                message: `${browseResults.length} matching compan${browseResults.length === 1 ? "y is" : "ies are"} hidden by ${activeFilterCount} active filter${activeFilterCount === 1 ? "" : "s"}. Clear filters to view all matches.`,
                unfilteredResultCount: browseResults.length,
                activeFilterCount,
                suggestions: [],
                canClearFilters: true,
              };

        return {
          query,
          parsedQuery,
          results: paginateResults(filteredResults, input),
          totalCount: filteredResults.length,
          unfilteredTotalCount: browseResults.length,
          facetCounts,
          facetDefinitions,
          warnings,
          recovery,
          suggestions: recovery.suggestions,
          appliedFilters,
          executionTimeMs: Math.max(0, nowMs() - startMs),
        };
      }

      const recovery = buildRecoveryState({
        index,
        parsedQuery,
        filteredCount: 0,
        unfilteredCount: 0,
        activeFilterCount,
      });

      return {
        query,
        parsedQuery,
        results: [],
        totalCount: 0,
        unfilteredTotalCount: 0,
        facetCounts: isSymbolOnly
          ? computeFacetCounts([], appliedFilters, facetDefinitions)
          : facetCountsFromDefinitions(facetDefinitions),
        facetDefinitions,
        warnings: [...parsedQuery.warnings],
        recovery,
        suggestions: recovery.suggestions,
        appliedFilters,
        executionTimeMs: Math.max(0, nowMs() - startMs),
      };
    }

    const candidates = gatherCandidates(index, parsedQuery);
    const unfilteredResults = scoreAndRank(candidates, parsedQuery);
    const unfilteredTotalCount = unfilteredResults.length;

    const facetCounts = computeFacetCounts(
      unfilteredResults,
      appliedFilters,
      facetDefinitions
    );

    const filteredResults = applyNearTwinAnnotation(
      index,
      applyFilters(unfilteredResults, appliedFilters)
    );

    const warnings = [...parsedQuery.warnings];
    if (parsedQuery.isExactCinShape && unfilteredTotalCount === 0) {
      warnings.push({
        code: "no_exact_cin_match",
        message: `No entity found with exact identifier "${parsedQuery.normalizedCin}".`,
      });
    }
    if (unfilteredTotalCount > 0 && filteredResults.length === 0) {
      warnings.push({
        code: "zero_results_after_filters",
        message: `${unfilteredTotalCount} match${unfilteredTotalCount === 1 ? " was" : "es were"} excluded by the active filters.`,
      });
    }

    const recovery = buildRecoveryState({
      index,
      parsedQuery,
      filteredCount: filteredResults.length,
      unfilteredCount: unfilteredTotalCount,
      activeFilterCount,
    });

    const pagedResults = paginateResults(filteredResults, input);

    return {
      query,
      parsedQuery,
      results: pagedResults,
      totalCount: filteredResults.length,
      unfilteredTotalCount,
      facetCounts,
      facetDefinitions,
      warnings,
      recovery,
      suggestions: recovery.suggestions,
      appliedFilters,
      executionTimeMs: Math.max(0, nowMs() - startMs),
    };
  }

  async getFacets(): Promise<FacetDefinitions> {
    const index = await this.getIndex();
    return index.corpus.facets;
  }

  async getByCin(cin: string): Promise<CompanyDisplay | null> {
    const index = await this.getIndex();
    const canonical = canonicalizeIdentifier(cin);
    if (canonical.length === 0) {
      return null;
    }
    return index.recordsByCin.get(canonical)?.display ?? null;
  }

  async getCorpusStats(): Promise<{
    recordCount: number;
    schemaVersion: CorpusFile["schemaVersion"];
    generatedAt: string;
  }> {
    const index = await this.getIndex();
    return {
      recordCount: index.corpus.recordCount,
      schemaVersion: index.corpus.schemaVersion,
      generatedAt: index.corpus.generatedAt,
    };
  }
}

/**
 * Factory creating a LocalSearchAdapter over an explicit CorpusFile (ideal for
 * unit tests with synthetic LLPIN, "&", transliteration, or abbreviation data).
 */
export function createLocalSearchAdapter(
  corpus: CorpusFile
): CompanySearchAdapter {
  return new LocalSearchAdapter(corpus);
}
