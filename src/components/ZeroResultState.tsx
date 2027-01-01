import {
  AlertCircle,
  ArrowRight,
  SearchX,
  SlidersHorizontal,
} from "lucide-react";
import type { QueryWarning, RecoveryState } from "../contracts/search";

const MAX_DISPLAY_QUERY_CHARS = 160;

function formatDisplayQuery(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length <= MAX_DISPLAY_QUERY_CHARS) {
    return trimmed;
  }
  return `${trimmed.slice(0, MAX_DISPLAY_QUERY_CHARS).trimEnd()}…`;
}

export interface ZeroResultStateProps {
  recovery: RecoveryState;
  query: string;
  warnings: QueryWarning[];
  onClearFilters: () => void;
  onSelectSuggestion: (q: string) => void;
  onClearQuery: () => void;
  className?: string;
}

export function ZeroResultState({
  recovery,
  query,
  warnings,
  onClearFilters,
  onSelectSuggestion,
  onClearQuery,
  className = "",
}: ZeroResultStateProps) {
  if (recovery.kind === "none" || recovery.kind === "empty_query") {
    return null;
  }

  const displayQuery = formatDisplayQuery(query);
  const hasQuery = displayQuery.length > 0;
  const hasActiveFilters =
    recovery.canClearFilters || recovery.activeFilterCount > 0;

  if (recovery.kind === "error") {
    return (
      <section
        role="alert"
        aria-live="assertive"
        className={`rounded-xl border border-red-200 bg-red-50/70 p-6 sm:p-8 ${className}`}
      >
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-start">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-700">
            <AlertCircle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1 space-y-3">
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-red-900">
                Search could not be completed
              </h2>
              <p className="break-words text-sm leading-relaxed text-red-800">
                {recovery.message ||
                  "An unexpected issue interrupted this search. Please try again or clear your search."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {hasQuery && (
                <button
                  type="button"
                  onClick={onClearQuery}
                  className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-lg bg-[#1E3A5F] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#172E4C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2"
                >
                  Clear search
                </button>
              )}
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={onClearFilters}
                  className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-lg border border-red-300 bg-white px-4 text-sm font-medium text-red-900 transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2"
                >
                  Clear filters
                </button>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (recovery.kind === "filter_constrained") {
    const matchCount = recovery.unfilteredResultCount;
    const matchNoun = matchCount === 1 ? "match" : "matches";
    const filterCount = recovery.activeFilterCount;
    const filterNoun = filterCount === 1 ? "filter" : "filters";

    return (
      <section
        role="status"
        aria-live="polite"
        className={`rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 ${className}`}
      >
        <div className="mx-auto flex max-w-xl flex-col items-center text-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-[#1D4ED8]">
            <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
          </div>

          <h2 className="text-lg font-semibold text-slate-900">
            <span className="tabular-nums">
              {matchCount.toLocaleString("en-IN")}
            </span>{" "}
            {matchNoun} found, but hidden by your filters
          </h2>

          <div className="mt-2 max-w-md space-y-1 text-sm leading-relaxed text-slate-600">
            {filterCount > 0 ? (
              <>
                <p>
                  Your {filterCount} active {filterNoun} excluded all results
                  {hasQuery ? " for:" : "."}
                </p>
                {hasQuery && (
                  <p className="line-clamp-2 break-words font-medium text-slate-900 [overflow-wrap:anywhere]">
                    &ldquo;{displayQuery}&rdquo;
                  </p>
                )}
              </>
            ) : (
              <p>
                {recovery.message ||
                  "Remove active filters to view all matching companies."}
              </p>
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onClearFilters}
              className="inline-flex min-h-[42px] cursor-pointer items-center justify-center rounded-lg bg-[#1E3A5F] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#172E4C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2"
            >
              Show all matches
            </button>

            {hasQuery && (
              <button
                type="button"
                onClick={onClearQuery}
                className="inline-flex min-h-[42px] cursor-pointer items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2"
              >
                Clear search
              </button>
            )}
          </div>
        </div>
      </section>
    );
  }

  const warningCodes = new Set(warnings.map((warning) => warning.code));
  const hasSuggestions = recovery.suggestions.length > 0;

  return (
    <section
      role="status"
      aria-live="polite"
      className={`rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 ${className}`}
    >
      <div className="mx-auto max-w-xl">
        <div className="flex flex-col items-center text-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-600">
            <SearchX className="h-5 w-5" aria-hidden="true" />
          </div>

          <h2 className="text-lg font-semibold text-slate-900">
            No matching companies found
          </h2>

          <div className="mt-2 w-full max-w-full space-y-1 text-sm leading-relaxed text-slate-600">
            {hasQuery ? (
              <>
                <p>We could not find any company matching:</p>
                <p className="line-clamp-3 break-words font-medium text-slate-900 [overflow-wrap:anywhere]">
                  &ldquo;{displayQuery}&rdquo;
                </p>
              </>
            ) : (
              <p>
                {recovery.message ||
                  "Try searching by a company name, former name, CIN, or LLPIN."}
              </p>
            )}
          </div>
        </div>

        {hasSuggestions && (
          <div className="mt-6 rounded-lg border border-blue-100 bg-blue-50/50 p-4">
            <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[#1E3A5F]">
              Did you mean…
            </h3>
            <ul className="space-y-2">
              {recovery.suggestions.map((suggestion, index) => (
                <li
                  key={`${suggestion.companyCin ?? suggestion.query}-${index}`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectSuggestion(suggestion.query)}
                    className="flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-left transition-colors hover:border-[#1D4ED8]/60 hover:bg-blue-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-1"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block break-words text-sm font-semibold text-[#1D4ED8] [overflow-wrap:anywhere]">
                        {suggestion.label}
                      </span>
                      {(suggestion.reason || suggestion.companyCin) && (
                        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600">
                          {suggestion.reason && <span>{suggestion.reason}</span>}
                          {suggestion.companyCin && (
                            <span className="font-mono text-[11px] tabular-nums text-slate-500">
                              {suggestion.companyCin}
                            </span>
                          )}
                        </span>
                      )}
                    </span>
                    <ArrowRight
                      className="h-4 w-4 shrink-0 text-[#1D4ED8]"
                      aria-hidden="true"
                    />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-6 border-t border-slate-200 pt-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
            Search tips
          </h3>
          <ul className="mt-2.5 space-y-1.5 text-sm text-slate-600">
            <li className="flex items-start gap-2">
              <span
                aria-hidden="true"
                className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400"
              />
              <span>
                Use fewer words or drop legal suffixes such as{" "}
                <span className="font-medium text-slate-800">Pvt Ltd</span>.
                {warningCodes.has("suffix_only_query")
                  ? " Add a distinctive company name word."
                  : ""}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span
                aria-hidden="true"
                className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400"
              />
              <span>
                Check identifier length: a CIN is{" "}
                <span className="font-mono text-xs font-medium text-slate-800">
                  21 characters
                </span>
                ; an LLPIN is{" "}
                <span className="font-mono text-xs font-medium text-slate-800">
                  AAA-NNNN
                </span>
                .
                {warningCodes.has("cin_prefix_too_short")
                  ? " Enter at least 3 characters for a CIN prefix."
                  : ""}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span
                aria-hidden="true"
                className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400"
              />
              <span>Try a former name if the company was renamed.</span>
            </li>
            <li className="flex items-start gap-2">
              <span
                aria-hidden="true"
                className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400"
              />
              <span>
                Check spelling or search a shorter distinctive prefix.
              </span>
            </li>
          </ul>
        </div>

        {(hasQuery || hasActiveFilters) && (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {hasQuery && (
              <button
                type="button"
                onClick={onClearQuery}
                className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-lg bg-[#1E3A5F] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#172E4C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2"
              >
                Clear search
              </button>
            )}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={onClearFilters}
                className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2"
              >
                Clear filters
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
