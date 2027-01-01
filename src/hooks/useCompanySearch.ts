import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  CompanySearchAdapter,
  CompanyStatus,
  CompanyType,
  EntityKind,
  FacetCounts,
  FacetDefinitions,
  ListingStatus,
  SearchFilters,
  SearchResponse,
} from "../contracts/search";
import { createSearchAdapter } from "../search/index";

export const EMPTY_FILTERS: SearchFilters = {
  statuses: [],
  states: [],
  companyTypes: [],
  listingStatuses: [],
  entityKinds: [],
};

const EMPTY_FACET_DEFINITIONS: FacetDefinitions = {
  statuses: [],
  states: [],
  companyTypes: [],
  listingStatuses: [],
  entityKinds: [],
  incorporationYearRange: { min: 0, max: 0 },
};

const EMPTY_FACET_COUNTS: FacetCounts = {
  statuses: {
    Active: 0,
    Dormant: 0,
    "Under Liquidation": 0,
    Amalgamated: 0,
    "Strike Off": 0,
  },
  states: {},
  companyTypes: {
    "Private Limited": 0,
    "Public Limited": 0,
    "One Person Company": 0,
    "Section 8": 0,
    Government: 0,
    Producer: 0,
    Nidhi: 0,
    LLP: 0,
    Unknown: 0,
  },
  listingStatuses: {
    Listed: 0,
    Unlisted: 0,
    LLP: 0,
    Unknown: 0,
  },
  entityKinds: {
    company: 0,
    llp: 0,
  },
};

const SEARCH_DEBOUNCE_MS = 60;
const DEFAULT_RESULT_LIMIT = 50;

function toggleArrayValue<T extends string>(items: readonly T[], value: T): T[] {
  return items.includes(value)
    ? items.filter((item) => item !== value)
    : [...items, value];
}

function cloneFilters(filters: SearchFilters): SearchFilters {
  return {
    statuses: [...filters.statuses],
    states: [...filters.states],
    companyTypes: [...filters.companyTypes],
    listingStatuses: [...filters.listingStatuses],
    entityKinds: [...filters.entityKinds],
    ...(filters.incorporationYearMin !== undefined
      ? { incorporationYearMin: filters.incorporationYearMin }
      : {}),
    ...(filters.incorporationYearMax !== undefined
      ? { incorporationYearMax: filters.incorporationYearMax }
      : {}),
  };
}

export function countActiveSearchFilters(filters: SearchFilters): number {
  const yearActive =
    filters.incorporationYearMin !== undefined ||
    filters.incorporationYearMax !== undefined
      ? 1
      : 0;
  return (
    filters.statuses.length +
    filters.states.length +
    filters.companyTypes.length +
    filters.listingStatuses.length +
    filters.entityKinds.length +
    yearActive
  );
}

function buildErrorResponse(
  query: string,
  filters: SearchFilters,
  error: unknown,
  previous: SearchResponse | null
): SearchResponse {
  const message =
    error instanceof Error && error.message
      ? error.message
      : "Search encountered an unexpected error. Please try again.";

  return {
    query,
    parsedQuery: {
      raw: query,
      sanitized: query.trim(),
      mode: query.trim() ? "name" : "empty",
      truncated: false,
      wasTokenCapped: false,
      normalizedCin: "",
      isExactCinShape: false,
      isCinPrefixShape: false,
      entityKindHint: null,
      normalizedName: "",
      collapsedName: "",
      tokens: [],
      expandedTokens: [],
      strippedSuffixes: [],
      detectedStateCodes: [],
      trigrams: [],
      warnings: [],
    },
    results: [],
    totalCount: 0,
    unfilteredTotalCount: 0,
    facetCounts: previous?.facetCounts ?? EMPTY_FACET_COUNTS,
    facetDefinitions: previous?.facetDefinitions ?? EMPTY_FACET_DEFINITIONS,
    warnings: [],
    recovery: {
      kind: "error",
      message,
      unfilteredResultCount: 0,
      activeFilterCount: countActiveSearchFilters(filters),
      suggestions: [],
      canClearFilters: countActiveSearchFilters(filters) > 0,
    },
    suggestions: [],
    appliedFilters: cloneFilters(filters),
    executionTimeMs: 0,
  };
}

