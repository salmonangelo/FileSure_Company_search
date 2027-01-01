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
          className="inline-flex h-8 max-w-full cursor-pointer items-center gap-1.5 rounded-md border border-[rgba(17,24,39,0.12)] bg-white px-3 text-xs font-medium text-[#111827] shadow-[0_1px_2px_rgba(17,24,39,0.03)] transition-colors hover:border-[#1b365d]/40 hover:bg-[#eef2f7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b365d] focus-visible:ring-offset-1"
        >
          <span className="shrink-0 font-normal text-[#647084]">
            {pill.category}:
          </span>
          <span className="truncate font-medium text-[#111827]">
            {pill.valueLabel}
          </span>
          <X
            size={14}
            strokeWidth={1.5}
            className="shrink-0 text-[#647084]"
            aria-hidden="true"
          />
        </button>
      ))}

      {pills.length >= 2 && (
        <button
          type="button"
          onClick={onClearAll}
          className="inline-flex h-8 cursor-pointer items-center rounded-md px-2 text-xs font-medium text-[#1b365d] transition-colors hover:bg-[#eef2f7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b365d] focus-visible:ring-offset-1"
        >
          Clear all
        </button>
      )}
    </div>
  );
}
