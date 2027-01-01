import { RotateCcw, SlidersHorizontal } from "lucide-react";
import type {
  CompanyStatus,
  CompanyType,
  FacetCounts,
  FacetDefinitions,
  SearchFilters,
} from "../contracts/search";

const STATUS_DOT_CLASS: Record<CompanyStatus, string> = {
  Active: "bg-emerald-600",
  Dormant: "bg-amber-600",
  "Under Liquidation": "bg-red-600",
  Amalgamated: "bg-sky-600",
  "Strike Off": "bg-rose-600",
};

export function countActiveFilters(filters: SearchFilters): number {
  const hasYearRange =
    filters.incorporationYearMin !== undefined ||
    filters.incorporationYearMax !== undefined;

  return (
    filters.statuses.length +
    filters.states.length +
    filters.companyTypes.length +
    filters.listingStatuses.length +
    filters.entityKinds.length +
    (hasYearRange ? 1 : 0)
  );
}

export interface FilterFacetGroupsProps {
  facetDefinitions: FacetDefinitions;
  facetCounts: FacetCounts;
  filters: SearchFilters;
  onToggleStatus: (status: CompanyStatus) => void;
  onToggleState: (state: string) => void;
  onToggleCompanyType?: (companyType: CompanyType) => void;
  idPrefix: string;
  touchComfortable?: boolean;
}

