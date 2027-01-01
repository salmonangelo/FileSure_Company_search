import type {
  CompanyDisplay,
  CompanyStatus,
  CompanyType,
  EntityKind,
  FacetCounts,
  FacetDefinitions,
  ListingStatus,
  SearchFilters,
  SearchResult,
} from "../contracts/search";

export type FacetDimension =
  | "statuses"
  | "states"
  | "companyTypes"
  | "listingStatuses"
  | "entityKinds"
  | "incorporationYear";

const ALL_STATUSES: readonly CompanyStatus[] = [
  "Active",
  "Dormant",
  "Under Liquidation",
  "Amalgamated",
  "Strike Off",
];

const ALL_COMPANY_TYPES: readonly CompanyType[] = [
  "Private Limited",
  "Public Limited",
  "One Person Company",
  "Section 8",
  "Government",
  "Producer",
  "Nidhi",
  "LLP",
  "Unknown",
];

const ALL_LISTING_STATUSES: readonly ListingStatus[] = [
  "Listed",
  "Unlisted",
  "LLP",
  "Unknown",
];

const ALL_ENTITY_KINDS: readonly EntityKind[] = ["company", "llp"];

export function createEmptyFilters(): SearchFilters {
  return {
    statuses: [],
    states: [],
    companyTypes: [],
    listingStatuses: [],
    entityKinds: [],
  };
}

function uniqueSorted<T extends string>(values?: readonly T[]): T[] {
  if (!values || values.length === 0) {
    return [];
  }
  return [...new Set(values)].sort();
}

function normalizeYearBound(value: number | undefined): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return undefined;
  }
  return Math.trunc(value);
}

/**
 * Returns a clean, immutable copy of partial SearchFilters with deduplicated
 * facet selections and validated incorporation year bounds.
 */
export function normalizeFilters(
  filters?: Partial<SearchFilters>
): SearchFilters {
  const minYear = normalizeYearBound(filters?.incorporationYearMin);
  const maxYear = normalizeYearBound(filters?.incorporationYearMax);

  const normalized: SearchFilters = {
    statuses: uniqueSorted(filters?.statuses),
    states: uniqueSorted(filters?.states),
    companyTypes: uniqueSorted(filters?.companyTypes),
    listingStatuses: uniqueSorted(filters?.listingStatuses),
    entityKinds: uniqueSorted(filters?.entityKinds),
  };

  if (minYear !== undefined) {
    normalized.incorporationYearMin = minYear;
  }
  if (maxYear !== undefined) {
    normalized.incorporationYearMax = maxYear;
  }

  return normalized;
}

/**
 * Counts active filter selections across all dimensions.
 */
export function countActiveFilters(filters: SearchFilters): number {
  let count =
    filters.statuses.length +
    filters.states.length +
    filters.companyTypes.length +
    filters.listingStatuses.length +
    filters.entityKinds.length;

  if (filters.incorporationYearMin !== undefined) {
    count += 1;
  }
  if (filters.incorporationYearMax !== undefined) {
    count += 1;
  }
  return count;
}

/**
 * Checks whether a company satisfies all active filters except an optional
 * omitted dimension (used for disjunctive facet counting).
 */
export function matchesFilters(
  company: CompanyDisplay,
  filters: SearchFilters,
  omitDimension?: FacetDimension
): boolean {
  if (
    omitDimension !== "statuses" &&
    filters.statuses.length > 0 &&
    !filters.statuses.includes(company.status)
  ) {
    return false;
  }
  if (
    omitDimension !== "states" &&
    filters.states.length > 0 &&
    !filters.states.includes(company.state)
  ) {
    return false;
  }
  if (
    omitDimension !== "companyTypes" &&
    filters.companyTypes.length > 0 &&
    !filters.companyTypes.includes(company.companyType)
  ) {
    return false;
  }
  if (
    omitDimension !== "listingStatuses" &&
    filters.listingStatuses.length > 0 &&
    !filters.listingStatuses.includes(company.listingStatus)
  ) {
    return false;
  }
  if (
    omitDimension !== "entityKinds" &&
    filters.entityKinds.length > 0 &&
    !filters.entityKinds.includes(company.entityKind)
  ) {
    return false;
  }
  if (omitDimension !== "incorporationYear") {
    if (
      filters.incorporationYearMin !== undefined &&
      company.incorporatedYear < filters.incorporationYearMin
    ) {
      return false;
    }
    if (
      filters.incorporationYearMax !== undefined &&
      company.incorporatedYear > filters.incorporationYearMax
    ) {
      return false;
    }
  }
  return true;
}

