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
      className="sticky top-0 z-20 border-b border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
    >
      <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6 lg:px-8">
        <form
          role="search"
          aria-label="Search Indian companies"
          onSubmit={handleSubmit}
          className="flex items-stretch gap-2"
        >
          <div className="relative flex min-w-0 flex-1 items-center">
            <span className="pointer-events-none absolute left-3.5 flex items-center text-slate-500">
              {isSearching ? (
                <Loader2
                  size={18}
                  strokeWidth={2}
                  className="animate-spin text-blue-700"
                  aria-hidden="true"
                />
              ) : (
                <Search size={18} strokeWidth={2} aria-hidden="true" />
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
              placeholder="Search company name, former name, CIN, or LLPIN..."
              className="h-12 w-full min-w-0 rounded-xl border border-slate-300 bg-white pl-10 pr-12 text-[15px] text-slate-950 placeholder:text-slate-500 transition-colors hover:border-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20 sm:pr-14"
            />

            {value.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  onClear();
                  resolvedInputRef.current?.focus();
                }}
                aria-label="Clear search query"
                className="absolute right-2 flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-700"
              >
                <X size={17} strokeWidth={2} aria-hidden="true" />
              </button>
            ) : (
              <kbd
                aria-hidden="true"
                title="Press / to focus search"
                className="pointer-events-none absolute right-3 hidden select-none items-center rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-500 sm:inline-flex"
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
            className="inline-flex h-12 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 transition-colors hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 lg:hidden"
          >
            <SlidersHorizontal size={16} strokeWidth={2} aria-hidden="true" />
            <span>Filter</span>
            {activeFilterCount > 0 && (
              <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#1E3A5F] px-1.5 text-[11px] font-semibold tabular-nums text-white">
                {activeFilterCount}
              </span>
            )}
          </button>
        </form>

        <p
          id="company-search-helper"
          className="mt-1.5 text-xs text-slate-600"
        >
          Search by company name, former name, CIN, or LLPIN.
        </p>

        {visibleWarnings.length > 0 && (
          <div
            role="status"
            aria-live="polite"
            className="mt-2.5 flex flex-col gap-1.5"
          >
            {visibleWarnings.map((warning, idx) => {
              const isAmber = AMBER_WARNING_CODES.has(warning.code);
              return (
                <div
                  key={`${warning.code}-${idx}`}
                  className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs leading-relaxed ${
                    isAmber
                      ? "border-amber-200 bg-amber-50 text-amber-900"
                      : "border-slate-200 bg-slate-50 text-slate-700"
                  }`}
                >
                  {isAmber ? (
                    <AlertCircle
                      size={14}
                      strokeWidth={2}
                      className="mt-0.5 shrink-0 text-amber-700"
                      aria-hidden="true"
                    />
                  ) : (
                    <Info
                      size={14}
                      strokeWidth={2}
                      className="mt-0.5 shrink-0 text-slate-500"
                      aria-hidden="true"
                    />
                  )}
                  <span className="min-w-0 break-words">{warning.message}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
