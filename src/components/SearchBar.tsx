import { useEffect, useRef } from "react";
import type { FormEvent, KeyboardEvent, RefObject } from "react";
import {
  AlertCircle,
  Info,
  Loader2,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type { QueryWarning } from "../contracts/search";

export interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onClear: () => void;
  warnings: readonly QueryWarning[];
  isSearching: boolean;
  activeFilterCount: number;
  isFilterOpen: boolean;
  onOpenFilters: () => void;
  filterButtonRef?: RefObject<HTMLButtonElement | null>;
  inputRef?: RefObject<HTMLInputElement | null>;
  containerRef?: RefObject<HTMLDivElement | null>;
}

const AMBER_WARNING_CODES = new Set<QueryWarning["code"]>([
  "query_truncated",
  "tokens_capped",
  "cin_prefix_too_short",
  "invalid_characters_removed",
  "suffix_only_query",
]);

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
    return true;
  }
  return target.isContentEditable;
}

export function SearchBar({
  value,
  onChange,
  onSubmit,
  onClear,
  warnings,
  isSearching,
  activeFilterCount,
  isFilterOpen,
  onOpenFilters,
  filterButtonRef,
  inputRef: externalInputRef,
  containerRef,
}: SearchBarProps) {
  const internalInputRef = useRef<HTMLInputElement | null>(null);
  const resolvedInputRef = externalInputRef ?? internalInputRef;

  useEffect(() => {
    const handleGlobalKeyDown = (event: globalThis.KeyboardEvent) => {
      if (isFilterOpen) return;
      if (
        event.key === "/" &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !isEditableElement(event.target)
      ) {
        event.preventDefault();
        resolvedInputRef.current?.focus();
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => {
      window.removeEventListener("keydown", handleGlobalKeyDown);
    };
  }, [isFilterOpen, resolvedInputRef]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit();
  };

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape" && !isFilterOpen && value.length > 0) {
      event.preventDefault();
      onClear();
    }
  };

  const visibleWarnings = warnings.filter(
    (warning) => warning.code !== "zero_results_after_filters"
  );

  return (
    <div
      ref={containerRef}
      className="sticky top-0 z-20 border-b border-[rgba(17,24,39,0.08)] bg-white shadow-[0_1px_2px_rgba(17,24,39,0.04)]"
    >
      <div className="mx-auto max-w-[1440px] px-4 py-3 sm:px-6 lg:px-8">
        <form
          role="search"
          aria-label="Search Indian companies"
          onSubmit={handleSubmit}
          className="flex items-stretch gap-2"
        >
          <div className="relative flex min-w-0 flex-1 items-center">
            <span className="pointer-events-none absolute left-4 flex items-center text-[#647084]">
              {isSearching ? (
                <Loader2
                  size={16}
                  strokeWidth={1.5}
                  className="animate-spin text-[#1b365d]"
                  aria-hidden="true"
                />
              ) : (
                <Search size={16} strokeWidth={1.5} aria-hidden="true" />
              )}
            </span>

            <input
              ref={resolvedInputRef}
              id="company-search-input"
              type="search"
              value={value}
              onChange={(event) => onChange(event.target.value)}
              onKeyDown={handleInputKeyDown}
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              aria-label="Search by company name, former name, CIN, or LLPIN"
              aria-describedby="company-search-helper"
              placeholder="Name, former name, CIN, or LLPIN"
              className="h-12 w-full min-w-0 rounded-lg border border-[rgba(17,24,39,0.14)] bg-white pl-10 pr-12 text-sm text-[#111827] placeholder:text-[#647084] transition-colors hover:border-[rgba(17,24,39,0.24)] focus:border-[#1b365d] focus:outline-none focus:ring-2 focus:ring-[#1b365d]/15 sm:pr-14"
            />

            {value.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  onClear();
                  resolvedInputRef.current?.focus();
                }}
                aria-label="Clear search query"
                className="absolute right-2 flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-[#647084] transition-colors hover:bg-[#eceff2] hover:text-[#111827] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1b365d]"
              >
                <X size={16} strokeWidth={1.5} aria-hidden="true" />
              </button>
            ) : (
              <kbd
                aria-hidden="true"
                title="Press / to focus search"
                className="pointer-events-none absolute right-3 hidden h-6 min-w-6 select-none items-center justify-center rounded border border-[rgba(17,24,39,0.12)] bg-[#f4f5f7] px-1.5 font-mono text-xs font-normal text-[#647084] sm:inline-flex"
              >
                /
              </kbd>
            )}
          </div>

          <button
            ref={filterButtonRef}
            type="button"
            onClick={onOpenFilters}
            aria-haspopup="dialog"
            aria-expanded={isFilterOpen}
            aria-label={
              activeFilterCount > 0
                ? `Open filters (${activeFilterCount} active)`
                : "Open filters"
            }
            className="inline-flex h-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border border-[rgba(17,24,39,0.14)] bg-white px-4 text-sm font-medium text-[#111827] transition-colors hover:bg-[#eceff2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b365d] lg:hidden"
          >
            <SlidersHorizontal size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>Filter</span>
            {activeFilterCount > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded bg-[#1b365d] px-1 font-mono text-xs font-medium tabular-nums text-white">
                {activeFilterCount}
              </span>
            )}
          </button>
        </form>

        <p
          id="company-search-helper"
          className="mt-2 text-xs text-[#647084]"
        >
          Search by company name, former name, CIN, or LLPIN.
        </p>

        {visibleWarnings.length > 0 && (
          <div
            role="status"
            aria-live="polite"
            className="mt-3 flex flex-col gap-2"
          >
            {visibleWarnings.map((warning, idx) => {
              const isAmber = AMBER_WARNING_CODES.has(warning.code);
              return (
                <div
                  key={`${warning.code}-${idx}`}
                  className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs leading-4 ${
                    isAmber
                      ? "border-amber-200/80 bg-amber-50/70 text-amber-900"
                      : "border-[rgba(17,24,39,0.08)] bg-[#f4f5f7] text-[#4b5565]"
                  }`}
                >
                  {isAmber ? (
                    <AlertCircle
                      size={16}
                      strokeWidth={1.5}
                      className="shrink-0 text-amber-700"
                      aria-hidden="true"
                    />
                  ) : (
                    <Info
                      size={16}
                      strokeWidth={1.5}
                      className="shrink-0 text-[#647084]"
                      aria-hidden="true"
                    />
                  )}
                  <span className="min-w-0 break-words leading-4">{warning.message}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