/**
 * Filters ranked search results while preserving their exact ranking order.
 */
export function applyFilters(
  results: readonly SearchResult[],
  filters: SearchFilters
): SearchResult[] {
  if (countActiveFilters(filters) === 0) {
    return [...results];
  }
  return results.filter((item) => matchesFilters(item.company, filters));
}

function createZeroCounts(definitions: FacetDefinitions): FacetCounts {
  const statuses = {} as Record<CompanyStatus, number>;
  for (const status of ALL_STATUSES) {
    statuses[status] = 0;
  }

  const states: Record<string, number> = {};
  for (const opt of definitions.states) {
    states[opt.value] = 0;
  }

  const companyTypes = {} as Record<CompanyType, number>;
  for (const type of ALL_COMPANY_TYPES) {
    companyTypes[type] = 0;
  }

  const listingStatuses = {} as Record<ListingStatus, number>;
  for (const listing of ALL_LISTING_STATUSES) {
    listingStatuses[listing] = 0;
  }

  const entityKinds = {} as Record<EntityKind, number>;
  for (const kind of ALL_ENTITY_KINDS) {
    entityKinds[kind] = 0;
  }

  return {
    statuses,
    states,
    companyTypes,
    listingStatuses,
    entityKinds,
  };
}

/**
 * Builds FacetCounts populated from corpus-level FacetDefinitions option counts
 * (used when the search query is empty and no filters are active).
 */
export function facetCountsFromDefinitions(
  definitions: FacetDefinitions
): FacetCounts {
  const counts = createZeroCounts(definitions);
  for (const opt of definitions.statuses) {
    counts.statuses[opt.value] = opt.count;
  }
  for (const opt of definitions.states) {
    counts.states[opt.value] = opt.count;
  }
  for (const opt of definitions.companyTypes) {
    counts.companyTypes[opt.value] = opt.count;
  }
  for (const opt of definitions.listingStatuses) {
    counts.listingStatuses[opt.value] = opt.count;
  }
  for (const opt of definitions.entityKinds) {
    counts.entityKinds[opt.value] = opt.count;
  }
  return counts;
}

/**
 * Computes disjunctive facet counts: each dimension counts results matching
 * all OTHER active filter dimensions so users can see where matches exist.
 */
export function computeFacetCounts(
  results: readonly SearchResult[],
  filters: SearchFilters,
  definitions: FacetDefinitions
): FacetCounts {
  const counts = createZeroCounts(definitions);

  for (const item of results) {
    const company = item.company;

    if (matchesFilters(company, filters, "statuses")) {
      counts.statuses[company.status] =
        (counts.statuses[company.status] ?? 0) + 1;
    }
    if (matchesFilters(company, filters, "states")) {
      counts.states[company.state] = (counts.states[company.state] ?? 0) + 1;
    }
    if (matchesFilters(company, filters, "companyTypes")) {
      counts.companyTypes[company.companyType] =
        (counts.companyTypes[company.companyType] ?? 0) + 1;
    }
    if (matchesFilters(company, filters, "listingStatuses")) {
      counts.listingStatuses[company.listingStatus] =
        (counts.listingStatuses[company.listingStatus] ?? 0) + 1;
    }
    if (matchesFilters(company, filters, "entityKinds")) {
      counts.entityKinds[company.entityKind] =
        (counts.entityKinds[company.entityKind] ?? 0) + 1;
    }
  }

  return counts;
}