export function FilterFacetGroups({
  facetDefinitions,
  facetCounts,
  filters,
  onToggleStatus,
  onToggleState,
  onToggleCompanyType,
  idPrefix,
  touchComfortable = false,
}: FilterFacetGroupsProps) {
  const rowHeightClass = touchComfortable ? "min-h-[44px]" : "min-h-[36px]";
  const showCompanyTypes =
    Boolean(onToggleCompanyType) && facetDefinitions.companyTypes.length > 1;

  return (
    <div className="space-y-6">
      {facetDefinitions.statuses.length > 0 && (
        <fieldset className="min-w-0">
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-600">
            Status
          </legend>
          <div className="space-y-0.5">
            {facetDefinitions.statuses.map((option) => {
              const checked = filters.statuses.includes(option.value);
              const count = facetCounts.statuses[option.value] ?? 0;
              const isMuted = count === 0 && !checked;
              const inputId = `${idPrefix}-status-${option.value
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")}`;

              return (
                <label
                  key={option.value}
                  htmlFor={inputId}
                  className={`flex ${rowHeightClass} w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-sm transition-colors hover:bg-slate-50 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#1D4ED8] has-[:focus-visible]:ring-offset-1 ${
                    checked ? "bg-blue-50/70" : ""
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <input
                      id={inputId}
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleStatus(option.value)}
                      className="h-4 w-4 shrink-0 cursor-pointer rounded border-slate-300 accent-[#1D4ED8] focus-visible:outline-none"
                    />
                    <span
                      aria-hidden="true"
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        STATUS_DOT_CLASS[option.value]
                      } ${isMuted ? "opacity-45" : ""}`}
                    />
                    <span
                      className={`truncate ${
                        checked
                          ? "font-medium text-slate-900"
                          : isMuted
                            ? "text-slate-500"
                            : "text-slate-700"
                      }`}
                    >
                      {option.label}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 text-xs tabular-nums ${
                      checked
                        ? "font-semibold text-[#1E3A5F]"
                        : isMuted
                          ? "text-slate-500"
                          : "font-medium text-slate-600"
                    }`}
                  >
                    {count.toLocaleString("en-IN")}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      {facetDefinitions.states.length > 0 && (
        <fieldset className="min-w-0 border-t border-slate-200 pt-5">
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-600">
            State / UT
          </legend>
          <div className="space-y-0.5">
            {facetDefinitions.states.map((option) => {
              const checked = filters.states.includes(option.value);
              const count = facetCounts.states[option.value] ?? 0;
              const isMuted = count === 0 && !checked;
              const inputId = `${idPrefix}-state-${option.value
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")}`;

              return (
                <label
                  key={option.value}
                  htmlFor={inputId}
                  className={`flex ${rowHeightClass} w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-sm transition-colors hover:bg-slate-50 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#1D4ED8] has-[:focus-visible]:ring-offset-1 ${
                    checked ? "bg-blue-50/70" : ""
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <input
                      id={inputId}
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleState(option.value)}
                      className="h-4 w-4 shrink-0 cursor-pointer rounded border-slate-300 accent-[#1D4ED8] focus-visible:outline-none"
                    />
                    <span
                      className={`truncate ${
                        checked
                          ? "font-medium text-slate-900"
                          : isMuted
                            ? "text-slate-500"
                            : "text-slate-700"
                      }`}
                    >
                      {option.label}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 text-xs tabular-nums ${
                      checked
                        ? "font-semibold text-[#1E3A5F]"
                        : isMuted
                          ? "text-slate-500"
                          : "font-medium text-slate-600"
                    }`}
                  >
                    {count.toLocaleString("en-IN")}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      {showCompanyTypes && onToggleCompanyType && (
        <fieldset className="min-w-0 border-t border-slate-200 pt-5">
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-600">
            Company Type
          </legend>
          <div className="space-y-0.5">
            {facetDefinitions.companyTypes.map((option) => {
              const checked = filters.companyTypes.includes(option.value);
              const count = facetCounts.companyTypes[option.value] ?? 0;
              const isMuted = count === 0 && !checked;
              const inputId = `${idPrefix}-type-${option.value
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")}`;

              return (
                <label
                  key={option.value}
                  htmlFor={inputId}
                  className={`flex ${rowHeightClass} w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-sm transition-colors hover:bg-slate-50 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#1D4ED8] has-[:focus-visible]:ring-offset-1 ${
                    checked ? "bg-blue-50/70" : ""
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <input
                      id={inputId}
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleCompanyType(option.value)}
                      className="h-4 w-4 shrink-0 cursor-pointer rounded border-slate-300 accent-[#1D4ED8] focus-visible:outline-none"
                    />
                    <span
                      className={`truncate ${
                        checked
                          ? "font-medium text-slate-900"
                          : isMuted
                            ? "text-slate-500"
                            : "text-slate-700"
                      }`}
                    >
                      {option.label}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 text-xs tabular-nums ${
                      checked
                        ? "font-semibold text-[#1E3A5F]"
                        : isMuted
                          ? "text-slate-500"
                          : "font-medium text-slate-600"
                    }`}
                  >
                    {count.toLocaleString("en-IN")}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}
    </div>
  );
}

export interface FilterRailProps {
  facetDefinitions: FacetDefinitions;
  facetCounts: FacetCounts;
  filters: SearchFilters;
  onToggleStatus: (status: CompanyStatus) => void;
  onToggleState: (state: string) => void;
  onToggleCompanyType?: (companyType: CompanyType) => void;
  onClearAll: () => void;
  isSearching?: boolean;
  className?: string;
}

export function FilterRail({
  facetDefinitions,
  facetCounts,
  filters,
  onToggleStatus,
  onToggleState,
  onToggleCompanyType,
  onClearAll,
  isSearching = false,
  className = "",
}: FilterRailProps) {
  const activeCount = countActiveFilters(filters);

  return (
    <aside
      aria-label="Company filters"
      aria-busy={isSearching || undefined}
      className={`sticky top-24 max-h-[calc(100vh-7rem)] w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xs ${className}`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3.5">
        <div className="flex min-w-0 items-center gap-2">
          <SlidersHorizontal
            className="h-4 w-4 shrink-0 text-[#1E3A5F]"
            aria-hidden="true"
          />
          <h2 className="text-sm font-semibold text-slate-900">Filters</h2>
          {activeCount > 0 && (
            <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#1E3A5F] px-1.5 text-xs font-semibold tabular-nums text-white">
              {activeCount}
              <span className="sr-only">
                {" "}
                active {activeCount === 1 ? "filter" : "filters"}
              </span>
            </span>
          )}
        </div>

        {activeCount > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex min-h-[32px] shrink-0 cursor-pointer items-center gap-1 rounded-md px-2 text-xs font-medium text-[#1D4ED8] transition-colors hover:bg-blue-50 hover:text-[#1E3A5F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-1"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Clear all
          </button>
        )}
      </div>

      <div className="p-4">
        <FilterFacetGroups
          facetDefinitions={facetDefinitions}
          facetCounts={facetCounts}
          filters={filters}
          onToggleStatus={onToggleStatus}
          onToggleState={onToggleState}
          onToggleCompanyType={onToggleCompanyType}
          idPrefix="rail"
        />
      </div>
    </aside>
  );
}
