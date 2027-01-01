import { X } from "lucide-react";
import type {
  CompanyStatus,
  CompanyType,
  EntityKind,
  FacetDefinitions,
  FacetOption,
  ListingStatus,
  SearchFilters,
} from "../contracts/search";

interface FilterPillItem {
  key: string;
  category: string;
  valueLabel: string;
  onRemove: () => void;
}

function resolveLabel<T extends string>(
  value: T,
  options?: FacetOption<T>[]
): string {
  const match = options?.find((option) => option.value === value);
  return match ? match.label : value;
}

function formatYearRange(min?: number, max?: number): string {
  if (min !== undefined && max !== undefined) {
    return min === max ? String(min) : `${min}–${max}`;
  }
  if (min !== undefined) {
    return `${min} onwards`;
  }
  return `Up to ${max}`;
}

export interface ActiveFilterPillsProps {
  filters: SearchFilters;
  facetDefinitions?: FacetDefinitions;
  onRemoveStatus: (status: CompanyStatus) => void;
  onRemoveState: (state: string) => void;
  onRemoveCompanyType?: (companyType: CompanyType) => void;
  onRemoveListingStatus?: (listingStatus: ListingStatus) => void;
  onRemoveEntityKind?: (entityKind: EntityKind) => void;
  onRemoveYearRange?: () => void;
  onClearAll: () => void;
  className?: string;
}

export function ActiveFilterPills({
  filters,
  facetDefinitions,
  onRemoveStatus,
  onRemoveState,
  onRemoveCompanyType,
  onRemoveListingStatus,
  onRemoveEntityKind,
  onRemoveYearRange,
  onClearAll,
  className = "",
}: ActiveFilterPillsProps) {
  const pills: FilterPillItem[] = [];

  for (const status of filters.statuses) {
    const label = resolveLabel(status, facetDefinitions?.statuses);
    pills.push({
      key: `status-${status}`,
      category: "Status",
      valueLabel: label,
      onRemove: () => onRemoveStatus(status),
    });
  }

  for (const state of filters.states) {
    const label = resolveLabel(state, facetDefinitions?.states);
    pills.push({
      key: `state-${state}`,
      category: "State",
      valueLabel: label,
      onRemove: () => onRemoveState(state),
    });
  }

  if (onRemoveCompanyType) {
    for (const companyType of filters.companyTypes) {
      const label = resolveLabel(companyType, facetDefinitions?.companyTypes);
      pills.push({
        key: `type-${companyType}`,
        category: "Type",
        valueLabel: label,
        onRemove: () => onRemoveCompanyType(companyType),
      });
    }
  }

  if (onRemoveListingStatus) {
    for (const listingStatus of filters.listingStatuses) {
      const label = resolveLabel(
        listingStatus,
        facetDefinitions?.listingStatuses
      );
      pills.push({
        key: `listing-${listingStatus}`,
        category: "Listing",
        valueLabel: label,
        onRemove: () => onRemoveListingStatus(listingStatus),
      });
    }
  }

  if (onRemoveEntityKind) {
    for (const entityKind of filters.entityKinds) {
      const label = resolveLabel(entityKind, facetDefinitions?.entityKinds);
      pills.push({
        key: `kind-${entityKind}`,
        category: "Entity",
        valueLabel: label,
        onRemove: () => onRemoveEntityKind(entityKind),
      });
    }
  }

  if (
    onRemoveYearRange &&
    (filters.incorporationYearMin !== undefined ||
      filters.incorporationYearMax !== undefined)
  ) {
    const rangeLabel = formatYearRange(
      filters.incorporationYearMin,
      filters.incorporationYearMax
    );
    pills.push({
      key: "year-range",
      category: "Incorporated",
      valueLabel: rangeLabel,
      onRemove: onRemoveYearRange,
    });
  }

  if (pills.length === 0) return null;

  return (
    <div
      role="region"
      aria-label="Active filters"
      className={`flex flex-wrap items-center gap-2 ${className}`}
    >
      {pills.map((pill) => (
        <button
          key={pill.key}
          type="button"
          onClick={pill.onRemove}
          aria-label={`Remove filter: ${pill.valueLabel}`}
          className="inline-flex min-h-[32px] max-w-full cursor-pointer items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-800 shadow-2xs transition-colors hover:border-[#1D4ED8]/60 hover:bg-blue-50/70 hover:text-[#1E3A5F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-1"
        >
          <span className="shrink-0 text-slate-500">{pill.category}:</span>
          <span className="truncate font-semibold text-slate-900">
            {pill.valueLabel}
          </span>
          <X
            className="h-3.5 w-3.5 shrink-0 text-slate-500"
            aria-hidden="true"
          />
        </button>
      ))}

      {pills.length >= 2 && (
        <button
          type="button"
          onClick={onClearAll}
          className="inline-flex min-h-[32px] cursor-pointer items-center rounded-md px-2 text-xs font-semibold text-[#1D4ED8] transition-colors hover:bg-blue-50 hover:text-[#1E3A5F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-1"
        >
          Clear all
        </button>
      )}
    </div>
  );
}