export interface UseCompanySearchOptions {
  adapter?: CompanySearchAdapter;
  limit?: number;
}

export interface UseCompanySearchResult {
  query: string;
  setQuery: (nextQuery: string) => void;
  submitSearch: () => void;
  filters: SearchFilters;
  setFilters: (nextFilters: SearchFilters) => void;
  toggleState: (state: string) => void;
  toggleStatus: (status: CompanyStatus) => void;
  toggleCompanyType: (companyType: CompanyType) => void;
  toggleListingStatus: (listingStatus: ListingStatus) => void;
  toggleEntityKind: (entityKind: EntityKind) => void;
  clearYearRange: () => void;
  clearFilters: () => void;
  clearAll: () => void;
  resetAndSearch: (nextQuery: string, nextFilters?: SearchFilters) => void;
  response: SearchResponse | null;
  corpusCount: number | undefined;
  activeFilterCount: number;
  isSearching: boolean;
}

export function useCompanySearch(
  options: UseCompanySearchOptions = {}
): UseCompanySearchResult {
  const { adapter: externalAdapter, limit = DEFAULT_RESULT_LIMIT } = options;

  const adapter = useMemo<CompanySearchAdapter>(
    () => externalAdapter ?? createSearchAdapter(),
    [externalAdapter]
  );

  const [query, setQueryState] = useState("");
  const [filters, setFiltersState] = useState<SearchFilters>(() =>
    cloneFilters(EMPTY_FILTERS)
  );
  const [response, setResponse] = useState<SearchResponse | null>(null);
  const [corpusCount, setCorpusCount] = useState<number | undefined>(undefined);
  const [isSearching, setIsSearching] = useState(false);

  const queryRef = useRef(query);
  const filtersRef = useRef(filters);
  const responseRef = useRef<SearchResponse | null>(null);
  const requestIdRef = useRef(0);
  const debounceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    responseRef.current = response;
  }, [response]);

  const cancelPendingTimer = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
  }, []);

  const executeSearch = useCallback(
    async (nextQuery: string, nextFilters: SearchFilters) => {
      const requestId = requestIdRef.current + 1;
      requestIdRef.current = requestId;
      setIsSearching(true);

      try {
        const result = await adapter.search({
          query: nextQuery,
          filters: nextFilters,
          limit,
          offset: 0,
        });
        if (requestId !== requestIdRef.current) return;
        responseRef.current = result;
        setResponse(result);
        setIsSearching(false);
      } catch (error) {
        if (requestId !== requestIdRef.current) return;
        const fallback = buildErrorResponse(
          nextQuery,
          nextFilters,
          error,
          responseRef.current
        );
        responseRef.current = fallback;
        setResponse(fallback);
        setIsSearching(false);
      }
    },
    [adapter, limit]
  );

  useEffect(() => {
    let active = true;
    adapter
      .getCorpusStats()
      .then((stats) => {
        if (active) {
          setCorpusCount(stats.recordCount);
        }
      })
      .catch(() => {
        // Non-fatal: header omits entity count pill when unavailable.
      });

    void executeSearch(queryRef.current, filtersRef.current);

    return () => {
      active = false;
      cancelPendingTimer();
      requestIdRef.current += 1;
    };
  }, [adapter, cancelPendingTimer, executeSearch]);

  const setQuery = useCallback(
    (nextQuery: string) => {
      queryRef.current = nextQuery;
      setQueryState(nextQuery);
      cancelPendingTimer();

      if (nextQuery.trim() === "") {
        void executeSearch(nextQuery, filtersRef.current);
        return;
      }

      debounceTimerRef.current = window.setTimeout(() => {
        debounceTimerRef.current = null;
        void executeSearch(queryRef.current, filtersRef.current);
      }, SEARCH_DEBOUNCE_MS);
    },
    [cancelPendingTimer, executeSearch]
  );

  const submitSearch = useCallback(() => {
    cancelPendingTimer();
    void executeSearch(queryRef.current, filtersRef.current);
  }, [cancelPendingTimer, executeSearch]);

  const setFilters = useCallback(
    (nextFilters: SearchFilters) => {
      const cloned = cloneFilters(nextFilters);
      filtersRef.current = cloned;
      setFiltersState(cloned);
      cancelPendingTimer();
      void executeSearch(queryRef.current, cloned);
    },
    [cancelPendingTimer, executeSearch]
  );

  const toggleStatus = useCallback(
    (status: CompanyStatus) => {
      setFilters({
        ...filtersRef.current,
        statuses: toggleArrayValue(filtersRef.current.statuses, status),
      });
    },
    [setFilters]
  );

  const toggleState = useCallback(
    (state: string) => {
      setFilters({
        ...filtersRef.current,
        states: toggleArrayValue(filtersRef.current.states, state),
      });
    },
    [setFilters]
  );

  const toggleCompanyType = useCallback(
    (companyType: CompanyType) => {
      setFilters({
        ...filtersRef.current,
        companyTypes: toggleArrayValue(
          filtersRef.current.companyTypes,
          companyType
        ),
      });
    },
    [setFilters]
  );

  const toggleListingStatus = useCallback(
    (listingStatus: ListingStatus) => {
      setFilters({
        ...filtersRef.current,
        listingStatuses: toggleArrayValue(
          filtersRef.current.listingStatuses,
          listingStatus
        ),
      });
    },
    [setFilters]
  );

  const toggleEntityKind = useCallback(
    (entityKind: EntityKind) => {
      setFilters({
        ...filtersRef.current,
        entityKinds: toggleArrayValue(
          filtersRef.current.entityKinds,
          entityKind
        ),
      });
    },
    [setFilters]
  );

  const clearYearRange = useCallback(() => {
    const next = cloneFilters(filtersRef.current);
    delete next.incorporationYearMin;
    delete next.incorporationYearMax;
    filtersRef.current = next;
    setFiltersState(next);
    cancelPendingTimer();
    void executeSearch(queryRef.current, next);
  }, [cancelPendingTimer, executeSearch]);

  const clearFilters = useCallback(() => {
    const next = cloneFilters(EMPTY_FILTERS);
    filtersRef.current = next;
    setFiltersState(next);
    cancelPendingTimer();
    void executeSearch(queryRef.current, next);
  }, [cancelPendingTimer, executeSearch]);

  const clearAll = useCallback(() => {
    queryRef.current = "";
    const nextFilters = cloneFilters(EMPTY_FILTERS);
    filtersRef.current = nextFilters;
    setQueryState("");
    setFiltersState(nextFilters);
    cancelPendingTimer();
    void executeSearch("", nextFilters);
  }, [cancelPendingTimer, executeSearch]);

  const resetAndSearch = useCallback(
    (nextQuery: string, nextFilters?: SearchFilters) => {
      const resolvedFilters = cloneFilters(nextFilters ?? EMPTY_FILTERS);
      queryRef.current = nextQuery;
      filtersRef.current = resolvedFilters;
      setQueryState(nextQuery);
      setFiltersState(resolvedFilters);
      cancelPendingTimer();
      void executeSearch(nextQuery, resolvedFilters);
    },
    [cancelPendingTimer, executeSearch]
  );

  const activeFilterCount = useMemo(
    () => countActiveSearchFilters(filters),
    [filters]
  );

  return {
    query,
    setQuery,
    submitSearch,
    filters,
    setFilters,
    toggleState,
    toggleStatus,
    toggleCompanyType,
    toggleListingStatus,
    toggleEntityKind,
    clearYearRange,
    clearFilters,
    clearAll,
    resetAndSearch,
    response,
    corpusCount,
    activeFilterCount,
    isSearching,
  };
}
