export type EntityKind = "company" | "llp";

export type CompanyStatus =
  | "Active"
  | "Dormant"
  | "Under Liquidation"
  | "Amalgamated"
  | "Strike Off";

export type CompanyType =
  | "Private Limited"
  | "Public Limited"
  | "One Person Company"
  | "Section 8"
  | "Government"
  | "Producer"
  | "Nidhi"
  | "LLP"
  | "Unknown";

export type ListingStatus = "Listed" | "Unlisted" | "LLP" | "Unknown";

export type MatchReason = {
  matchType:
    | "cin_exact"
    | "cin_prefix"
    | "name_exact"
    | "former_name_exact"
    | "all_tokens"
    | "prefix_match"
    | "typo_rescue"
    | "synonym_match";
  matchedField: "cin" | "llpin" | "currentName" | "formerName";
  matchedText: string;
  querySpan?: [number, number];
  resultSpan?: [number, number];
  editDistance?: number;
};

export type HighlightSpan = [number, number];

export interface Ratio {
  num: number;
  den: number;
}

export interface CompanyDisplay {
  cin: string;
  entityKind: EntityKind;
  name: string;
  formerNames: string[];
  state: string;
  stateCode: string;
  incorporated: string;
  incorporatedYear: number;
  status: CompanyStatus;
  paidUpCapitalInr: number;
  companyType: CompanyType;
  listingStatus: ListingStatus;
  nicCode: string;
  rocCode: string;
  registrationNumber: string;
}

export interface TokenSpan {
  token: string;
  start: number;
  end: number;
}

export interface IndexedNameEntry {
  raw: string;
  normalized: string;
  collapsed: string;
  tokens: string[];
  tokenSpans: TokenSpan[];
  skeletonTokens: string[];
  trigrams: string[];
}

export interface CompanyRecord {
  id: number;
  display: CompanyDisplay;
  normalizedCin: string;
  currentName: IndexedNameEntry;
  formerNamesIndexed: IndexedNameEntry[];
  identityClusterKey: string;
}

export interface FacetOption<T extends string = string> {
  value: T;
  label: string;
  count: number;
}

export interface FacetDefinitions {
  statuses: FacetOption<CompanyStatus>[];
  states: FacetOption<string>[];
  companyTypes: FacetOption<CompanyType>[];
  listingStatuses: FacetOption<ListingStatus>[];
  entityKinds: FacetOption<EntityKind>[];
  incorporationYearRange: {
    min: number;
    max: number;
  };
}

export interface FacetCounts {
  statuses: Record<CompanyStatus, number>;
  states: Record<string, number>;
  companyTypes: Record<CompanyType, number>;
  listingStatuses: Record<ListingStatus, number>;
  entityKinds: Record<EntityKind, number>;
}

export interface CorpusFile {
  schemaVersion: "1.0.0";
  generatedAt: string;
  sourceChecksum: string;
  recordCount: number;
  facets: FacetDefinitions;
  records: CompanyRecord[];
  trigramIndex: Record<string, number[]>;
  cinPrefixIndex: Record<string, number[]>;
  exactNameIndex: Record<string, number[]>;
  exactFormerNameIndex: Record<string, number[]>;
}

export type RankingTier = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export type QueryMode = "empty" | "identifier" | "name" | "mixed";

export type QueryWarningCode =
  | "query_truncated"
  | "tokens_capped"
  | "cin_prefix_too_short"
  | "no_exact_cin_match"
  | "zero_results_after_filters"
  | "invalid_characters_removed"
  | "suffix_only_query";

export interface QueryWarning {
  code: QueryWarningCode;
  message: string;
}

export interface ParsedQuery {
  raw: string;
  sanitized: string;
  mode: QueryMode;
  truncated: boolean;
  wasTokenCapped: boolean;
  normalizedCin: string;
  isExactCinShape: boolean;
  isCinPrefixShape: boolean;
  entityKindHint: EntityKind | null;
  normalizedName: string;
  collapsedName: string;
  tokens: string[];
  expandedTokens: string[][];
  strippedSuffixes: string[];
  detectedStateCodes: string[];
  trigrams: string[];
  warnings: QueryWarning[];
}

export interface SearchResult {
  company: CompanyDisplay;
  tier: RankingTier;
  reason: MatchReason;
  explanation: string;
  highlightSpans: HighlightSpan[];
  formerHighlightSpans?: HighlightSpan[];
  matchedFormerIndex?: number;
  nearTwinCount: number;
  coverage: Ratio;
  editRatio: Ratio;
  stateMatch: boolean;
}

export interface SearchFilters {
  statuses: CompanyStatus[];
  states: string[];
  companyTypes: CompanyType[];
  listingStatuses: ListingStatus[];
  entityKinds: EntityKind[];
  incorporationYearMin?: number;
  incorporationYearMax?: number;
}

export interface SearchSuggestion {
  label: string;
  query: string;
  reason: string;
  companyCin?: string;
  tier?: RankingTier;
}

export interface RecoveryState {
  kind:
    | "none"
    | "empty_query"
    | "filter_constrained"
    | "no_matches"
    | "did_you_mean"
    | "error";
  message: string;
  unfilteredResultCount: number;
  activeFilterCount: number;
  suggestions: SearchSuggestion[];
  canClearFilters: boolean;
}

export interface SearchQueryInput {
  query: string;
  filters?: Partial<SearchFilters>;
  limit?: number;
  offset?: number;
}

export interface SearchResponse {
  query: string;
  parsedQuery: ParsedQuery;
  results: SearchResult[];
  totalCount: number;
  unfilteredTotalCount: number;
  facetCounts: FacetCounts;
  facetDefinitions: FacetDefinitions;
  warnings: QueryWarning[];
  recovery: RecoveryState;
  suggestions: SearchSuggestion[];
  appliedFilters: SearchFilters;
  executionTimeMs: number;
}

export interface CompanySearchAdapter {
  search(input: SearchQueryInput): Promise<SearchResponse>;
  getFacets(): Promise<FacetDefinitions>;
  getByCin(cin: string): Promise<CompanyDisplay | null>;
  getCorpusStats(): Promise<{
    recordCount: number;
    schemaVersion: CorpusFile["schemaVersion"];
    generatedAt: string;
  }>;
}
